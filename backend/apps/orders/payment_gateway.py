import hashlib
import hmac
import json
import os
from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


class PaymentGatewayService:
    """
    Gateway-independent payment initiation and HMAC-SHA256 webhook signature verifier.
    Enforces fail-closed verification when PAYMENT_WEBHOOK_SECRET is missing.
    """

    @staticmethod
    def get_secret_key() -> bytes | None:
        secret = getattr(settings, "PAYMENT_WEBHOOK_SECRET", None) or os.environ.get("PAYMENT_WEBHOOK_SECRET")
        if not secret or not str(secret).strip():
            return None
        return str(secret).strip().encode("utf-8")

    @classmethod
    def generate_signature(cls, payload: dict) -> str:
        """Generates deterministic HMAC-SHA256 hex signature for a webhook payload."""
        secret_key = cls.get_secret_key()
        if not secret_key:
            raise ImproperlyConfigured(
                "PAYMENT_WEBHOOK_SECRET is not configured in environment or Django settings."
            )
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        return hmac.new(secret_key, canonical, hashlib.sha256).hexdigest()

    @classmethod
    def verify_signature(cls, payload: dict, provided_signature: str) -> bool:
        """
        Constant-time verification of X-Payment-Signature header.
        Fail-closed: immediately returns False if webhook secret or signature is missing.
        """
        secret_key = cls.get_secret_key()
        if not secret_key or not provided_signature:
            return False
        canonical = json.dumps(payload, sort_keys=True, separators=(",", ":")).encode("utf-8")
        expected = hmac.new(secret_key, canonical, hashlib.sha256).hexdigest()
        return hmac.compare_digest(expected, provided_signature.strip())

    @classmethod
    def build_initiation_response(cls, payment) -> dict:
        """
        Builds a gateway-agnostic checkout session payload.
        In DEBUG mode (when secret is configured), includes a sample webhook payload & signature.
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
        if getattr(settings, "DEBUG", False) and cls.get_secret_key():
            data["test_webhook_simulation"] = {
                "header": {"X-Payment-Signature": cls.generate_signature(sample_webhook_payload)},
                "payload": sample_webhook_payload,
            }
        return data
