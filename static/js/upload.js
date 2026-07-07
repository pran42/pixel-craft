/*
 * upload.js
 * File selection, sending the image to Flask, and unpacking the response
 * into PixelCraft.state (grid size + pixel color grid + display image).
 */

window.PixelCraft = window.PixelCraft || {};

(function (PC) {
    "use strict";

    PC.setStatusMessage = function (message, isError) {
        const info = PC.dom.hoverInfo;
        info.textContent = message;
        info.classList.toggle("error", Boolean(isError));
    };

    PC.handleFileSelected = function (file) {
        if (!file) return;

        PC.state.uploadedFile = file;
        PC.state.selectedCell = null;
        PC.state.hoveredCell = null;

        const image = new Image();
        image.onload = function () {
            PC.state.originalImage = image;
            PC.drawOriginalImage(image);
            PC.requestPixelation(PC.state.currentPixelSize);
        };
        image.onerror = function () {
            PC.setStatusMessage("Could not read that image file.", true);
        };
        image.src = URL.createObjectURL(file);
    };

    /** Send the uploaded file to Flask and render the returned pixel grid. */
    PC.requestPixelation = async function (pixelSize) {
        PC.state.currentPixelSize = Number(pixelSize);

        if (!PC.state.uploadedFile) {
            return;
        }

        PC.setStatusMessage("Pixelating...", false);

        const formData = new FormData();
        formData.append("image", PC.state.uploadedFile);
        formData.append("pixel_size", PC.state.currentPixelSize);

        let response;
        try {
            response = await fetch("/pixelate", {
                method: "POST",
                body: formData
            });
        } catch (networkError) {
            PC.setStatusMessage("Network error - is the server running?", true);
            return;
        }

        let data;
        try {
            data = await response.json();
        } catch (parseError) {
            PC.setStatusMessage("Unexpected server response.", true);
            return;
        }

        if (!response.ok || data.error) {
            PC.setStatusMessage(data.error || "Something went wrong.", true);
            return;
        }

        PC.state.gridWidth = data.grid_width;
        PC.state.gridHeight = data.grid_height;
        PC.state.pixels = data.pixels;
        PC.state.selectedCell = null;
        PC.state.hoveredCell = null;

        const image = new Image();
        image.onload = function () {
            PC.state.pixelatedImage = image;
            PC.renderPixelatedImage();
            PC.setStatusMessage("Hover over a pixel", false);
        };
        image.onerror = function () {
            PC.setStatusMessage("Could not load the pixelated image.", true);
        };
        image.src = "data:image/png;base64," + data.image;
    };

    PC.downloadPixelatedImage = function () {
        if (!PC.state.pixelatedImage) return;

        const link = document.createElement("a");
        link.href = PC.state.pixelatedImage.src;
        link.download = "pixelcraft_" + PC.state.currentPixelSize + "x" + PC.state.currentPixelSize + ".png";
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    //22222222222222222222
PC.startCamera = async function () {

    const video = document.getElementById("cameraPreview");
    const captureButton = document.getElementById("capture-btn");
    const overlay = document.getElementById("uploadOverlay");

    try {

        const stream = await navigator.mediaDevices.getUserMedia({
            video: true
        });

        video.srcObject = stream;

        video.hidden = false;
        captureButton.hidden = false;

        overlay.style.opacity = "1";
        overlay.style.pointerEvents = "auto";

    } catch {

        PC.setStatusMessage("Unable to access camera.", true);

    }

};

PC.capturePhoto = function () {

    const video = document.getElementById("cameraPreview");
    const canvas = document.getElementById("captureCanvas");
    const captureButton = document.getElementById("capture-btn");

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    const ctx = canvas.getContext("2d");

    ctx.drawImage(video, 0, 0);

    canvas.toBlob(function (blob) {

        const file = new File(
            [blob],
            "camera.png",
            {
                type: "image/png"
            }
        );

        if (video.srcObject) {

            video.srcObject.getTracks().forEach(function (track) {
                track.stop();
            });

            video.srcObject = null;
        }

        video.hidden = true;
        captureButton.hidden = true;

        PC.handleFileSelected(file);

    }, "image/png");

};
})(window.PixelCraft);

