from django.urls import path


from .views import (
    ChangePasswordView,
    LogoutView,
    ProfileView,
    RegisterView,
    ForgotPasswordView,
    VerifyResetTokenView,
    ResetPasswordView,
    GoogleLoginView,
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
]


