from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import generics, status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Role, ShopOwnerApplication
from .permissions import IsAdmin, IsCustomer
from .serializers import (
    ChangePasswordSerializer,
    CustomTokenObtainPairSerializer,
    ForgotPasswordSerializer,
    GoogleLoginSerializer,
    RegisterSerializer,
    ResetPasswordSerializer,
    ShopOwnerApplicationCreateSerializer,
    ShopOwnerApplicationRejectSerializer,
    ShopOwnerApplicationSerializer,
    UserSerializer,
    VerifyResetTokenSerializer,
)

User = get_user_model()


def _revoke_user_refresh_tokens(user):
    """Blacklist all outstanding refresh tokens belonging to `user`."""
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)


class CustomTokenObtainPairView(TokenObtainPairView):
    """JWT login endpoint returning access/refresh tokens and user info."""

    serializer_class = CustomTokenObtainPairSerializer
    throttle_scope = "auth_login"


class RegisterView(generics.CreateAPIView):
    """Register a new customer user and return JWT tokens."""

    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_scope = "auth_register"

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserSerializer(user).data,
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            },
            status=status.HTTP_201_CREATED,
        )


class ProfileView(generics.RetrieveUpdateAPIView):
    """Get or update the authenticated user's own profile."""

    serializer_class = UserSerializer
    permission_classes = [IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get_object(self):
        return self.request.user


class ChangePasswordView(APIView):
    """Change password for the authenticated user and revoke existing refresh tokens."""

    permission_classes = [IsAuthenticated]
    throttle_scope = "password_change"

    def post(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            request.user.set_password(serializer.validated_data["new_password"])
            request.user.save(update_fields=["password"])
            _revoke_user_refresh_tokens(request.user)
        return Response(
            {"detail": "Password updated successfully."}, status=status.HTTP_200_OK
        )


class LogoutView(APIView):
    """Blacklist the authenticated user's own refresh token to log out."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")
        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        try:
            token = RefreshToken(refresh_token)
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if str(token.get("user_id")) != str(request.user.id):
            return Response(
                {"detail": "You cannot blacklist another user's refresh token."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            token.blacklist()
        except TokenError:
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"detail": "Logged out successfully."}, status=status.HTTP_200_OK
        )


class ForgotPasswordView(APIView):
    """Send password reset link without revealing whether the email exists."""

    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = ForgotPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        email = serializer.validated_data["email"]
        users = User.objects.filter(email__iexact=email, is_active=True)

        for user in users:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            reset_link = (
                f"{settings.FRONTEND_URL}/reset-password/"
                f"?uid={uid}&token={token}"
            )
            send_mail(
                subject="Pick-Go Password Reset",
                message=f"Reset your password using this link: {reset_link}",
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )

        return Response(
            {
                "detail": (
                    "If an account exists with this email, "
                    "a password reset link has been sent."
                )
            },
            status=status.HTTP_200_OK,
        )


class VerifyResetTokenView(APIView):
    """Verify whether a password reset uid/token pair is valid."""

    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = VerifyResetTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        uid = serializer.validated_data["uid"]
        token = serializer.validated_data["token"]

        try:
            user_id = urlsafe_base64_decode(uid).decode()
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, UnicodeDecodeError, User.DoesNotExist):
            return Response(
                {"detail": "Invalid password reset link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "Invalid or expired password reset token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"detail": "Password reset token is valid."},
            status=status.HTTP_200_OK,
        )


class ResetPasswordView(APIView):
    """Reset password using a valid uid/token and revoke all existing refresh tokens."""

    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = ResetPasswordSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        uid = serializer.validated_data["uid"]
        token = serializer.validated_data["token"]
        new_password = serializer.validated_data["new_password"]

        try:
            user_id = urlsafe_base64_decode(uid).decode()
            user = User.objects.get(pk=user_id, is_active=True)
        except (TypeError, ValueError, UnicodeDecodeError, User.DoesNotExist):
            return Response(
                {"detail": "Invalid password reset link."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not default_token_generator.check_token(user, token):
            return Response(
                {"detail": "Invalid or expired password reset token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            validate_password(new_password, user=user)
        except ValidationError as error:
            return Response(
                {"new_password": error.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            user.set_password(new_password)
            user.save(update_fields=["password"])
            _revoke_user_refresh_tokens(user)

        return Response(
            {"detail": "Password reset successfully."},
            status=status.HTTP_200_OK,
        )


def _unique_username_from_email(email: str) -> str:
    base = email.split("@")[0].replace(".", "_")[:24] or "user"
    candidate = base
    suffix = 1
    while User.objects.filter(username=candidate).exists():
        candidate = f"{base}_{suffix}"
        suffix += 1
    return candidate


class GoogleLoginView(APIView):
    """Verify Google ID token and issue Pick&Go JWT access/refresh tokens."""

    permission_classes = [AllowAny]
    throttle_scope = "auth_login"

    def post(self, request):
        if not settings.GOOGLE_CLIENT_ID:
            return Response(
                {"detail": "Google Sign-In is not configured on the server."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        serializer = GoogleLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        token = serializer.validated_data["id_token"]

        try:
            idinfo = google_id_token.verify_oauth2_token(
                token,
                google_requests.Request(),
                settings.GOOGLE_CLIENT_ID,
                clock_skew_in_seconds=10,
            )
        except ValueError as exc:
            detail = (
                f"Invalid or expired Google token: {exc}"
                if settings.DEBUG
                else "Invalid or expired Google token."
            )
            return Response(
                {"detail": detail},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not idinfo.get("email_verified"):
            return Response(
                {"detail": "Google account email is not verified."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        email = idinfo["email"]
        user = User.objects.filter(email__iexact=email).first()

        if user is None:
            with transaction.atomic():
                user = User(
                    username=_unique_username_from_email(email),
                    email=email,
                    first_name=idinfo.get("given_name", ""),
                    last_name=idinfo.get("family_name", ""),
                    photo_url=idinfo.get("picture", ""),
                )
                user.set_unusable_password()
                user.save()
                user.assign_role(Role.Code.CUSTOMER)
        else:
            if not user.is_active:
                return Response(
                    {"detail": "User account is inactive."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if not user.photo_url and idinfo.get("picture"):
                user.photo_url = idinfo["picture"]
                user.save(update_fields=["photo_url"])

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "user": UserSerializer(user).data,
                "refresh": str(refresh),
                "access": str(refresh.access_token),
            },
            status=status.HTTP_200_OK,
        )


class ShopOwnerApplyView(generics.CreateAPIView):
    """Allow an authenticated Customer to submit a Shop Owner application."""

    serializer_class = ShopOwnerApplicationCreateSerializer
    permission_classes = [IsAuthenticated, IsCustomer]


class MyShopOwnerApplicationView(APIView):
    """Allow an authenticated user to view their own latest Shop Owner application."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        application = (
            ShopOwnerApplication.objects.filter(user=request.user)
            .select_related("user", "reviewed_by")
            .first()
        )
        if application is None:
            return Response(
                {"detail": "No Shop Owner application found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(
            ShopOwnerApplicationSerializer(application).data,
            status=status.HTTP_200_OK,
        )


class AdminShopOwnerApplicationListView(generics.ListAPIView):
    """Allow business Admin users to list Shop Owner applications."""

    serializer_class = ShopOwnerApplicationSerializer
    permission_classes = [IsAuthenticated, IsAdmin]

    def get_queryset(self):
        qs = ShopOwnerApplication.objects.select_related("user", "reviewed_by")
        status_param = self.request.query_params.get("status")
        if status_param in ShopOwnerApplication.Status.values:
            qs = qs.filter(status=status_param)
        return qs


class AdminShopOwnerApplicationApproveView(APIView):
    """Allow business Admin users to atomically approve a pending application."""

    permission_classes = [IsAuthenticated, IsAdmin]

    def post(self, request, pk):
        with transaction.atomic():
            application = get_object_or_404(
                ShopOwnerApplication.objects.select_for_update().select_related("user"),
                pk=pk,
            )
            if application.user_id == request.user.id:
                return Response(
                    {"detail": "You cannot approve your own application."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if application.status != ShopOwnerApplication.Status.PENDING:
                return Response(
                    {"detail": f"Application is already {application.status}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            application.approve(reviewer=request.user)

        return Response(
            ShopOwnerApplicationSerializer(application).data,
            status=status.HTTP_200_OK,
        )


class AdminShopOwnerApplicationRejectView(APIView):
    """Allow business Admin users to atomically reject a pending application."""

    permission_classes = [IsAuthenticated, IsAdmin]

    def post(self, request, pk):
        serializer = ShopOwnerApplicationRejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data["rejection_reason"]

        with transaction.atomic():
            application = get_object_or_404(
                ShopOwnerApplication.objects.select_for_update().select_related("user"),
                pk=pk,
            )
            if application.user_id == request.user.id:
                return Response(
                    {"detail": "You cannot reject your own application."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            if application.status != ShopOwnerApplication.Status.PENDING:
                return Response(
                    {"detail": f"Application is already {application.status}."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            application.reject(reviewer=request.user, reason=reason)

        return Response(
            ShopOwnerApplicationSerializer(application).data,
            status=status.HTTP_200_OK,
        )
