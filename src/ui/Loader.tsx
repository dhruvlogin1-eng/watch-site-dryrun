import { useEffect, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import gsap from 'gsap';
import * as THREE from 'three';

import { HDRI_STUDIO, HDRI_STUDIO_BYTES } from '../lib/assets';
import { DEMO } from '../lib/debug';
import { prefersReducedMotion } from '../lib/media';
import { lockScroll } from '../scroll/scrollTo';
import { openIntroGate, sceneReady } from '../story/config';

// Completed downloads are kept in memory, so the scene's own HDR loader
// reuses this request instead of fetching the file a second time (an
// in-flight request is shared too).
THREE.Cache.enabled = true;

/**
 * Loading screen with real progress: the HDRI's bytes as they arrive (the
 * bulk of the payload), drei's useProgress for everything three.js loads,
 * and the first rendered frame. The wordmark holds while a thin gold line
 * fills; then it fades into section 1, and the intro begins.
 */
export function Loader() {
  const { progress: items } = useProgress();
  const [bytes, setBytes] = useState(0);
  const [ready, setReady] = useState(false);
  const [gone, setGone] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  const reduced = useRef(prefersReducedMotion());

  useEffect(() => {
    lockScroll(true);
    // Chunks arrive in bursts of hundreds: keep the latest value in a ref and
    // update React at most once per frame, and only when the percent changes.
    let latest = 0;
    let shown = -1;
    let raf = 0;
    const flush = () => {
      raf = 0;
      const pct = Math.floor(latest * 100);
      if (pct !== shown) {
        shown = pct;
        setBytes(latest);
      }
    };
    const update = (v: number) => {
      latest = v;
      if (!raf) raf = requestAnimationFrame(flush);
    };
    new THREE.FileLoader()
      .setResponseType('arraybuffer')
      .load(
        HDRI_STUDIO,
        () => update(1),
        (e) => {
          const total = e.lengthComputable && e.total > 0 ? e.total : HDRI_STUDIO_BYTES;
          update(Math.min(e.loaded / total, 1));
        },
        () => update(1),
      );
    sceneReady.then(() => setReady(true));
    return () => {
      cancelAnimationFrame(raf);
      lockScroll(false);
    };
  }, []);

  // Bytes carry most of the weight; the last step is the first real frame.
  const progress = ready ? 1 : Math.min(0.96, 0.8 * bytes + 0.16 * (items / 100));
  const percent = Math.round(progress * 100);

  // One tween per change in progress; nothing per frame.
  useEffect(() => {
    if (!line.current) return;
    if (reduced.current) {
      gsap.set(line.current, { scaleX: progress });
      return;
    }
    gsap.to(line.current, { scaleX: progress, duration: 0.6, ease: 'power3.out', overwrite: true });
  }, [progress]);

  // Fully loaded: let the line land, hold a beat, then fade into section 1.
  useEffect(() => {
    if (!ready || !root.current) return;
    const finish = () => {
      lockScroll(false);
      setGone(true);
    };
    // Demo: no loading screen in the recording; the intro starts at once.
    if (reduced.current || DEMO) {
      openIntroGate();
      finish();
      return;
    }
    const tl = gsap.timeline({ delay: 0.75, onComplete: finish });
    tl.call(openIntroGate, [], 0.15);
    tl.to(root.current, { opacity: 0, duration: 1.1, ease: 'power3.out' }, 0);
    return () => {
      tl.kill();
    };
  }, [ready]);

  if (gone) return null;

  // Demo: plain black until assets are ready, nothing for the camera to see.
  if (DEMO) return <div ref={root} className="loader" aria-hidden="true" />;

  return (
    <div ref={root} className="loader" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <p className="display loader__brand">ORVANE</p>
      <span className="loader__track" aria-hidden="true">
        <span ref={line} className="loader__line" />
      </span>
    </div>
  );
}
