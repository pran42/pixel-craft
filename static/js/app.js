/*
 * app.js
 * Entry point: wires up DOM events. Loaded last, after canvas.js,
 * upload.js, and hover.js have populated window.PixelCraft.
 */

(function (PC) {
    "use strict";

    function init() {
        PC.initCanvases();
        PC.resizeOriginalCanvas();
        PC.resizePixelCanvases();

        window.addEventListener("resize", function () {
            PC.resizeOriginalCanvas();
            PC.resizePixelCanvases();
        });

        // ---- Upload ----
        const uploadButton = document.getElementById("upload-btn");
        const imageInput = document.getElementById("imageInput");
        const cameraButton =document.getElementById("camera-btn");
        const captureButton = document.getElementById("capture-btn");
        uploadButton.addEventListener("click", function () {
            imageInput.click();
        });
        
        cameraButton.addEventListener("click", function () {
            PC.startCamera();
        });
        captureButton.addEventListener("click", function () {
            PC.capturePhoto();
        });

        imageInput.addEventListener("change", function (event) {
            PC.handleFileSelected(event.target.files[0]);
        });

        // ---- Pixel size buttons ----
        const sizeButtons = document.querySelectorAll(".size-btn");
        sizeButtons.forEach(function (button) {
            button.addEventListener("click", function () {
                sizeButtons.forEach(function (b) {
                    b.classList.remove("active");
                });
                button.classList.add("active");
                PC.requestPixelation(button.dataset.size);
            });
        });

        // ---- Download ----
        const downloadButton = document.getElementById("download-btn");
        downloadButton.addEventListener("click", function () {
            PC.downloadPixelatedImage();
        });

        // ---- Hover / click on the pixel canvas ----
        const pixelCanvas = document.getElementById("pixelCanvas");
        pixelCanvas.addEventListener("mousemove", PC.handlePixelMouseMove);
        pixelCanvas.addEventListener("mouseleave", PC.handlePixelMouseLeave);
        pixelCanvas.addEventListener("click", PC.handlePixelClick);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})(window.PixelCraft);
