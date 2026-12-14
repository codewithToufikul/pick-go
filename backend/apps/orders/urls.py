from django.urls import path
from .views import (
    CustomerFeedbackCreateView,
    FinalPaymentCompleteView,
    OrderDetailView,
    OrderListCreateView,
    OrderStatusUpdateView,
    OrderTrackingView,
    PaymentHistoryView,
    PaymentInitiateView,
    PaymentWebhookVerifyView,
    ShopOwnerOrderDashboardView,
)

urlpatterns = [
    path("", OrderListCreateView.as_view(), name="order-list-create"),
    path("owner/dashboard/", ShopOwnerOrderDashboardView.as_view(), name="owner-order-dashboard"),
    path("payments/webhook/", PaymentWebhookVerifyView.as_view(), name="payment-webhook-verify"),
    path("<int:pk>/", OrderDetailView.as_view(), name="order-detail"),
    path("<int:pk>/status/", OrderStatusUpdateView.as_view(), name="order-status-update"),
    path("<int:pk>/payments/initiate/", PaymentInitiateView.as_view(), name="order-payment-initiate"),
    path("<int:pk>/payments/history/", PaymentHistoryView.as_view(), name="order-payment-history"),
    path("<int:pk>/complete-payment/", FinalPaymentCompleteView.as_view(), name="order-complete-payment"),
    path("<int:pk>/track/", OrderTrackingView.as_view(), name="order-track"),
    path("<int:pk>/feedback/", CustomerFeedbackCreateView.as_view(), name="order-feedback"),
]