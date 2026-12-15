import os
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from PIL import Image, UnidentifiedImageError
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import Role, ShopOwnerApplication

User = get_user_model()

MAX_PROFILE_PHOTO_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_PHOTO_FORMATS = {"JPEG", "PNG", "WEBP"}


class UserSerializer(serializers.ModelSerializer):
    """Serializer for reading and updating the authenticated user's profile."""

    roles = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "roles",
            "phone",
            "address",
            "photo",
            "photo_url",
            "date_joined",
        )
        read_only_fields = ("id", "username", "roles", "date_joined")

    def get_roles(self, obj):
        return obj.get_active_role_codes()

    def validate_email(self, value):
        if not value:
            return value
        qs = User.objects.filter(email__iexact=value)
        if self.instance is not None:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_phone(self, value):
        if value == "":
            return None
        if value:
            qs = User.objects.filter(phone=value)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError("A user with this phone already exists.")
        return value

    def validate_photo(self, value):
        if value is None:
            return value
        ext = os.path.splitext(getattr(value, "name", "") or "")[1].lower()
        if ext not in ALLOWED_PHOTO_EXTENSIONS:
            raise serializers.ValidationError(
                "Unsupported image extension. Allowed types: .jpg, .jpeg, .png, .webp."
            )
        if value.size > MAX_PROFILE_PHOTO_BYTES:
            raise serializers.ValidationError(
                "Profile photo size must not exceed 5 MB."
            )
        try:
            pos = value.tell()
            img = Image.open(value)
            img.verify()
            if img.format not in ALLOWED_PHOTO_FORMATS:
                raise serializers.ValidationError(
                    "Unsupported image format. Allowed formats: JPEG, PNG, WEBP."
                )
            value.seek(pos)
        except serializers.ValidationError:
            raise
        except (UnidentifiedImageError, OSError, ValueError):
            raise serializers.ValidationError("Uploaded file is not a valid image.")
        return value


class RegisterSerializer(serializers.ModelSerializer):
    """Serializer for public registration (allows `customer` or `shop_owner`)."""

    role = serializers.ChoiceField(
        choices=[
            (Role.Code.CUSTOMER, "Customer"),
            (Role.Code.SHOP_OWNER, "Shop Owner"),
        ],
        default=Role.Code.CUSTOMER,
        write_only=True,
        required=False,
    )
    password = serializers.CharField(
        write_only=True,
        required=True,
        validators=[validate_password],
        style={"input_type": "password"},
    )
    password2 = serializers.CharField(
        write_only=True,
        required=True,
        style={"input_type": "password"},
    )

    class Meta:
        model = User
        fields = (
            "id",
            "username",
            "email",
            "password",
            "password2",
            "role",
            "first_name",
            "last_name",
            "phone",
            "address",
            "photo",
            "photo_url",
        )
        read_only_fields = ("id",)

    def validate_email(self, value):
        if value and User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate_phone(self, value):
        if value == "":
            return None
        if value and User.objects.filter(phone=value).exists():
            raise serializers.ValidationError("A user with this phone already exists.")
        return value

    def validate_photo(self, value):
        return UserSerializer().validate_photo(value)

    def validate(self, attrs):
        if attrs["password"] != attrs["password2"]:
            raise serializers.ValidationError({"password2": "Passwords do not match."})
        return attrs

    def create(self, validated_data):
        validated_data.pop("password2")
        role_code = validated_data.pop("role", Role.Code.CUSTOMER)
        password = validated_data.pop("password")
        with transaction.atomic():
            user = User(**validated_data)
            user.set_password(password)
            user.save()
            user.assign_role(role_code)
        return user


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Allow login with username, email, or phone and include user profile."""

    def validate(self, attrs):
        identifier = (attrs.get(self.username_field) or "").strip()
        if identifier and not User.objects.filter(username=identifier).exists():
            matched_user = (
                User.objects.filter(email__iexact=identifier).first()
                or User.objects.filter(phone=identifier).first()
            )
            if matched_user:
                attrs[self.username_field] = matched_user.username

        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data


class ChangePasswordSerializer(serializers.Serializer):
    """Serializer for changing the current user's password."""

    old_password = serializers.CharField(required=True, write_only=True)
    new_password = serializers.CharField(
        required=True, write_only=True, validators=[validate_password]
    )
    new_password2 = serializers.CharField(required=True, write_only=True)

    def validate_old_password(self, value):
        user = self.context["request"].user
        if not user.check_password(value):
            raise serializers.ValidationError("Old password is incorrect.")
        return value

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password2"]:
            raise serializers.ValidationError(
                {"new_password2": "New passwords do not match."}
            )
        return attrs


class ForgotPasswordSerializer(serializers.Serializer):
    email = serializers.EmailField()


class VerifyResetTokenSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()


class ResetPasswordSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(
        write_only=True,
        validators=[validate_password],
    )
    new_password2 = serializers.CharField(write_only=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["new_password2"]:
            raise serializers.ValidationError(
                {"new_password2": "Passwords do not match."}
            )
        return attrs


class GoogleLoginSerializer(serializers.Serializer):
    """Serializer for verifying a Google OAuth ID token (assigns `customer` role only)."""

    id_token = serializers.CharField(required=True, write_only=True)


class ShopOwnerApplicationCreateSerializer(serializers.ModelSerializer):
    """Serializer for customers submitting a Shop Owner application."""

    class Meta:
        model = ShopOwnerApplication
        fields = (
            "id",
            "business_name",
            "business_address",
            "business_phone",
            "notes",
            "status",
            "applied_at",
        )
        read_only_fields = ("id", "status", "applied_at")

    def validate_business_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Business name cannot be blank.")
        return cleaned

    def validate(self, attrs):
        user = self.context["request"].user
        if user.has_role(Role.Code.SHOP_OWNER):
            raise serializers.ValidationError(
                "You already have the Shop Owner role."
            )
        if ShopOwnerApplication.objects.filter(
            user=user, status=ShopOwnerApplication.Status.PENDING
        ).exists():
            raise serializers.ValidationError(
                "You already have a pending Shop Owner application."
            )
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        return ShopOwnerApplication.objects.create(user=user, **validated_data)


class ShopOwnerApplicationSerializer(serializers.ModelSerializer):
    """Read-only serializer for inspecting Shop Owner applications."""

    username = serializers.CharField(source="user.username", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    reviewed_by_username = serializers.CharField(
        source="reviewed_by.username", read_only=True, default=None
    )

    class Meta:
        model = ShopOwnerApplication
        fields = (
            "id",
            "user",
            "username",
            "user_email",
            "business_name",
            "business_address",
            "business_phone",
            "notes",
            "status",
            "applied_at",
            "reviewed_by",
            "reviewed_by_username",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        )
        read_only_fields = fields


class ShopOwnerApplicationRejectSerializer(serializers.Serializer):
    """Serializer for rejecting a Shop Owner application with a required reason."""

    rejection_reason = serializers.CharField(
        required=True,
        allow_blank=False,
        max_length=1000,
    )

    def validate_rejection_reason(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Rejection reason cannot be blank.")
        return cleaned
