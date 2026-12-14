import hashlib
import hmac
import json
from django.conf import settings


class PaymentGatewayService:
    """
    Gateway-independent payment initiation and HMAC-SHA256 webhook signature verifier.
    Any concrete gateway (SSLCommerz, bKash, Nagad, Stripe) can plug into this interface.
    """

    @staticmethod
    def get_secret_key() -> bytes:
        secret = getattr(settings, "PAYMENT_WEBHOOK_SECRET", "pickgo-dev-webhook-secret-2026")
        return secret.encode("utf-8")

    @classmethod
    def generate_signature(cls, payload: dict) -> str:
        """Generates deterministic HMAC-SHA256 hex signature for a webhook payload."""
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hmac.new(cls.get_secret_key(), canonical, hashlib.sha256).hexdigest()

    @classmethod
    def verify_signature(cls, payload: dict, provided_signature: str) -> bool:
        """Constant-time verification of X-Payment-Signature header."""
        if not provided_signature:
            return False
        expected = cls.generate_signature(payload)
        return hmac.compare_digest(expected, provided_signature.strip())

    @classmethod
    def build_initiation_response(cls, payment) -> dict:
        """
        Builds a gateway-agnostic checkout session payload.
        In DEBUG mode, includes a sample webhook payload & signature for Postman testing.
        """
        sample_webhook_payload = {
            "transaction_id": payment.transaction_id,
            "order_id": payment.order_id,
            "amount": str(payment.amount),
            "status": "SUCCESS",
            "gateway_name": payment.gateway_name,
        }
        data = {
            "transaction_id": payment.transaction_id,
            "order_id": payment.order_id,
            "payment_type": payment.payment_type,
            "amount": str(payment.amount),
            "currency": "BDT",
            "payment_method": payment.payment_method,
            "payment_status": payment.payment_status,
            "gateway_name": payment.gateway_name,
        }
        if getattr(settings, "DEBUG", False):
            data["test_webhook_simulation"] = {
                "header": {"X-Payment-Signature": cls.generate_signature(sample_webhook_payload)},
                "payload": sample_webhook_payload,
            }
        return data
