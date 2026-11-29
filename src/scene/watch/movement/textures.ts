import * as THREE from 'three';

/*
 * Movement finishes, drawn in code.
 */

/**
 * Perlage: overlapping circular graining. Each spot is circularly brushed, so
 * the anisotropy direction runs around the spot's centre; later spots overlap
 * earlier ones, as when the plate is grained row by row. Tiles seamlessly.
 */
export function perlageAnisotropyMap(size = 512, spotsPerTile = 8) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const cell = size / spotsPerTile;
  const radius = cell * 0.82;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const ci = Math.floor(x / cell);
      const cj = Math.floor(y / cell);
      let best = -1;
      let bx = 0;
      let by = 0;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const i = ci + di;
          const j = cj + dj;
          // Every other row is offset by half a spot, like real perlage.
          const sx = (i + 0.5 + (((j % 2) + 2) % 2) * 0.5) * cell;
          const sy = (j + 0.5) * cell;
          const dx = x - sx;
          const dy = y - sy;
          if (dx * dx + dy * dy > radius * radius) continue;
          const wrappedJ = ((j % spotsPerTile) + spotsPerTile) % spotsPerTile;
          const wrappedI = ((i % spotsPerTile) + spotsPerTile) % spotsPerTile;
          const order = wrappedJ * spotsPerTile + wrappedI;
          if (order > best) {
            best = order;
            bx = dx;
            by = dy;
          }
        }
      }
      const len = Math.hypot(bx, by) || 1;
      // Tangent around the spot centre (canvas Y points down; texture V up).
      const ux = -(-by) / len;
      const uy = bx / len;
      const o = (y * size + x) * 4;
      img.data[o] = (ux * 0.5 + 0.5) * 255;
      img.data[o + 1] = (uy * 0.5 + 0.5) * 255;
      img.data[o + 2] = 255;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Côtes de Genève: parallel stripes, each polished brighter along its crest.
 * A roughness map (green channel) repeated across the bridge tops.
 */
export function cotesRoughnessMap(width = 256) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = 4;
  const ctx = c.getContext('2d')!;
  for (let x = 0; x < width; x++) {
    const u = x / width; // 0..1 across one stripe
    const d = Math.abs(u - 0.5) * 2; // 0 at the crest
    const rough = 0.27 + 0.08 * d * d; // a narrow range: fine, subtle stripes
    const v = Math.round(rough * 255);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(x, 0, 1, 4);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}
