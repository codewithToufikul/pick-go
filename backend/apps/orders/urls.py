from django.urls import path
from .views import (
    AdvancePaymentVerifyView,
    CustomerOrderTrackingView,
    FinalPaymentCompleteView,
    OrderDetailView,
    OrderFeedbackCreateView,
    OrderListCreateView,
    OrderStatusUpdateView,
)

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order-list-create"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("<int:pk>/verify-advance/", AdvancePaymentVerifyView.as_view(), name="order-verify-advance"),
    path("<int:pk>/complete-payment/", FinalPaymentCompleteView.as_view(), name="order-complete-payment"),
    path("<int:pk>/status/", OrderStatusUpdateView.as_view(), name="order-status-update"),
    path("<int:pk>/track/", CustomerOrderTrackingView.as_view(), name="order-track"),
    path("<int:pk>/feedback/", OrderFeedbackCreateView.as_view(), name="order-feedback"),
]