// Every asset is self-hosted in /public. Never use drei Environment presets.
// Poly Haven "studio_small_03" (CC0), 1k Radiance HDR.
export const HDRI_STUDIO = '/hdri/studio_small_03_1k.hdr';

/** Exact size of that file, for loading progress when the server does not
 * send a usable Content-Length (chunked or compressed responses). */
export const HDRI_STUDIO_BYTES = 1680234;
