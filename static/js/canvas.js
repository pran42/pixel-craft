/*
 * canvas.js
 * Shared PixelCraft namespace + all canvas rendering and boundary math.
 *
 * KEY IDEA (fixes the highlight-box bug):
 * The pixel grid is NOT always pixelSize x pixelSize (aspect ratio is
 * preserved server-side, so e.g. a 16:9 image at "32" is a 32x18 grid).
 * We get the true grid_width/grid_height from the backend and precompute
 * two boundary arrays (colBoundaries, rowBoundaries) exactly once whenever
 * the image or layout changes. Both drawing the highlight AND hit-testing
 * the mouse read from these SAME arrays, so they can never disagree.
 * Nothing during mousemove ever redraws the pixelated image or touches
 * getImageData - only the transparent overlay canvas is cleared/redrawn.
 */

window.PixelCraft = window.PixelCraft || {};

(function (PC) {
    "use strict";

    PC.state = {
        uploadedFile: null,
        originalImage: null,

        pixelatedImage: null, // Image element (full-res pixelated PNG)
        gridWidth: 0,
        gridHeight: 0,
        pixels: [], // 2D array [row][col] -> [r, g, b, hex]

        currentPixelSize: 16,

        // Where the pixelated image is actually drawn inside pixelCanvas
        displayedImage: { x: 0, y: 0, width: 0, height: 0 },

        // Precomputed pixel-cell boundaries (single source of truth)
        colBoundaries: [],
        rowBoundaries: [],

        hoveredCell: null, // { col, row }
        selectedCell: null // { col, row }
    };

    PC.dom = {};

    PC.initCanvases = function () {
        const dom = PC.dom;

        dom.originalCanvas = document.getElementById("originalCanvas");
        dom.originalContext = dom.originalCanvas.getContext("2d");

        dom.pixelCanvas = document.getElementById("pixelCanvas");
        dom.pixelContext = dom.pixelCanvas.getContext("2d");

        dom.overlayCanvas = document.getElementById("overlayCanvas");
        dom.overlayContext = dom.overlayCanvas.getContext("2d");

        dom.uploadOverlay = document.getElementById("uploadOverlay");
        dom.hoverInfo = document.getElementById("hover-info");

        dom.originalContext.imageSmoothingEnabled = true;
        dom.pixelContext.imageSmoothingEnabled = false;
    };

    // ---------------- Original image canvas ----------------

    PC.resizeOriginalCanvas = function () {
        const { originalCanvas } = PC.dom;
        originalCanvas.width = originalCanvas.clientWidth;
        originalCanvas.height = originalCanvas.clientHeight;

        if (PC.state.originalImage) {
            PC.drawOriginalImage(PC.state.originalImage);
        }
    };

    PC.drawOriginalImage = function (image) {
        const { originalCanvas, originalContext, uploadOverlay } = PC.dom;

        originalContext.clearRect(0, 0, originalCanvas.width, originalCanvas.height);

        const fit = PC.computeContainFit(
            image.width,
            image.height,
            originalCanvas.width,
            originalCanvas.height
        );

        originalContext.drawImage(image, fit.x, fit.y, fit.width, fit.height);

        uploadOverlay.style.opacity = "0";
        uploadOverlay.style.pointerEvents = "none";
    };

    // ---------------- Pixelated image + overlay canvases ----------------

    PC.resizePixelCanvases = function () {
        const { pixelCanvas, overlayCanvas } = PC.dom;

        pixelCanvas.width = pixelCanvas.clientWidth;
        pixelCanvas.height = pixelCanvas.clientHeight;
        overlayCanvas.width = overlayCanvas.clientWidth;
        overlayCanvas.height = overlayCanvas.clientHeight;

        if (PC.state.pixelatedImage) {
            PC.renderPixelatedImage();
        }
    };

    /** Fit `width`x`height` inside `boxWidth`x`boxHeight`, centered. */
    PC.computeContainFit = function (width, height, boxWidth, boxHeight) {
        const scale = Math.min(boxWidth / width, boxHeight / height);
        const fitWidth = width * scale;
        const fitHeight = height * scale;
        return {
            x: Math.floor((boxWidth - fitWidth) / 2),
            y: Math.floor((boxHeight - fitHeight) / 2),
            width: fitWidth,
            height: fitHeight
        };
    };

    /** Draw the pixelated image onto pixelCanvas and recompute all boundary data. */
    PC.renderPixelatedImage = function () {
        const { pixelCanvas, pixelContext } = PC.dom;
        const image = PC.state.pixelatedImage;

        pixelContext.clearRect(0, 0, pixelCanvas.width, pixelCanvas.height);

        const fit = PC.computeContainFit(
            image.width,
            image.height,
            pixelCanvas.width,
            pixelCanvas.height
        );

        pixelContext.imageSmoothingEnabled = false;
        pixelContext.drawImage(image, fit.x, fit.y, fit.width, fit.height);

        PC.state.displayedImage = fit;
        PC.computeBoundaries();
        PC.redrawOverlay();
    };

    /**
     * Precompute pixel-cell boundary coordinates once. Cell `i` spans
     * [colBoundaries[i], colBoundaries[i+1]) horizontally (and similarly
     * for rows). This is the ONLY place these coordinates are rounded, so
     * rendering and hit-testing always agree exactly.
     */
    PC.computeBoundaries = function () {
        const { displayedImage, gridWidth, gridHeight } = PC.state;
        const colBoundaries = new Array(gridWidth + 1);
        const rowBoundaries = new Array(gridHeight + 1);

        for (let i = 0; i <= gridWidth; i++) {
            colBoundaries[i] = Math.round(
                displayedImage.x + (i * displayedImage.width) / gridWidth
            );
        }
        for (let i = 0; i <= gridHeight; i++) {
            rowBoundaries[i] = Math.round(
                displayedImage.y + (i * displayedImage.height) / gridHeight
            );
        }

        PC.state.colBoundaries = colBoundaries;
        PC.state.rowBoundaries = rowBoundaries;
    };

    /**
     * Find which grid cell contains canvas-space point (x, y).
     * Returns null if the point is outside the displayed image.
     */
    PC.getCellAt = function (x, y) {
        const { displayedImage, colBoundaries, rowBoundaries } = PC.state;

        if (
            x < displayedImage.x ||
            x >= displayedImage.x + displayedImage.width ||
            y < displayedImage.y ||
            y >= displayedImage.y + displayedImage.height
        ) {
            return null;
        }

        const col = PC.findBoundaryIndex(colBoundaries, x);
        const row = PC.findBoundaryIndex(rowBoundaries, y);

        if (col === -1 || row === -1) {
            return null;
        }

        return { col, row };
    };

    /** Binary search: find i such that boundaries[i] <= value < boundaries[i+1]. */
    PC.findBoundaryIndex = function (boundaries, value) {
        let low = 0;
        let high = boundaries.length - 2; // last valid cell index

        if (high < 0) return -1;

        while (low <= high) {
            const mid = (low + high) >> 1;
            if (value < boundaries[mid]) {
                high = mid - 1;
            } else if (value >= boundaries[mid + 1]) {
                low = mid + 1;
            } else {
                return mid;
            }
        }
        return -1;
    };

    /** Get the exact pixel rect (in canvas coordinates) for a given cell. */
    PC.getCellRect = function (col, row) {
        const { colBoundaries, rowBoundaries } = PC.state;
        const x0 = colBoundaries[col];
        const x1 = colBoundaries[col + 1];
        const y0 = rowBoundaries[row];
        const y1 = rowBoundaries[row + 1];
        return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
    };

    /** Clear the overlay and redraw the selected (locked) and hovered highlights. */
    PC.redrawOverlay = function () {
        const { overlayCanvas, overlayContext } = PC.dom;
        overlayContext.clearRect(0, 0, overlayCanvas.width, overlayCanvas.height);

        const { selectedCell, hoveredCell } = PC.state;

        if (selectedCell) {
            PC.drawCellOutline(selectedCell, {
                color: "#FFD54A",
                lineWidth: 2,
                glow: 12
            });
        }

        if (
            hoveredCell &&
            !(selectedCell && hoveredCell.col === selectedCell.col && hoveredCell.row === selectedCell.row)
        ) {
            PC.drawCellOutline(hoveredCell, {
                color: "#FFFFFF",
                lineWidth: 1,
                glow: 8
            });
        }
    };

    PC.drawCellOutline = function (cell, style) {
        const { overlayContext } = PC.dom;
        const rect = PC.getCellRect(cell.col, cell.row);

        overlayContext.save();
        overlayContext.shadowColor = style.color;
        overlayContext.shadowBlur = style.glow;
        overlayContext.strokeStyle = style.color;
        overlayContext.lineWidth = style.lineWidth;

        // Inset by half a line-width on each side so the border stays inside the cell
        const inset = style.lineWidth;
        overlayContext.strokeRect(
            rect.x + inset,
            rect.y + inset,
            Math.max(0, rect.width - inset * 2),
            Math.max(0, rect.height - inset * 2)
        );
        overlayContext.restore();
    };
})(window.PixelCraft);
