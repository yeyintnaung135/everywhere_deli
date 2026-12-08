from django.db import models


class Shop(models.Model):
    name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True, db_index=True)
    address = models.TextField(blank=True)
    note = models.TextField(blank=True)

    is_active = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "shops"
        ordering = ["-created_at"]

    def __str__(self):
        if self.phone:
            return f"{self.name} ({self.phone})"
        return self.name
