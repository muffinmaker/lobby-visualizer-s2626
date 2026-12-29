// The soft light and shadow around letters. Blurring big text again on every frame is very slow on
// a 4K screen, so it is painted once on a small canvas and stretched; the music only changes how
// strongly it shows.

/** Sharpest letter height on the small canvas, in pixels. The blur hides that it is small. */
const LETTER = 44;

/**
 * spots: { char, x, y, rot, color } for each letter, x and y from the middle of the text in px.
 * layers: { blur, dx, dy, color, alpha } in letter heights; color null means the letter's own.
 */
export function paintHalo({ width, height, em, font, spots, layers }) {
  const pad = 2.2 * em;
  const k = Math.min(1, LETTER / em, 1600 / (width + pad * 2), 1200 / (height + pad * 2));
  const canvas = document.createElement('canvas');
  canvas.className = 'text-halo';
  canvas.width = Math.ceil((width + pad * 2) * k);
  canvas.height = Math.ceil((height + pad * 2) * k);
  canvas.style.left = `${(width / 2 - canvas.width / k / 2).toFixed(1)}px`;
  canvas.style.top = `${(height / 2 - canvas.height / k / 2).toFixed(1)}px`;
  canvas.style.width = `${(canvas.width / k).toFixed(1)}px`;
  canvas.style.height = `${(canvas.height / k).toFixed(1)}px`;
  // Kept out of the graphics card's own layers: next to such a layer, Chrome sometimes drops a letter for a frame.
  const pen = canvas.getContext('2d', { willReadFrequently: true });
  const size = em * k;
  pen.font = font(size);
  pen.textAlign = 'center';
  const box = pen.measureText('Hg');
  const baseline = ((box.fontBoundingBoxAscent ?? size * 0.9) - (box.fontBoundingBoxDescent ?? size * 0.25)) / 2;
  const aside = canvas.width + 200; // the letters themselves are drawn off the canvas, only their blur lands on it
  for (const layer of layers) {
    pen.shadowBlur = layer.blur * size;
    pen.shadowOffsetX = aside + (layer.dx ?? 0) * size;
    pen.shadowOffsetY = (layer.dy ?? 0) * size;
    pen.globalAlpha = layer.alpha ?? 1;
    for (const { char, x, y, rot, color } of spots) {
      pen.shadowColor = layer.color ?? color;
      pen.setTransform(1, 0, 0, 1, canvas.width / 2 + x * k - aside, canvas.height / 2 + y * k);
      pen.rotate((rot * Math.PI) / 180);
      pen.fillText(char, 0, baseline);
    }
  }
  return canvas;
}
