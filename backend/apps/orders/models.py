from decimal import Decimal
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone
from apps.stores.models import MenuItem, Store


class Order(models.Model):
    """Customer order, 50/50 payment state, and sequential tracking workflow."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        PREPARING = "preparing", "Preparing"
        READY = "ready", "Ready"
        PICKED_UP = "picked_up", "Picked Up"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PARTIAL = "partial", "50% Advance Paid"
        PAID = "paid", "Fully Paid"
        REFUNDED = "refunded", "Refunded"

    class PaymentMethod(models.TextChoices):
        CASH_ON_DELIVERY = "cash_on_delivery", "Cash on Delivery"
        BKASH = "bkash", "bKash"
        NAGAD = "nagad", "Nagad"
        CARD = "card", "Card"

    class OrderType(models.TextChoices):
        PICKUP = "pickup", "Pickup"
        DELIVERY = "delivery", "Delivery"

    VALID_TRANSITIONS = {
        Status.PENDING: [Status.CONFIRMED, Status.CANCELLED],
        Status.CONFIRMED: [Status.PREPARING, Status.CANCELLED],
        Status.PREPARING: [Status.READY, Status.CANCELLED],
        Status.READY: [Status.PICKED_UP, Status.DELIVERED, Status.CANCELLED],
        Status.PICKED_UP: [],
        Status.DELIVERED: [],
        Status.CANCELLED: [],
    }

    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    store = models.ForeignKey(
        Store,
        on_delete=models.CASCADE,
        related_name="orders",
    )
    order_type = models.CharField(
        max_length=15,
        choices=OrderType.choices,
        default=OrderType.PICKUP,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    payment_status = models.CharField(
        max_length=20,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
    )
    payment_method = models.CharField(
        max_length=25,
        choices=PaymentMethod.choices,
        default=PaymentMethod.BKASH,
    )
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    advance_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    remaining_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    paid_amount = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    transaction_id = models.CharField(max_length=100, blank=True)
    delivery_address = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def due_amount(self):
        return max(Decimal("0.00"), self.total_amount - self.paid_amount)

    def calculate_totals(self):
        """Calculates total_amount, 50% advance_amount, and remaining_amount from OrderItems."""
        total = sum(
            (item.subtotal for item in self.items.all()),
            Decimal("0.00"),
        )
        advance = (total * Decimal("0.50")).quantize(Decimal("0.01"))
        remaining = max(Decimal("0.00"), total - self.paid_amount)

        self.total_amount = total
        self.advance_amount = advance
        self.remaining_amount = remaining
        self.save(
            update_fields=[
                "total_amount",
                "advance_amount",
                "remaining_amount",
                "updated_at",
            ]
        )

    def sync_payment_state(self):
        """Recalculates paid_amount & remaining_amount from verified Payment transactions."""
        verified_total = sum(
            (
                p.amount
                for p in self.payments.filter(payment_status=Payment.Status.VERIFIED)
            ),
            Decimal("0.00"),
        )
        self.paid_amount = verified_total
        self.remaining_amount = max(Decimal("0.00"), self.total_amount - verified_total)

        if self.total_amount > Decimal("0.00") and verified_total >= self.total_amount:
            self.payment_status = self.PaymentStatus.PAID
        elif verified_total >= self.advance_amount and verified_total > Decimal("0.00"):
            self.payment_status = self.PaymentStatus.PARTIAL
            if self.status == self.Status.PENDING:
                self.status = self.Status.CONFIRMED
        else:
            self.payment_status = self.PaymentStatus.UNPAID

        self.save(
            update_fields=[
                "paid_amount",
                "remaining_amount",
                "payment_status",
                "status",
                "updated_at",
            ]
        )

    def transition_status(self, new_status, user=None):
        """Validates store owner permission and sequential status transitions."""
        if user is not None:
            is_owner = getattr(self.store, "owner_id", None) == user.id
            if not (is_owner or user.is_staff or user.is_superuser):
                raise PermissionError("Only the authorized store owner can update order status.")

        if new_status == self.status:
            return

        allowed = self.VALID_TRANSITIONS.get(self.status, [])
        if new_status not in allowed:
            raise ValidationError(f"Cannot transition order from '{self.status}' to '{new_status}'.")

        if new_status == self.Status.CONFIRMED and self.payment_status == self.PaymentStatus.UNPAID:
            raise ValidationError("Order cannot be confirmed before 50% advance payment is verified.")

        self.status = new_status
        self.save(update_fields=["status", "updated_at"])

    def __str__(self):
        return f"Order #{self.id} - {self.store.name} ({self.get_status_display()})"


class OrderItem(models.Model):
    """Line item inside an order with MenuItem price & name snapshots."""

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="items",
    )
    menu_item = models.ForeignKey(
        MenuItem,
        on_delete=models.PROTECT,
        related_name="order_items",
    )
    item_name = models.CharField(max_length=255, blank=True)
    quantity = models.PositiveIntegerField(default=1, validators=[MinValueValidator(1)])
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))
    subtotal = models.DecimalField(max_digits=10, decimal_places=2, default=Decimal("0.00"))

    def clean(self):
        if self.order_id and self.menu_item_id:
            if self.menu_item.store_id != self.order.store_id:
                raise ValidationError(
                    f"MenuItem '{self.menu_item.name}' does not belong to store '{self.order.store.name}'."
                )

    def save(self, *args, **kwargs):
        if self.menu_item_id:
            if not self.item_name:
                self.item_name = self.menu_item.name
            if not self.unit_price or self.unit_price == Decimal("0.00"):
                self.unit_price = self.menu_item.price
        self.subtotal = (self.unit_price * self.quantity).quantize(Decimal("0.01"))
        self.full_clean()
        super().save(*args, **kwargs)
        self.order.calculate_totals()

    def __str__(self):
        label = self.item_name or self.menu_item.name
        return f"{self.quantity}x {label} (Order #{self.order_id})"


class Payment(models.Model):
    """Tracks Advance (50%) and Balance (50%) payment transactions separately."""

    class PaymentType(models.TextChoices):
        ADVANCE = "advance", "Advance (50%)"
        BALANCE = "balance", "Balance (50%)"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        VERIFIED = "verified", "Verified"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    order = models.ForeignKey(
        Order,
        on_delete=models.CASCADE,
        related_name="payments",
    )
    payment_type = models.CharField(
        max_length=20,
        choices=PaymentType.choices,
        default=PaymentType.ADVANCE,
    )
    amount = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )
    payment_method = models.CharField(
        max_length=25,
        choices=Order.PaymentMethod.choices,
        default=Order.PaymentMethod.BKASH,
    )
    transaction_id = models.CharField(max_length=100, blank=True)
    payment_status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )
    payment_date = models.DateTimeField(default=timezone.now)

    def clean(self):
        if self.order_id:
            if self.payment_type == self.PaymentType.ADVANCE and self.amount < self.order.advance_amount:
                raise ValidationError(
                    f"Advance payment must be at least 50% ({self.order.advance_amount} BDT)."
                )
            if self.payment_type == self.PaymentType.BALANCE and self.order.payment_status == Order.PaymentStatus.UNPAID:
                raise ValidationError("Advance payment must be verified before recording balance payment.")

    def save(self, *args, **kwargs):
        self.full_clean()
        super().save(*args, **kwargs)
        if self.transaction_id and self.payment_status == self.Status.VERIFIED:
            self.order.transaction_id = self.transaction_id
            self.order.payment_method = self.payment_method
            self.order.save(update_fields=["transaction_id", "payment_method", "updated_at"])
        self.order.sync_payment_state()

    def __str__(self):
        return f"{self.get_payment_type_display()} - {self.amount} BDT (Order #{self.order_id})"


class CustomerFeedback(models.Model):
    """Customer review and store status feedback tied to an order."""

    order = models.OneToOneField(
        Order,
        on_delete=models.CASCADE,
        related_name="feedback",
    )
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="feedbacks",
    )
    review = models.TextField(blank=True)
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)],
        default=5,
    )
    store_status = models.CharField(max_length=50, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Feedback for Order #{self.order_id} ({self.rating}/5)"