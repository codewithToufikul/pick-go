from decimal import Decimal
from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import MenuItem, Store

User = get_user_model()


class StoreApiTests(APITestCase):
    def setUp(self):
        self.owner = User.objects.create_user(
            username="owner1",
            email="owner1@example.com",
            password="StrongPassword123!",
            role="shop_owner",
        )
        self.store = Store.objects.create(
            owner=self.owner,
            name="Burger Lab",
            store_type=Store.StoreType.RESTAURANT,
            address="Dhanmondi, Dhaka",
            is_active=True,
        )
        self.item = MenuItem.objects.create(
            store=self.store,
            name="Classic Chicken Burger",
            price=Decimal("299.00"),
            is_available=True,
        )

    def test_list_active_stores(self):
        res = self.client.get(reverse("store-list-create"))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["name"], "Burger Lab")

    def test_list_store_menu(self):
        res = self.client.get(reverse("store-menu-list", args=[self.store.id]))
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(res.data), 1)
        self.assertEqual(res.data[0]["name"], "Classic Chicken Burger")
