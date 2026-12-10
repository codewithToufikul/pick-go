from django.urls import path
from .views import (
    AdvancePaymentVerifyView,
    CustomerFeedbackCreateView,
    FinalPaymentCompleteView,
    OrderDetailView,
    OrderListCreateView,
    OrderStatusUpdateView,
    OrderTrackingView,
)

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order-list-create"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("<int:pk>/status/", OrderStatusUpdateView.as_view(), name="order-status-update"),
    path("<int:pk>/verify-advance/", AdvancePaymentVerifyView.as_view(), name="order-verify-advance"),
    path("<int:pk>/complete-payment/", FinalPaymentCompleteView.as_view(), name="order-complete-payment"),
    path("<int:pk>/track/", OrderTrackingView.as_view(), name="order-track"),
    path("<int:pk>/feedback/", CustomerFeedbackCreateView.as_view(), name="order-feedback"),
]