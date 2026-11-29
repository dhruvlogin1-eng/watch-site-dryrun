import { OPTIONS, formatPrice, priceOf, type Config } from '../config/configurator';

/*
 * Reservation helpers. Nothing is sent anywhere: the only storage is this
 * browser's localStorage.
 */

export type Details = { name: string; email: string; country: string; wrist: string };
export type Reservation = Details & { code: string; config: Config; price: number; createdAt: string };

export const COUNTRIES = [
  'Australia', 'Austria', 'Belgium', 'Canada', 'Denmark', 'France', 'Germany', 'Hong Kong',
  'Ireland', 'Italy', 'Japan', 'Netherlands', 'Norway', 'Portugal', 'Singapore', 'Spain',
  'Sweden', 'Switzerland', 'United Arab Emirates', 'United Kingdom', 'United States', 'Other',
];

/** Wrist circumference in centimetres, plus a way out. */
export const WRIST_SIZES = [
  ...Array.from({ length: 15 }, (_, i) => `${(14 + i * 0.5).toFixed(1)} cm`),
  'Not sure yet',
];

export function validate(d: Details): Partial<Record<keyof Details, string>> {
  const errors: Partial<Record<keyof Details, string>> = {};
  if (d.name.trim().length < 2) errors.name = 'Please add your name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email.trim())) errors.email = 'That email does not look quite right.';
  if (!d.country) errors.country = 'Please choose a country.';
  if (!d.wrist) errors.wrist = 'Please choose a wrist size, or “Not sure yet”.';
  return errors;
}

const labelOf = <G extends keyof typeof OPTIONS>(g: G, id: string) =>
  OPTIONS[g].find((o) => o.id === id)?.label ?? id;

/** “Meridian, steel, black dial, brown leather” */
export function describe(c: Config) {
  const caseLabel = c.case === 'gold' ? 'yellow gold' : 'steel';
  return `Meridian, ${caseLabel}, ${labelOf('dial', c.dial).toLowerCase()} dial, ${labelOf('strap', c.strap).toLowerCase()}`;
}

export const summaryLine = (c: Config) => `${describe(c)} · ${formatPrice(priceOf(c))}`;

/** ORV- plus four characters from an unambiguous alphabet. */
export function reservationCode() {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);
  return `ORV-${Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')}`;
}

const KEY = 'orvane.reservation';

export function loadReservation(): Reservation | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Reservation) : null;
  } catch {
    return null;
  }
}

export function saveReservation(r: Reservation) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    // Private mode or storage blocked: the confirmation still shows.
  }
}

export function clearReservation() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}
