import * as THREE from 'three';

/*
 * Every texture is drawn in code. No image files.
 */

function canvas(size: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c;
}

/**
 * Sunburst dial: an anisotropy direction map whose brushing radiates from the
 * centre. RG holds the direction in tangent space, B the strength.
 */
export function sunburstAnisotropyMap(size = 512) {
  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const half = size / 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - half) / half;
      const dy = (half - y - 0.5) / half;
      const len = Math.hypot(dx, dy) || 1;
      // Direction perpendicular to the radius gives the radial sunburst sheen.
      const ux = -dy / len;
      const uy = dx / len;
      const i = (y * size + x) * 4;
      img.data[i] = (ux * 0.5 + 0.5) * 255;
      img.data[i + 1] = (uy * 0.5 + 0.5) * 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

/**
 * Fine radial brushing for the sunburst: a normal map of hairline grooves
 * fanning out from the centre. Each groove tilts the normal sideways, so the
 * dial's sheen breaks into fine rays that move with the light.
 */
export function sunburstNormalMap(size = 1024, grooves = 1400) {
  let seed = 3;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Random groove depths around the circle, smoothed a touch.
  const raw = Array.from({ length: grooves }, () => rand() - 0.5);
  const depth = raw.map((v, i) => (v * 2 + raw[(i + 1) % grooves] + raw[(i + grooves - 1) % grooves]) / 4);

  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const half = size / 2;
  const strength = 0.55;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - half;
      const dy = half - y - 0.5;
      const r = Math.hypot(dx, dy) || 1;
      const a = (Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1;
      const f = a * grooves;
      const i0 = Math.floor(f) % grooves;
      const w = f - Math.floor(f);
      const d = depth[i0] * (1 - w) + depth[(i0 + 1) % grooves] * w;
      // Tilt along the tangent (perpendicular to the radius); fade at the centre.
      const k = d * strength * Math.min(r / (half * 0.08), 1);
      const tx = (-dy / r) * k;
      const ty = (dx / r) * k;
      const len = Math.hypot(tx, ty, 1);
      const o = (y * size + x) * 4;
      img.data[o] = (tx / len) * 127.5 + 127.5;
      img.data[o + 1] = (ty / len) * 127.5 + 127.5;
      img.data[o + 2] = (1 / len) * 127.5 + 127.5;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Printed dial layer: railway minute track, the ORVANE wordmark under 12 and
 * MERIDIAN above 6. Drawn once the self-hosted fonts are ready.
 */
export function dialPrintTexture(dialRadiusMm: number, size = 2048) {
  const c = canvas(size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const draw = () => {
    const ctx = c.getContext('2d')!;
    const k = size / (dialRadiusMm * 2); // px per mm
    const cx = size / 2;
    const cy = size / 2;
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#fff';

    // Railway minute track.
    const rIn = 15.35 * k;
    const rOut = 15.95 * k;
    ctx.lineWidth = 0.05 * k;
    for (const r of [rIn, rOut]) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      const sx = Math.sin(a);
      const sy = -Math.cos(a);
      ctx.lineWidth = (i % 5 === 0 ? 0.22 : 0.09) * k;
      ctx.beginPath();
      ctx.moveTo(cx + sx * rIn, cy + sy * rIn);
      ctx.lineTo(cx + sx * rOut, cy + sy * rOut);
      ctx.stroke();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Wordmark.
    const wordSize = 2.35 * k;
    ctx.font = `300 ${wordSize}px "Cormorant Garamond"`;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${wordSize * 0.14}px`;
    ctx.fillText('ORVANE', cx + wordSize * 0.07, cy - 7.4 * k);

    // Model name.
    const modelSize = 0.72 * k;
    ctx.font = `500 ${modelSize}px Inter`;
    (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing =
      `${modelSize * 0.42}px`;
    ctx.fillText('MERIDIAN', cx + modelSize * 0.21, cy + 8.6 * k);

    tex.needsUpdate = true;
  };

  draw();
  Promise.all([
    document.fonts.load('300 64px "Cormorant Garamond"'),
    document.fonts.load('500 32px Inter'),
  ])
    .then(draw)
    .catch(() => undefined);

  return tex;
}

/**
 * Leather grain as a tangent-space normal map. Height comes from cellular
 * (Worley) noise: soft pebbles separated by fine creases. Tiles seamlessly.
 */
export function leatherNormalTexture(size = 512, cells = 30) {
  let seed = 11;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const pts: [number, number][] = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([i + rand(), j + rand()]);

  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const gx = (x / size) * cells;
      const gy = (y / size) * cells;
      const ci = Math.floor(gx);
      const cj = Math.floor(gy);
      let f1 = 9;
      let f2 = 9;
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const ii = (ci + di + cells) % cells;
          const jj = (cj + dj + cells) % cells;
          const [px, py] = pts[jj * cells + ii];
          const dx = px + (ci + di - ii) - gx;
          const dy = py + (cj + dj - jj) - gy;
          const d = Math.hypot(dx, dy);
          if (d < f1) {
            f2 = f1;
            f1 = d;
          } else if (d < f2) f2 = d;
        }
      }
      // Rounded pebbles with creases where cells meet.
      height[y * size + x] = Math.min((f2 - f1) * 2.2, 1) ** 0.6;
    }
  }

  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const h = (x: number, y: number) => height[((y + size) % size) * size + ((x + size) % size)];
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength;
      const dy = (h(x, y - 1) - h(x, y + 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      img.data[i] = (-dx / len) * 127.5 + 127.5;
      img.data[i + 1] = (-dy / len) * 127.5 + 127.5;
      img.data[i + 2] = (1 / len) * 127.5 + 127.5;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/** Soft elliptical pool of light on the floor under the watch (light falloff). */
export function floorPoolTexture(size = 512) {
  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  g.addColorStop(0.7, 'rgba(255,255,255,0.12)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
