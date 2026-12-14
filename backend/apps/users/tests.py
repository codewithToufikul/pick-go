from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

User = get_user_model()


class UserAuthApiTests(APITestCase):
    def test_register_and_fetch_profile(self):
        register_res = self.client.post(
            reverse("user-register"),
            {
                "username": "customer_test",
                "email": "customer_test@example.com",
                "password": "StrongPassword123!",
                "password2": "StrongPassword123!",
                "first_name": "Test",
                "last_name": "Customer",
                "role": "customer",
            },
            format="json",
        )
        self.assertEqual(register_res.status_code, status.HTTP_201_CREATED)
        access_token = register_res.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access_token}")
        profile_res = self.client.get(reverse("user-profile"))
        self.assertEqual(profile_res.status_code, status.HTTP_200_OK)
        self.assertEqual(profile_res.data["email"], "customer_test@example.com")
