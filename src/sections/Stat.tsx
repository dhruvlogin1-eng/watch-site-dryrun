/**
 * A big number that counts up as it enters (driven by the story timeline).
 * Screen readers get the final value once; the moving digits are hidden.
 */
export function Stat({ value, label, cue }: { value: number; label: string; cue: string }) {
  const formatted = value.toLocaleString('en-GB');
  return (
    <p className="stat" data-count-cue={cue}>
      <span className="display stat__num" data-count={value} aria-hidden="true">
        {formatted}
      </span>
      <span className="label stat__label" aria-hidden="true">
        {label}
      </span>
      <span className="visually-hidden">
        {formatted} {label.toLowerCase()}
      </span>
    </p>
  );
}
