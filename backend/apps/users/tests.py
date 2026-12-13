import io
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.core.cache import cache
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from PIL import Image
from rest_framework import status
from rest_framework.test import APIRequestFactory, APITestCase, force_authenticate

from .models import Role, ShopOwnerApplication, UserRole
from .permissions import IsAdmin, IsCustomer, IsShopOwner

User = get_user_model()


def _make_test_image(name="avatar.png", fmt="PNG", size=(10, 10)):
    buf = io.BytesIO()
    Image.new("RGB", size, color=(200, 100, 50)).save(buf, format=fmt)
    buf.seek(0)
    return SimpleUploadedFile(name, buf.read(), content_type=f"image/{fmt.lower()}")


class UserModuleBaseTestCase(APITestCase):
    def setUp(self):
        cache.clear()
        self.customer_role, _ = Role.objects.get_or_create(
            code=Role.Code.CUSTOMER, defaults={"name": "Customer"}
        )
        self.shop_owner_role, _ = Role.objects.get_or_create(
            code=Role.Code.SHOP_OWNER, defaults={"name": "Shop Owner"}
        )
        self.admin_role, _ = Role.objects.get_or_create(
            code=Role.Code.ADMIN, defaults={"name": "Admin"}
        )

        self.customer = User.objects.create_user(
            username="cust1",
            email="cust1@example.com",
            password="StrongPassword123!",
            phone="01711111111",
        )
        self.customer.assign_role(Role.Code.CUSTOMER)

        self.shop_owner = User.objects.create_user(
            username="owner1",
            email="owner1@example.com",
            password="StrongPassword123!",
            phone="01722222222",
        )
        self.shop_owner.assign_role(Role.Code.CUSTOMER)
        self.shop_owner.assign_role(Role.Code.SHOP_OWNER)

        self.admin_user = User.objects.create_user(
            username="bizadmin1",
            email="bizadmin1@example.com",
            password="StrongPassword123!",
            phone="01733333333",
        )
        self.admin_user.assign_role(Role.Code.ADMIN)


