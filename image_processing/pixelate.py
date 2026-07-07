"""
Core pixelation logic.

IMPORTANT: the logical pixel grid preserves the image's aspect ratio, so it
is generally NOT pixel_size x pixel_size. For a 1920x1080 image at
pixel_size=32, the grid is 32x18, not 32x32. Any code (frontend or backend)
that assumes a square grid will misalign hover/highlight boxes on
non-square images. grid_width/grid_height below are the single source of
truth for the grid shape and must be sent to the frontend rather than
recomputed there.
"""

from PIL import Image


def compute_grid_size(original_width, original_height, pixel_size):
    """
    Compute the logical grid dimensions for a given target pixel_size,
    keeping the long side equal to pixel_size and preserving aspect ratio.
    """
    if original_width >= original_height:
        grid_width = pixel_size
        grid_height = max(1, round(original_height * pixel_size / original_width))
    else:
        grid_height = pixel_size
        grid_width = max(1, round(original_width * pixel_size / original_height))
    return grid_width, grid_height


def pixelate_image(image, pixel_size):
    """
    Produce a pixelated version of `image`.

    Returns a dict with:
      - pixelated_image: full-resolution image (for display/download), with
        each logical pixel blown back up using NEAREST so edges stay sharp.
      - small_image: the actual grid_width x grid_height image, used to
        read exact per-cell colors without re-sampling artifacts.
      - grid_width, grid_height: the logical grid shape.
    """
    original_width, original_height = image.size
    grid_width, grid_height = compute_grid_size(
        original_width, original_height, pixel_size
    )

    small_image = image.resize((grid_width, grid_height), Image.Resampling.NEAREST)

    pixelated_image = small_image.resize(
        (original_width, original_height), Image.Resampling.NEAREST
    )

    return {
        "pixelated_image": pixelated_image,
        "small_image": small_image,
        "grid_width": grid_width,
        "grid_height": grid_height,
    }


def extract_pixel_grid(small_image):
    """
    Build a 2D list (row-major, row=y, col=x) of [r, g, b, hex] for every
    logical pixel. Sending this to the frontend up front means the browser
    never has to call getImageData() to find out a pixel's color.
    """
    from .utils import rgb_to_hex

    width, height = small_image.size
    pixels = small_image.load()

    grid = []
    for y in range(height):
        row = []
        for x in range(width):
            r, g, b = pixels[x, y][:3]
            row.append([r, g, b, rgb_to_hex(r, g, b)])
        grid.append(row)
    return grid
