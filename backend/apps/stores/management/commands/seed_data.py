from decimal import Decimal
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from apps.stores.models import MenuItem, Store

User = get_user_model()

SEED_STORES = [
    {
        "name": "Burger Lab",
        "store_type": Store.StoreType.RESTAURANT,
        "address": "Satmasjid Road, Dhanmondi, Dhaka",
        "items": [
            {
                "name": "Classic Chicken Burger",
                "description": "Crispy chicken fillet, cheddar slice, house garlic mayo, brioche bun.",
                "price": Decimal("299.00"),
            },
            {
                "name": "Beef Smash Burger",
                "description": "Double smashed beef patty, caramelized onions, smoky house sauce.",
                "price": Decimal("399.00"),
            },
            {
                "name": "French Fries",
                "description": "Golden crispy skin-on fries dusted with sea salt and paprika.",
                "price": Decimal("149.00"),
            },
            {
                "name": "Chicken Wings",
                "description": "6 pcs glazed spicy honey-garlic wings served with ranch dip.",
                "price": Decimal("249.00"),
            },
        ],
    },
    {
        "name": "Kacchi Bhai",
        "store_type": Store.StoreType.RESTAURANT,
        "address": "Ring Road, Mohammadpur, Dhaka",
        "items": [
            {
                "name": "Basmati Kacchi (Half)",
                "description": "Aromatic basmati rice, tender marinated mutton, potato, and borhani.",
                "price": Decimal("349.00"),
            },
            {
                "name": "Shahi Morog Polao",
                "description": "Fragrant chinigura rice with slow-cooked spiced roast chicken.",
                "price": Decimal("319.00"),
            },
        ],
    },
    {
        "name": "Pizza Point",
        "store_type": Store.StoreType.RESTAURANT,
        "address": "Tajmahal Road, Mohammadpur, Dhaka",
        "items": [
            {
                "name": "Pepperoni Classic 10\"",
                "description": "Hand-tossed crust, San Marzano tomato sauce, mozzarella, beef pepperoni.",
                "price": Decimal("499.00"),
            },
            {
                "name": "BBQ Chicken Feast 10\"",
                "description": "Smoky BBQ chicken, red onions, bell peppers, and melted mozzarella.",
                "price": Decimal("549.00"),
            },
        ],
    },
    {
        "name": "Burger & Co.",
        "store_type": Store.StoreType.CAFE,
        "address": "Lalmatia Block D, Dhaka",
        "items": [
            {
                "name": "Crispy Crunch Burger",
                "description": "Buttermilk fried chicken, slaw, pickles, toasted sesame bun.",
                "price": Decimal("279.00"),
            },
            {
                "name": "Cold Brew Iced Coffee",
                "description": "Slow-steeped dark roast coffee over ice with lightly sweetened cream.",
                "price": Decimal("189.00"),
            },
        ],
    },
]


class Command(BaseCommand):
    help = "Seed demo shop owner, stores, and menu items for Pick&Go."

    def handle(self, *args, **options):
        owner, created = User.objects.get_or_create(
            username="demo_owner",
            defaults={
                "email": "owner@pickgo.com",
                "first_name": "Rahim",
                "last_name": "Kitchen",
                "address": "Mohammadpur, Dhaka",
            },
        )
        if created:
            owner.set_password("PickGoOwner123!")
            owner.save()
            self.stdout.write(self.style.SUCCESS("Created demo_owner user."))
        owner.assign_role("shop_owner")

        created_stores = 0
        created_items = 0

        for entry in SEED_STORES:
            store, store_created = Store.objects.get_or_create(
                name=entry["name"],
                defaults={
                    "owner": owner,
                    "store_type": entry["store_type"],
                    "address": entry["address"],
                    "is_active": True,
                },
            )
            if store_created:
                created_stores += 1

            for item_data in entry["items"]:
                _, item_created = MenuItem.objects.get_or_create(
                    store=store,
                    name=item_data["name"],
                    defaults={
                        "description": item_data["description"],
                        "price": item_data["price"],
                        "is_available": True,
                    },
                )
                if item_created:
                    created_items += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {created_stores} stores created, {created_items} menu items created."
            )
        )
