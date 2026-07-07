from flask import Flask, render_template, request, jsonify

from image_processing.image_loader import load_image, allowed_file
from image_processing.pixelate import pixelate_image, extract_pixel_grid
from image_processing.utils import image_to_base64

app = Flask(__name__)

ALLOWED_PIXEL_SIZES = {16, 32, 64}
MAX_UPLOAD_BYTES = 15 * 1024 * 1024  # 15 MB
app.config["MAX_CONTENT_LENGTH"] = MAX_UPLOAD_BYTES


@app.route("/")
def home():
    return render_template("index.html")


@app.route("/pixelate", methods=["POST"])
def pixelate():
    try:
        image_file = request.files.get("image")

        if image_file is None or image_file.filename == "":
            return jsonify({"error": "No image uploaded."}), 400

        if not allowed_file(image_file.filename):
            return jsonify({
                "error": "Unsupported file type. Please upload a PNG, JPG, BMP, WEBP, or GIF."
            }), 400

        try:
            pixel_size = int(request.form.get("pixel_size", 16))
        except (TypeError, ValueError):
            return jsonify({"error": "Invalid pixel size."}), 400

        if pixel_size not in ALLOWED_PIXEL_SIZES:
            return jsonify({"error": "Pixel size must be 16, 32, or 64."}), 400

        image = load_image(image_file)

        result = pixelate_image(image, pixel_size)
        pixel_grid = extract_pixel_grid(result["small_image"])

        return jsonify({
            "image": image_to_base64(result["pixelated_image"]),
            "grid_width": result["grid_width"],
            "grid_height": result["grid_height"],
            "pixels": pixel_grid,
        })

    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True)
