/*
 * hover.js
 * Mouse interaction for the pixel canvas.
 *
 * Nothing here ever redraws pixelCanvas or calls getImageData: colors come
 * straight from PC.state.pixels (sent by the backend), and only the
 * transparent overlay canvas is touched on mousemove.
 */

window.PixelCraft = window.PixelCraft || {};

(function (PC) {
    "use strict";

    PC.formatCellInfo = function (cell, locked) {
        const [r, g, b, hex] = PC.state.pixels[cell.row][cell.col];
        const lockLabel = locked ? " (locked)" : "";
        return (
            `RGB (${r}, ${g}, ${b})` +
            `&nbsp;&nbsp;HEX ${hex}` +
            `&nbsp;&nbsp;X:${cell.col}` +
            `&nbsp;&nbsp;Y:${cell.row}${lockLabel}`
        );
    };

    PC.updateInfoPanel = function () {
        const { hoveredCell, selectedCell } = PC.state;
        const info = PC.dom.hoverInfo;
        info.classList.remove("error");

        if (hoveredCell) {
            info.innerHTML = PC.formatCellInfo(hoveredCell, false);
        } else if (selectedCell) {
            info.innerHTML = PC.formatCellInfo(selectedCell, true);
        } else {
            info.textContent = "Hover over a pixel";
        }
    };

    PC.getCanvasPoint = function (event) {
        const rect = PC.dom.pixelCanvas.getBoundingClientRect();
        return {
            x: event.clientX - rect.left,
            y: event.clientY - rect.top
        };
    };

    PC.handlePixelMouseMove = function (event) {
        if (!PC.state.pixelatedImage) return;

        const point = PC.getCanvasPoint(event);
        const cell = PC.getCellAt(point.x, point.y);

        PC.state.hoveredCell = cell;
        PC.updateInfoPanel();
        PC.redrawOverlay();
    };

    PC.handlePixelMouseLeave = function () {
        PC.state.hoveredCell = null;
        PC.updateInfoPanel();
        PC.redrawOverlay();
    };

    PC.handlePixelClick = function (event) {
        if (!PC.state.pixelatedImage) return;

        const point = PC.getCanvasPoint(event);
        const cell = PC.getCellAt(point.x, point.y);

        if (!cell) return;

        const { selectedCell } = PC.state;
        const isSameCell = selectedCell && selectedCell.col === cell.col && selectedCell.row === cell.row;

        PC.state.selectedCell = isSameCell ? null : cell;
        PC.updateInfoPanel();
        PC.redrawOverlay();

        if (!isSameCell) {
            PC.animateSelection(cell);
        }
    };

    /** Brief pulsing ring animation to draw attention to a newly locked cell. */
    PC.animateSelection = function (cell) {
        const durationMs = 260;
        const startTime = performance.now();

        function step(now) {
            // Stop if the user already moved on to a different selection
            if (!PC.state.selectedCell || PC.state.selectedCell.col !== cell.col || PC.state.selectedCell.row !== cell.row) {
                return;
            }

            const elapsed = now - startTime;
            const progress = Math.min(1, elapsed / durationMs);
            const pulse = 1 - progress; // fades out

            PC.redrawOverlay();

            const rect = PC.getCellRect(cell.col, cell.row);
            const { overlayContext } = PC.dom;
            const expand = pulse * 8;

            overlayContext.save();
            overlayContext.globalAlpha = pulse;
            overlayContext.strokeStyle = "#FFD54A";
            overlayContext.lineWidth = 2;
            overlayContext.strokeRect(
                rect.x - expand,
                rect.y - expand,
                rect.width + expand * 2,
                rect.height + expand * 2
            );
            overlayContext.restore();

            if (progress < 1) {
                requestAnimationFrame(step);
            } else {
                PC.redrawOverlay();
            }
        }

        requestAnimationFrame(step);
    };
})(window.PixelCraft);
