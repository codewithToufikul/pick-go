from django.urls import path

from .views import (
    AdminShopOwnerApplicationApproveView,
    AdminShopOwnerApplicationListView,
    AdminShopOwnerApplicationRejectView,
    ChangePasswordView,
    ForgotPasswordView,
    GoogleLoginView,
    LogoutView,
    MyShopOwnerApplicationView,
    ProfileView,
    RegisterView,
    ResetPasswordView,
    ShopOwnerApplyView,
    VerifyResetTokenView,
)

urlpatterns = [
    path("register/", RegisterView.as_view(), name="user-register"),
    path("google-login/", GoogleLoginView.as_view(), name="google-login"),
    path("me/", ProfileView.as_view(), name="user-profile"),
    path("change-password/", ChangePasswordView.as_view(), name="user-change-password"),
    path("logout/", LogoutView.as_view(), name="user-logout"),
    # Forgot Password APIs
    path("forgot-password/", ForgotPasswordView.as_view(), name="forgot-password"),
    path("verify-reset-token/", VerifyResetTokenView.as_view(), name="verify-reset-token"),
    path("reset-password/", ResetPasswordView.as_view(), name="reset-password"),
    # Shop Owner Application APIs
    path("shop-owner/apply/", ShopOwnerApplyView.as_view(), name="shop-owner-apply"),
    path(
        "shop-owner/application/",
        MyShopOwnerApplicationView.as_view(),
        name="shop-owner-my-application",
    ),
    path(
        "admin/shop-owner-applications/",
        AdminShopOwnerApplicationListView.as_view(),
        name="admin-shop-owner-application-list",
    ),
    path(
        "admin/shop-owner-applications/<int:pk>/approve/",
        AdminShopOwnerApplicationApproveView.as_view(),
        name="admin-shop-owner-application-approve",
    ),
    path(
        "admin/shop-owner-applications/<int:pk>/reject/",
        AdminShopOwnerApplicationRejectView.as_view(),
        name="admin-shop-owner-application-reject",
    ),
]
