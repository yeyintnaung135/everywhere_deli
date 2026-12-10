from pathlib import Path

from rest_framework.exceptions import ValidationError

ALLOWED_PARCEL_PHOTO_CONTENT_TYPES = {
    "image/jpeg",
    "image/png",
    "image/webp",
}

ALLOWED_PARCEL_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

MAX_PARCEL_PHOTO_BYTES = 5 * 1024 * 1024


def validate_parcel_photo_file(uploaded_file):
    if uploaded_file is None:
        raise ValidationError({"parcel_photo": ["Parcel photo is required."]})

    content_type = (getattr(uploaded_file, "content_type", "") or "").lower()
    name = getattr(uploaded_file, "name", "") or ""
    extension = Path(name).suffix.lower()
    size = getattr(uploaded_file, "size", None)

    if content_type not in ALLOWED_PARCEL_PHOTO_CONTENT_TYPES:
        raise ValidationError(
            {
                "parcel_photo": [
                    "Only photo files are allowed (JPEG, PNG, or WebP)."
                ]
            }
        )

    if extension not in ALLOWED_PARCEL_PHOTO_EXTENSIONS:
        raise ValidationError(
            {
                "parcel_photo": [
                    "Only photo files are allowed (JPEG, PNG, or WebP)."
                ]
            }
        )

    if size is not None and size > MAX_PARCEL_PHOTO_BYTES:
        raise ValidationError(
            {"parcel_photo": ["Parcel photo must be 5MB or smaller."]}
        )

    return uploaded_file
