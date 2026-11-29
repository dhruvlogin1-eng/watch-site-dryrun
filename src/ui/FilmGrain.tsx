import { useEffect, useRef } from 'react';

/**
 * Very subtle film grain over the whole page. The noise tile is drawn in code
 * once; light and dark specks at low alpha so the black barely shifts.
 * It shimmers by jumping the layer between a few offsets (compositor only),
 * and holds still with prefers-reduced-motion (handled in CSS).
 */
export function FilmGrain() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const size = 192;
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const ctx = c.getContext('2d');
    if (!ctx || !ref.current) return;
    const img = ctx.createImageData(size, size);
    const strength = 15; // max alpha out of 255
    for (let i = 0; i < size * size; i++) {
      const v = Math.random() * 2 - 1;
      const o = i * 4;
      const tone = v > 0 ? 255 : 0;
      img.data[o] = img.data[o + 1] = img.data[o + 2] = tone;
      img.data[o + 3] = Math.abs(v) ** 1.5 * strength;
    }
    ctx.putImageData(img, 0, 0);
    ref.current.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
  }, []);

  return <div ref={ref} className="grain" aria-hidden="true" />;
}
