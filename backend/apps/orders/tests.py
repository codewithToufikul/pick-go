from decimal import Decimal
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from apps.stores.models import MenuItem, Store
from .models import Order, Payment
from .payment_gateway import PaymentGatewayService

User = get_user_model()


@override_settings(PAYMENT_WEBHOOK_SECRET="test-env-webhook-secret-key")
class Phase4PaymentAndOrderLifecycleTests(APITestCase):
    def setUp(self):
        self.customer1 = User.objects.create_user(username="customer1", email="c1@test.com", password="Password123!")
        self.customer2 = User.objects.create_user(username="customer2", email="c2@test.com", password="Password123!")
        self.owner1 = User.objects.create_user(username="owner1", email="o1@test.com", password="Password123!")
        self.owner2 = User.objects.create_user(username="owner2", email="o2@test.com", password="Password123!")

        self.store1 = Store.objects.create(owner=self.owner1, name="Amal Live Bakery", address="Mohammadpur, Dhaka")
        self.store2 = Store.objects.create(owner=self.owner2, name="Other Store", address="Dhanmondi, Dhaka")

        self.item1 = MenuItem.objects.create(store=self.store1, name="Chicken Burger", price=Decimal("300.00"), is_available=True)
        self.item2 = MenuItem.objects.create(store=self.store1, name="Cold Coffee", price=Decimal("200.00"), is_available=True)
        self.unavailable_item = MenuItem.objects.create(store=self.store1, name="Sold Out Cake", price=Decimal("500.00"), is_available=False)
        self.other_store_item = MenuItem.objects.create(store=self.store2, name="Pizza", price=Decimal("600.00"), is_available=True)

    def _create_sample_order(self):
        self.client.force_authenticate(user=self.customer1)
        payload = {
            "store": self.store1.id,
            "order_type": "pickup",
            "payment_method": "bkash",
            "items": [
                {"menu_item_id": self.item1.id, "quantity": 2},
                {"menu_item_id": self.item2.id, "quantity": 2},
            ],
        }
        return self.client.post(reverse("order-list-create"), payload, format="json")

    def test_menuitem_integration_and_50_50_calculation(self):
        self.client.force_authenticate(user=self.customer1)
        bad_res = self.client.post(
            reverse("order-list-create"),
            {"store": self.store1.id, "items": [{"menu_item_id": self.unavailable_item.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(bad_res.status_code, status.HTTP_400_BAD_REQUEST)

        cross_res = self.client.post(
            reverse("order-list-create"),
            {"store": self.store1.id, "items": [{"menu_item_id": self.other_store_item.id, "quantity": 1}]},
            format="json",
        )
        self.assertEqual(cross_res.status_code, status.HTTP_400_BAD_REQUEST)

        res = self._create_sample_order()
        self.assertEqual(res.status_code, status.HTTP_201_CREATED)
        order_data = res.data["order"]
        self.assertEqual(Decimal(order_data["total_amount"]), Decimal("1000.00"))
        self.assertEqual(Decimal(order_data["advance_amount"]), Decimal("500.00"))
        self.assertEqual(Decimal(order_data["remaining_amount"]), Decimal("1000.00"))
        self.assertEqual(order_data["status"], Order.Status.PENDING)
        self.assertEqual(order_data["payment_status"], Order.PaymentStatus.UNPAID)

    def test_duplicate_pending_payment_prevention(self):
        order_id = self._create_sample_order().data["order"]["id"]
        first_init = self.client.post(
            reverse("order-payment-initiate", kwargs={"pk": order_id}),
            {"payment_type": "advance", "payment_method": "bkash"},
            format="json",
        )
        self.assertEqual(first_init.status_code, status.HTTP_201_CREATED)

        second_init = self.client.post(
            reverse("order-payment-initiate", kwargs={"pk": order_id}),
            {"payment_type": "advance", "payment_method": "bkash"},
            format="json",
        )
        self.assertEqual(second_init.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Payment.objects.filter(order_id=order_id, payment_status=Payment.Status.PENDING).count(), 1)

    @override_settings(PAYMENT_WEBHOOK_SECRET="")
    def test_webhook_fail_closed_when_secret_missing(self):
        with patch.dict("os.environ", {"PAYMENT_WEBHOOK_SECRET": ""}, clear=False):
            self.assertFalse(PaymentGatewayService.verify_signature({"order_id": 1}, "any-signature"))
            with self.assertRaises(ImproperlyConfigured):
                PaymentGatewayService.generate_signature({"order_id": 1})

            res = self.client.post(
                reverse("payment-webhook-verify"),
                {"transaction_id": "TXN-1", "order_id": 1, "amount": "500.00", "status": "SUCCESS"},
                format="json",
                HTTP_X_PAYMENT_SIGNATURE="any-signature",
            )
            self.assertIn(res.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

    def test_webhook_signature_amount_mismatch_duplicate_and_failed_handling(self):
        order_id = self._create_sample_order().data["order"]["id"]
        init_res = self.client.post(
            reverse("order-payment-initiate", kwargs={"pk": order_id}),
            {"payment_type": "advance", "payment_method": "bkash", "gateway_name": "bkash_pg"},
            format="json",
        )
        self.assertEqual(init_res.status_code, status.HTTP_201_CREATED)
        txn_id = init_res.data["payment"]["transaction_id"]

        # 1. Invalid signature rejected
        webhook_payload = {
            "transaction_id": txn_id,
            "order_id": order_id,
            "amount": "500.00",
            "status": "SUCCESS",
            "gateway_name": "bkash_pg",
        }
        fake_res = self.client.post(
            reverse("payment-webhook-verify"),
            webhook_payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE="invalid-signature",
        )
        self.assertIn(fake_res.status_code, [status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN])

        # 2. Incorrect payment amount rejected even with valid signature
        wrong_amount_payload = {
            "transaction_id": txn_id,
            "order_id": order_id,
            "amount": "300.00",
            "status": "SUCCESS",
            "gateway_name": "bkash_pg",
        }
        wrong_sig = PaymentGatewayService.generate_signature(wrong_amount_payload)
        wrong_res = self.client.post(
            reverse("payment-webhook-verify"),
            wrong_amount_payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE=wrong_sig,
        )
        self.assertEqual(wrong_res.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Valid signature & exact amount verifies advance payment and confirms order
        sig = PaymentGatewayService.generate_signature(webhook_payload)
        ok_res = self.client.post(
            reverse("payment-webhook-verify"),
            webhook_payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE=sig,
        )
        self.assertEqual(ok_res.status_code, status.HTTP_200_OK)
        order = Order.objects.get(pk=order_id)
        self.assertEqual(order.payment_status, Order.PaymentStatus.PARTIAL)
        self.assertEqual(order.status, Order.Status.CONFIRMED)

        # 4. Duplicate webhook request rejected
        dup_res = self.client.post(
            reverse("payment-webhook-verify"),
            webhook_payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE=sig,
        )
        self.assertEqual(dup_res.status_code, status.HTTP_400_BAD_REQUEST)

    def test_failed_payment_keeps_order_unconfirmed(self):
        order_id = self._create_sample_order().data["order"]["id"]
        init_res = self.client.post(
            reverse("order-payment-initiate", kwargs={"pk": order_id}),
            {"payment_type": "advance"},
            format="json",
        )
        txn_id = init_res.data["payment"]["transaction_id"]
        fail_payload = {
            "transaction_id": txn_id,
            "order_id": order_id,
            "amount": "500.00",
            "status": "FAILED",
            "gateway_name": "generic_gateway",
        }
        sig = PaymentGatewayService.generate_signature(fail_payload)
        res = self.client.post(
            reverse("payment-webhook-verify"),
            fail_payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE=sig,
        )
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        order = Order.objects.get(pk=order_id)
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(order.payment_status, Order.PaymentStatus.UNPAID)

    def test_role_isolation_status_transitions_and_balance_payment(self):
        order_id = self._create_sample_order().data["order"]["id"]

        # Another customer cannot view tracking
        self.client.force_authenticate(user=self.customer2)
        self.assertEqual(
            self.client.get(reverse("order-track", kwargs={"pk": order_id})).status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Another shop owner cannot update status
        self.client.force_authenticate(user=self.owner2)
        self.assertEqual(
            self.client.patch(
                reverse("order-status-update", kwargs={"pk": order_id}),
                {"status": "cancelled"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Cannot confirm before advance payment is verified
        self.client.force_authenticate(user=self.owner1)
        self.assertEqual(
            self.client.patch(
                reverse("order-status-update", kwargs={"pk": order_id}),
                {"status": "confirmed"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Verify advance payment
        self.client.force_authenticate(user=self.customer1)
        init_res = self.client.post(
            reverse("order-payment-initiate", kwargs={"pk": order_id}),
            {"payment_type": "advance"},
            format="json",
        )
        txn_id = init_res.data["payment"]["transaction_id"]
        payload = {
            "transaction_id": txn_id,
            "order_id": order_id,
            "amount": "500.00",
            "status": "SUCCESS",
            "gateway_name": "generic_gateway",
        }
        self.client.post(
            reverse("payment-webhook-verify"),
            payload,
            format="json",
            HTTP_X_PAYMENT_SIGNATURE=PaymentGatewayService.generate_signature(payload),
        )

        # Invalid status transition rejected (confirmed -> delivered)
        self.client.force_authenticate(user=self.owner1)
        self.assertEqual(
            self.client.patch(
                reverse("order-status-update", kwargs={"pk": order_id}),
                {"status": "delivered"},
                format="json",
            ).status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # Valid status lifecycle transitions
        for next_st in ["preparing", "ready", "picked_up"]:
            r = self.client.patch(
                reverse("order-status-update", kwargs={"pk": order_id}),
                {"status": next_st},
                format="json",
            )
            self.assertEqual(r.status_code, status.HTTP_200_OK)

        # Customer cannot mark balance payment as complete
        self.client.force_authenticate(user=self.customer1)
        self.assertEqual(
            self.client.post(
                reverse("order-complete-payment", kwargs={"pk": order_id}),
                {"payment_method": "cash_on_delivery"},
                format="json",
            ).status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Authorized store owner completes balance payment
        self.client.force_authenticate(user=self.owner1)
        bal_res = self.client.post(
            reverse("order-complete-payment", kwargs={"pk": order_id}),
            {"payment_method": "cash_on_delivery"},
            format="json",
        )
        self.assertEqual(bal_res.status_code, status.HTTP_200_OK)
        self.assertEqual(bal_res.data["order"]["payment_status"], Order.PaymentStatus.PAID)
        self.assertEqual(Decimal(bal_res.data["order"]["remaining_amount"]), Decimal("0.00"))

        # Customer tracking returns complete breakdown
        self.client.force_authenticate(user=self.customer1)
        track_res = self.client.get(reverse("order-track", kwargs={"pk": order_id}))
        self.assertEqual(track_res.status_code, status.HTTP_200_OK)
        self.assertEqual(track_res.data["item_quantity"], 4)
        self.assertEqual(len(track_res.data["ordered_items"]), 2)
        self.assertEqual(track_res.data["current_status"], Order.Status.PICKED_UP)
        self.assertEqual(track_res.data["payment_summary"]["payment_status"], Order.PaymentStatus.PAID)
        self.assertEqual(Decimal(str(track_res.data["payment_summary"]["due_amount"])), Decimal("0.00"))
        self.assertIn("created_at", track_res.data)

        # Customer submits post-order feedback
        fb_res = self.client.post(
            reverse("order-feedback", kwargs={"pk": order_id}),
            {"rating": 5, "review": "Fast pickup and fresh food!"},
            format="json",
        )
        self.assertEqual(fb_res.status_code, status.HTTP_201_CREATED)


