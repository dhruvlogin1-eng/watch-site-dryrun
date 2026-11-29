# ORVANE Meridian — Project Rules

ORVANE is a **fictional** luxury mechanical watch brand (demo only). The site presents one watch: the **ORVANE Meridian**.

## Goal

A scroll-driven 3D product website that looks like a top agency built it.

Every visual is built in code: no stock photos, no AI-generated images or videos, no external media.

## Stack

Vite, React, TypeScript, three, @react-three/fiber, @react-three/drei, gsap (with ScrollTrigger), lenis.

- Pin exact versions in `package.json` (no `^` or `~`).

## Non-negotiables

- **One fixed 3D canvas.** Normal DOM sections scroll over it.
- **Lenis drives the GSAP ticker**, exactly:
  ```ts
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  ```
- **Never** use CSS `scroll-behavior: smooth`.
- **All assets self-hosted in `/public`.**
  - Never use drei `Environment` presets (they load from a CDN).
  - Use Poly Haven's CC0 `studio_small_03` HDRI, saved in `/public/hdri`.
  - Fonts self-hosted via `@fontsource`.
- **No real brands:** no real brand names, logos, crowns, the omega symbol, "Swiss Made", or copies of real watch designs.
- Footer and checkout must both say: **"Fictional brand - demo only, no real products or payments"**.

## Taste

### Colour
- Background `#0B0B0C`
- Text `#F2EEE6`
- One accent: warm gold `#C8A96A`

### Forbidden
No gradients (except light falloff), no glow, no neon, no glassmorphism, no purple or blue, no emoji, no drop-shadow cards.

### Type
- **Display:** Cormorant Garamond — light weights, very large, tight tracking.
- **UI:** Inter — small, uppercase labels, wide letter-spacing.

### Layout
- Asymmetric, generous empty space.
- One idea per screen.
- Max 12 words per headline.

### Motion
- Slow and heavy, like a film camera on a track.
- Eases: `power3.out` or `expo.out`.
- Text enters only after the camera settles.
- Camera moves at most 30 degrees per section.
- Nothing bounces.
- **The watch is always the hero; text never covers it.**

## 3D quality bar

- Metals: `MeshPhysicalMaterial` — `metalness: 1`, `roughness` 0.15–0.3, with clearcoat.
- Every edge bevelled.
- Sapphire crystal: `MeshTransmissionMaterial` on desktop, a cheap fallback material on mobile.
- Contact shadow under the watch.

### Budgets
- Under 100 draw calls on phones; desktop may use up to 150 with post-processing (approved by the owner for the depth pass).
- `InstancedMesh` for repeated parts.
- DPR capped at 1.5 on mobile.
- No post-processing on mobile. Desktop post-processing stays subtle: depth of field, bloom on specular glints only (never glow), vignette.
- Phones: no floor reflector, fewer particles.

## Sections (in order)

1. **Darkness** — a light sweeps across, the watch appears, brand name fades in.
2. **Side** — the watch turns to show its side; one line about the case.
3. **Exploded view** — parts lift apart in mid-air: crystal, bezel, hands, dial, movement, case back.
4. **Movement close-up** — gears turning, balance wheel ticking; parts reassemble at the end.
5. **Materials** — steel and gold.
6. **Configurator** — the 3D watch updates live and the price changes.
   - Dial colour: black, ivory, deep blue, forest green
   - Strap: brown leather, black leather, steel bracelet
   - Case: steel, yellow gold
7. **Reserve** — form with a demo checkout that clearly says no payment is taken.
8. **Footer**

## Verification

After every visual change, if a headless browser can run here:

1. Screenshot at **1440x900** and **390x844**.
2. Describe what you see.
3. List 3 things a senior luxury art director would criticise.
4. Fix the top one.

If the canvas is blank, check in this order first: camera position, near/far planes, lights, scale.

Every change gets committed and pushed so a Vercel preview builds.

## Accessibility

- `prefers-reduced-motion` turns off Lenis and scrubbed camera moves.
- Configurator uses labelled radio buttons.
- Price lives in an `aria-live` region.
- Form is fully keyboard-accessible.