class RegistrationTests(UserModuleBaseTestCase):
    def test_seeded_roles_exist_from_migration(self):
        self.assertTrue(Role.objects.filter(code="customer", is_active=True).exists())
        self.assertTrue(Role.objects.filter(code="shop_owner", is_active=True).exists())
        self.assertTrue(Role.objects.filter(code="admin", is_active=True).exists())

    def test_public_registration_assigns_customer_role_only(self):
        url = reverse("user-register")
        res = self.client.post(
            url,
            {
                "username": "newcust",
                "email": "newcust@example.com",
                "password": "StrongPassword123!",
                "password2": "StrongPassword123!",
                "phone": "01799999999",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["user"]["roles"], ["customer"])
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)

    def test_public_registration_cannot_assign_shop_owner_or_admin(self):
        url = reverse("user-register")
        for attempted_role in ("shop_owner", "admin"):
            res = self.client.post(
                url,
                {
                    "username": f"escalate_{attempted_role}",
                    "email": f"{attempted_role}@example.com",
                    "password": "StrongPassword123!",
                    "password2": "StrongPassword123!",
                    "role": attempted_role,
                    "roles": [attempted_role],
                },
                format="json",
            )
            self.assertEqual(res.status_code, status.HTTP_201_CREATED)
            self.assertEqual(res.data["user"]["roles"], ["customer"])

    def test_duplicate_email_and_phone_rejected(self):
        url = reverse("user-register")
        res = self.client.post(
            url,
            {
                "username": "dupuser",
                "email": "CUST1@example.com",
                "password": "StrongPassword123!",
                "password2": "StrongPassword123!",
                "phone": "01711111111",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", res.data)
        self.assertIn("phone", res.data)

    @override_settings(GOOGLE_CLIENT_ID="test-client-id")
    @patch("apps.users.views.google_id_token.verify_oauth2_token")
    def test_google_login_cannot_escalate_role(self, mock_verify):
        mock_verify.return_value = {
            "email": "googleuser@example.com",
            "email_verified": True,
            "given_name": "Google",
            "family_name": "User",
            "picture": "https://example.com/pic.jpg",
        }
        res = self.client.post(
            reverse("google-login"),
            {"id_token": "fake-google-token", "role": "admin"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["user"]["roles"], ["customer"])


class AuthenticationTests(UserModuleBaseTestCase):
    def _login(self, username, password):
        return self.client.post(
            reverse("token_obtain_pair"),
            {"username": username, "password": password},
            format="json",
        )

    def test_valid_and_invalid_login(self):
        ok = self._login("cust1", "StrongPassword123!")
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertIn("access", ok.data)
        self.assertIn("refresh", ok.data)
        self.assertEqual(ok.data["user"]["roles"], ["customer"])

        bad = self._login("cust1", "WrongPassword!")
        self.assertEqual(bad.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_jwt_refresh_and_rotation(self):
        login = self._login("cust1", "StrongPassword123!")
        refresh_1 = login.data["refresh"]

        res = self.client.post(
            reverse("token_refresh"), {"refresh": refresh_1}, format="json"
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertIn("access", res.data)
        self.assertIn("refresh", res.data)

        # Old refresh token should now be blacklisted
        reuse = self.client.post(
            reverse("token_refresh"), {"refresh": refresh_1}, format="json"
        )
        self.assertEqual(reuse.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_own_token_only(self):
        login_c1 = self._login("cust1", "StrongPassword123!")
        login_owner = self._login("owner1", "StrongPassword123!")

        # cust1 cannot blacklist owner1's refresh token
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login_c1.data['access']}")
        forbidden = self.client.post(
            reverse("user-logout"),
            {"refresh": login_owner.data["refresh"]},
            format="json",
        )
        self.assertEqual(forbidden.status_code, status.HTTP_403_FORBIDDEN)

        # cust1 can blacklist their own refresh token
        ok = self.client.post(
            reverse("user-logout"),
            {"refresh": login_c1.data["refresh"]},
            format="json",
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)

        # Blacklisted token cannot be refreshed
        reuse = self.client.post(
            reverse("token_refresh"),
            {"refresh": login_c1.data["refresh"]},
            format="json",
        )
        self.assertEqual(reuse.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_change_password_revokes_existing_refresh_tokens(self):
        login = self._login("cust1", "StrongPassword123!")
        old_refresh = login.data["refresh"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {login.data['access']}")

        res = self.client.post(
            reverse("user-change-password"),
            {
                "old_password": "StrongPassword123!",
                "new_password": "NewStrongPassword456!",
                "new_password2": "NewStrongPassword456!",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)

        # Old refresh token must be rejected
        self.client.credentials()
        reuse = self.client.post(
            reverse("token_refresh"), {"refresh": old_refresh}, format="json"
        )
        self.assertEqual(reuse.status_code, status.HTTP_401_UNAUTHORIZED)

        # New password works
        new_login = self._login("cust1", "NewStrongPassword456!")
        self.assertEqual(new_login.status_code, status.HTTP_200_OK)

    def test_forgot_password_does_not_enumerate_emails(self):
        res_existing = self.client.post(
            reverse("forgot-password"), {"email": "cust1@example.com"}, format="json"
        )
        res_missing = self.client.post(
            reverse("forgot-password"), {"email": "nobody@example.com"}, format="json"
        )
        self.assertEqual(res_existing.status_code, status.HTTP_200_OK)
        self.assertEqual(res_missing.status_code, status.HTTP_200_OK)
        self.assertEqual(res_existing.data, res_missing.data)
        self.assertEqual(len(mail.outbox), 1)

    def test_invalid_reset_token_and_password_reset_revokes_tokens(self):
        login = self._login("cust1", "StrongPassword123!")
        old_refresh = login.data["refresh"]

        uid = urlsafe_base64_encode(force_bytes(self.customer.pk))
        token = default_token_generator.make_token(self.customer)

        # Invalid token
        bad_verify = self.client.post(
            reverse("verify-reset-token"),
            {"uid": uid, "token": "bad-token"},
            format="json",
        )
        self.assertEqual(bad_verify.status_code, status.HTTP_400_BAD_REQUEST)

        # Valid verify
        ok_verify = self.client.post(
            reverse("verify-reset-token"),
            {"uid": uid, "token": token},
            format="json",
        )
        self.assertEqual(ok_verify.status_code, status.HTTP_200_OK)

        # Reset password
        reset_res = self.client.post(
            reverse("reset-password"),
            {
                "uid": uid,
                "token": token,
                "new_password": "ResetPassword789!",
                "new_password2": "ResetPassword789!",
            },
            format="json",
        )
        self.assertEqual(reset_res.status_code, status.HTTP_200_OK)

        # Token cannot be reused
        reuse_token = self.client.post(
            reverse("verify-reset-token"),
            {"uid": uid, "token": token},
            format="json",
        )
        self.assertEqual(reuse_token.status_code, status.HTTP_400_BAD_REQUEST)

        # Old refresh token must be revoked
        reuse_refresh = self.client.post(
            reverse("token_refresh"), {"refresh": old_refresh}, format="json"
        )
        self.assertEqual(reuse_refresh.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_rate_limiting_on_forgot_password(self):
        url = reverse("forgot-password")
        for _ in range(5):
            res = self.client.post(url, {"email": "nobody@example.com"}, format="json")
            self.assertEqual(res.status_code, status.HTTP_200_OK)
        throttled = self.client.post(url, {"email": "nobody@example.com"}, format="json")
        self.assertEqual(throttled.status_code, status.HTTP_429_TOO_MANY_REQUESTS)


class ProfileTests(UserModuleBaseTestCase):
    def test_get_put_patch_own_profile(self):
        self.client.force_authenticate(user=self.customer)
        url = reverse("user-profile")

        get_res = self.client.get(url)
        self.assertEqual(get_res.status_code, status.HTTP_200_OK)
        self.assertEqual(get_res.data["username"], "cust1")

        patch_res = self.client.patch(url, {"address": "Dhaka, BD"}, format="json")
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["address"], "Dhaka, BD")

        put_res = self.client.put(
            url,
            {
                "email": "cust1@example.com",
                "first_name": "Cust",
                "last_name": "One",
                "phone": "01711111111",
                "address": "Banani, Dhaka",
            },
            format="json",
        )
        self.assertEqual(put_res.status_code, status.HTTP_200_OK)
        self.assertEqual(put_res.data["first_name"], "Cust")

    def test_protected_fields_cannot_be_modified(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.patch(
            reverse("user-profile"),
            {
                "id": 9999,
                "username": "hacked",
                "roles": ["admin", "shop_owner"],
                "role": "admin",
                "is_staff": True,
                "is_superuser": True,
                "is_active": False,
                "password": "hackedpassword",
                "first_name": "SafeName",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.username, "cust1")
        self.assertFalse(self.customer.is_staff)
        self.assertFalse(self.customer.is_superuser)
        self.assertTrue(self.customer.is_active)
        self.assertTrue(self.customer.check_password("StrongPassword123!"))
        self.assertEqual(self.customer.get_active_role_codes(), ["customer"])

    def test_duplicate_email_on_profile_update_rejected(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.patch(
            reverse("user-profile"),
            {"email": "owner1@example.com"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("email", res.data)

    def test_invalid_and_oversized_photo_rejected_valid_accepted(self):
        self.client.force_authenticate(user=self.customer)
        url = reverse("user-profile")

        # Invalid extension / file
        bad_file = SimpleUploadedFile("shell.txt", b"not an image", content_type="text/plain")
        res_bad = self.client.patch(url, {"photo": bad_file}, format="multipart")
        self.assertEqual(res_bad.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("photo", res_bad.data)

        # Oversized (> 5 MB)
        big_file = SimpleUploadedFile(
            "big.jpg", b"x" * (5 * 1024 * 1024 + 10), content_type="image/jpeg"
        )
        res_big = self.client.patch(url, {"photo": big_file}, format="multipart")
        self.assertEqual(res_big.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("photo", res_big.data)

        # Valid PNG
        good_img = _make_test_image("avatar.png", "PNG")
        res_ok = self.client.patch(url, {"photo": good_img}, format="multipart")
        self.assertEqual(res_ok.status_code, status.HTTP_200_OK)
        self.assertTrue(bool(res_ok.data["photo"]))


class RolePermissionTests(UserModuleBaseTestCase):
    def setUp(self):
        super().setUp()
        self.factory = APIRequestFactory()

    def _check_perm(self, perm_cls, user):
        req = self.factory.get("/")
        if user is not None:
            force_authenticate(req, user=user)
            req.user = user
        else:
            from django.contrib.auth.models import AnonymousUser
            req.user = AnonymousUser()
        return perm_cls().has_permission(req, None)

    def test_role_permissions_and_multi_role_support(self):
        self.assertTrue(self._check_perm(IsCustomer, self.customer))
        self.assertFalse(self._check_perm(IsShopOwner, self.customer))
        self.assertFalse(self._check_perm(IsAdmin, self.customer))

        # shop_owner has both customer and shop_owner roles
        self.assertTrue(self._check_perm(IsCustomer, self.shop_owner))
        self.assertTrue(self._check_perm(IsShopOwner, self.shop_owner))
        self.assertFalse(self._check_perm(IsAdmin, self.shop_owner))

        # Business admin
        self.assertTrue(self._check_perm(IsAdmin, self.admin_user))
        self.assertFalse(self._check_perm(IsCustomer, self.admin_user))

        # Unauthenticated denied
        self.assertFalse(self._check_perm(IsCustomer, None))
        self.assertFalse(self._check_perm(IsShopOwner, None))
        self.assertFalse(self._check_perm(IsAdmin, None))

    def test_is_staff_without_admin_role_is_denied_business_admin(self):
        staff_only = User.objects.create_user(
            username="staffonly", password="StrongPassword123!", is_staff=True
        )
        staff_only.assign_role(Role.Code.CUSTOMER)
        self.assertFalse(self._check_perm(IsAdmin, staff_only))

    def test_inactive_user_and_inactive_role_denied(self):
        self.customer.is_active = False
        self.customer.save(update_fields=["is_active"])
        self.assertFalse(self._check_perm(IsCustomer, self.customer))

        # Inactive role denies access
        self.shop_owner_role.is_active = False
        self.shop_owner_role.save(update_fields=["is_active"])
        self.assertFalse(self._check_perm(IsShopOwner, self.shop_owner))
        self.assertTrue(self._check_perm(IsCustomer, self.shop_owner))


class ShopOwnerApplicationTests(UserModuleBaseTestCase):
    def test_customer_can_apply_and_view_own_application(self):
        self.client.force_authenticate(user=self.customer)
        res = self.client.post(
            reverse("shop-owner-apply"),
            {
                "business_name": "Fresh Bakes",
                "business_address": "Gulshan 2, Dhaka",
                "business_phone": "01755555555",
            },
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(res.data["status"], "pending")

        # Duplicate pending blocked
        dup = self.client.post(
            reverse("shop-owner-apply"),
            {"business_name": "Another Shop"},
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # View own application
        my_app = self.client.get(reverse("shop-owner-my-application"))
        self.assertEqual(my_app.status_code, status.HTTP_200_OK)
        self.assertEqual(my_app.data["business_name"], "Fresh Bakes")

    def test_existing_shop_owner_cannot_apply(self):
        self.client.force_authenticate(user=self.shop_owner)
        res = self.client.post(
            reverse("shop-owner-apply"),
            {"business_name": "Second Shop"},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_admin_can_approve_and_preserves_customer_role(self):
        app = ShopOwnerApplication.objects.create(
            user=self.customer, business_name="Fresh Bakes"
        )

        # Customer and Shop Owner cannot access admin endpoints or approve
        for non_admin in (self.customer, self.shop_owner):
            self.client.force_authenticate(user=non_admin)
            self.assertEqual(
                self.client.get(reverse("admin-shop-owner-application-list")).status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                self.client.post(
                    reverse("admin-shop-owner-application-approve", args=[app.pk])
                ).status_code,
                status.HTTP_403_FORBIDDEN,
            )

        # Admin approves
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.post(
            reverse("admin-shop-owner-application-approve", args=[app.pk])
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "approved")
        self.assertEqual(res.data["reviewed_by"], self.admin_user.pk)
        self.assertIsNotNone(res.data["reviewed_at"])

        # Customer retains customer role AND gains shop_owner role
        roles = set(self.customer.get_active_role_codes())
        self.assertEqual(roles, {"customer", "shop_owner"})

    def test_admin_can_reject_without_granting_shop_owner_role(self):
        app = ShopOwnerApplication.objects.create(
            user=self.customer, business_name="Rejected Shop"
        )
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.post(
            reverse("admin-shop-owner-application-reject", args=[app.pk]),
            {"rejection_reason": "Incomplete business details."},
            format="json",
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["status"], "rejected")
        self.assertEqual(res.data["rejection_reason"], "Incomplete business details.")
        self.assertEqual(self.customer.get_active_role_codes(), ["customer"])

    def test_admin_cannot_self_approve_own_application(self):
        self.admin_user.assign_role(Role.Code.CUSTOMER)
        app = ShopOwnerApplication.objects.create(
            user=self.admin_user, business_name="Admin Own Shop"
        )
        self.client.force_authenticate(user=self.admin_user)
        res = self.client.post(
            reverse("admin-shop-owner-application-approve", args=[app.pk])
        )
        self.assertEqual(res.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(self.admin_user.has_role(Role.Code.SHOP_OWNER))
