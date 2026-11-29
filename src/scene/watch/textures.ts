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

/** Leather grain: soft cellular noise for the bump map. Tiles seamlessly. */
export function leatherGrainTexture(size = 512) {
  const c = canvas(size);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = 'rgb(128,128,128)';
  ctx.fillRect(0, 0, size, size);

  // Deterministic pseudo-random so the grain is identical on every load.
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const blot = (x: number, y: number, r: number) => {
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  };

  for (let i = 0; i < 2600; i++) {
    const v = rand() > 0.5 ? 150 + rand() * 40 : 80 + rand() * 40;
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    blot(rand() * size, rand() * size, 2 + rand() * 6);
  }
  ctx.filter = 'blur(1.2px)';
  ctx.drawImage(c, 0, 0);
  ctx.filter = 'none';

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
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
