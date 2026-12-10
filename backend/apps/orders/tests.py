from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase
from apps.stores.models import MenuItem, Store
from .models import CustomerFeedback, Order, OrderItem, Payment

User = get_user_model()


class OrderPhase2ModelTests(TestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="shop_owner_test",
            password="password123",
            role="shop_owner",
        )
        self.other_owner = User.objects.create_user(
            username="other_owner_test",
            password="password123",
            role="shop_owner",
        )
        self.customer = User.objects.create_user(
            username="customer_test",
            password="password123",
            role="customer",
        )
        self.store = Store.objects.create(
            owner=self.owner,
            name="Test Bakery",
        )
        self.item_burger = MenuItem.objects.create(
            store=self.store,
            name="Special Burger",
            price=Decimal("250.00"),
            is_available=True,
        )
        self.item_coffee = MenuItem.objects.create(
            store=self.store,
            name="Cold Coffee",
            price=Decimal("150.00"),
            is_available=True,
        )

    def test_order_totals_snapshots_and_50_50_payment_workflow(self):
        order = Order.objects.create(
            customer=self.customer,
            store=self.store,
            order_type=Order.OrderType.PICKUP,
        )
        oi1 = OrderItem.objects.create(order=order, menu_item=self.item_burger, quantity=2)
        oi2 = OrderItem.objects.create(order=order, menu_item=self.item_coffee, quantity=1)

        order.refresh_from_db()
        self.assertEqual(oi1.item_name, "Special Burger")
        self.assertEqual(oi1.unit_price, Decimal("250.00"))
        self.assertEqual(oi1.subtotal, Decimal("500.00"))
        self.assertEqual(oi2.subtotal, Decimal("150.00"))

        self.assertEqual(order.total_amount, Decimal("650.00"))
        self.assertEqual(order.advance_amount, Decimal("325.00"))
        self.assertEqual(order.remaining_amount, Decimal("650.00"))
        self.assertEqual(order.status, Order.Status.PENDING)
        self.assertEqual(order.payment_status, Order.PaymentStatus.UNPAID)

        Payment.objects.create(
            order=order,
            payment_type=Payment.PaymentType.ADVANCE,
            amount=Decimal("325.00"),
            payment_method=Order.PaymentMethod.BKASH,
            transaction_id="ADV1001",
            payment_status=Payment.Status.VERIFIED,
        )
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PARTIAL)
        self.assertEqual(order.status, Order.Status.CONFIRMED)
        self.assertEqual(order.remaining_amount, Decimal("325.00"))

        with self.assertRaises(PermissionError):
            order.transition_status(Order.Status.PREPARING, user=self.other_owner)

        order.transition_status(Order.Status.PREPARING, user=self.owner)
        order.transition_status(Order.Status.READY, user=self.owner)
        order.transition_status(Order.Status.PICKED_UP, user=self.owner)
        self.assertEqual(order.status, Order.Status.PICKED_UP)

        Payment.objects.create(
            order=order,
            payment_type=Payment.PaymentType.BALANCE,
            amount=Decimal("325.00"),
            payment_method=Order.PaymentMethod.CASH_ON_DELIVERY,
            payment_status=Payment.Status.VERIFIED,
        )
        order.refresh_from_db()
        self.assertEqual(order.payment_status, Order.PaymentStatus.PAID)
        self.assertEqual(order.remaining_amount, Decimal("0.00"))

        fb = CustomerFeedback.objects.create(
            order=order,
            customer=self.customer,
            rating=5,
            review="Fresh and fast!",
            store_status="Open",
        )
        self.assertEqual(order.feedback, fb)

    def test_invalid_status_skip_raises_validation_error(self):
        order = Order.objects.create(customer=self.customer, store=self.store)
        with self.assertRaises(ValidationError):
            order.transition_status(Order.Status.READY, user=self.owner)
