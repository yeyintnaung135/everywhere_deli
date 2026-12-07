from django.db import models


class Role(models.Model):
    SUPERUSER = "superuser"
    ADMIN = "admin"
    MANAGER = "manager"
    STAFF = "staff"
    DELIVERY_STAFF = "delivery_staff"
    NAME_CHOICES = (
        (SUPERUSER, "Superuser"),
        (ADMIN, "Admin"),
        (MANAGER, "Manager"),
        (STAFF, "Staff"),
        (DELIVERY_STAFF, "Delivery Staff"),
    )
    API_ROLE_NAMES = (ADMIN, MANAGER, STAFF, DELIVERY_STAFF)
    API_ROLE_CHOICES = (
        (ADMIN, "Admin"),
        (MANAGER, "Manager"),
        (STAFF, "Staff"),
        (DELIVERY_STAFF, "Delivery Staff"),
    )

    name = models.CharField(max_length=32, unique=True, choices=NAME_CHOICES)
    description = models.CharField(max_length=255, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "roles"
        ordering = ["id"]

    def __str__(self):
        return self.name
