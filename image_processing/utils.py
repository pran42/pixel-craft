"""
Small shared helpers used across the image_processing package.
"""

import base64
from io import BytesIO


def image_to_base64(image, image_format="PNG"):
    """Encode a PIL Image as a base64 string suitable for embedding in JSON."""
    buffer = BytesIO()
    image.save(buffer, format=image_format)
    return base64.b64encode(buffer.getvalue()).decode("utf-8")


def rgb_to_hex(r, g, b):
    """Convert an RGB triple into an uppercase '#RRGGBB' hex string."""
    return "#{:02X}{:02X}{:02X}".format(r, g, b)
