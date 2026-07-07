"""
Handles loading an uploaded file into a clean, ready-to-process PIL Image.
"""

from PIL import Image, ImageOps

ALLOWED_EXTENSIONS = {"png", "jpg", "jpeg", "bmp", "webp", "gif"}


def allowed_file(filename):
    """Check whether the uploaded filename has a supported image extension."""
    if not filename or "." not in filename:
        return False
    extension = filename.rsplit(".", 1)[1].lower()
    return extension in ALLOWED_EXTENSIONS


def load_image(file_storage):
    """
    Load an image from a Flask FileStorage object.

    - Corrects orientation using EXIF data (important for phone photos).
    - Converts to RGB so downstream processing never has to deal with
      palette images, alpha channels, or grayscale images.
    """
    image = Image.open(file_storage)
    image = ImageOps.exif_transpose(image)
    image = image.convert("RGB")
    return image
