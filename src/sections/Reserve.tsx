import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';

import { configStore, formatPrice, priceOf } from '../config/configurator';
import { scrollToSection } from '../scroll/scrollTo';
import {
  clearReservation,
  COUNTRIES,
  describe,
  loadReservation,
  reservationCode,
  saveReservation,
  summaryLine,
  validate,
  WRIST_SIZES,
  type Details,
  type Reservation,
} from './reservation';

type Step = 'details' | 'checkout' | 'confirmed';
const EMPTY: Details = { name: '', email: '', country: '', wrist: '' };
const NOTICE = 'Fictional brand - demo only, no real products or payments';

/**
 * Section 7. Details, then a demo checkout (no payment code of any kind),
 * then a confirmation with a reservation code. Stored only in localStorage.
 */
export function Reserve() {
  const config = useSyncExternalStore(configStore.subscribe, configStore.get, configStore.get);
  const id = useId();
  const [stored] = useState(() => loadReservation());
  const [step, setStep] = useState<Step>(stored ? 'confirmed' : 'details');
  const [details, setDetails] = useState<Details>(stored ?? EMPTY);
  const [touched, setTouched] = useState<Partial<Record<keyof Details, boolean>>>({});
  const [reservation, setReservation] = useState<Reservation | null>(stored);
  const heading = useRef<HTMLHeadingElement>(null);
  const fields = useRef<Partial<Record<keyof Details, HTMLInputElement | HTMLSelectElement | null>>>({});
  const moved = useRef(false);

  const errors = validate(details);
  const show = (k: keyof Details) => (touched[k] ? errors[k] : undefined);

  // Each step change moves focus to the new step's heading.
  useEffect(() => {
    if (moved.current) heading.current?.focus();
    moved.current = true;
  }, [step]);

  const field = (k: keyof Details) => ({
    id: `${id}-${k}`,
    name: k,
    value: details[k],
    'aria-invalid': show(k) ? true : undefined,
    'aria-describedby': show(k) ? `${id}-${k}-msg` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setDetails((d) => ({ ...d, [k]: e.target.value })),
    onBlur: () => setTouched((t) => ({ ...t, [k]: true })),
    ref: (el: HTMLInputElement | HTMLSelectElement | null) => {
      fields.current[k] = el;
    },
  });

  const message = (k: keyof Details) =>
    show(k) ? (
      <p id={`${id}-${k}-msg`} className="field__msg">
        {show(k)}
      </p>
    ) : null;

  const submitDetails = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, country: true, wrist: true });
    const first = (Object.keys(EMPTY) as (keyof Details)[]).find((k) => errors[k]);
    if (first) {
      fields.current[first]?.focus();
      return;
    }
    setStep('checkout');
  };

  const confirm = () => {
    const r: Reservation = {
      ...details,
      name: details.name.trim(),
      email: details.email.trim(),
      code: reservationCode(),
      config,
      price: priceOf(config),
      createdAt: new Date().toISOString(),
    };
    saveReservation(r);
    setReservation(r);
    setStep('confirmed');
  };

  const startAgain = () => {
    clearReservation();
    setReservation(null);
    setDetails(EMPTY);
    setTouched({});
    setStep('details');
  };

  return (
    <div className="reserve">
      <p className="label reserve__eyebrow">
        <span className="num">10</span> Reserve
      </p>

      {step === 'details' && (
        <>
          <h2 ref={heading} tabIndex={-1} data-focus-target className="display headline">
            Reserve your Meridian.
          </h2>
          <p className="reserve__summary">
            <span className="visually-hidden">Your configuration: </span>
            {summaryLine(config)}
            <button type="button" className="text-link" onClick={() => scrollToSection('s6-configurator', 150)}>
              Change
            </button>
          </p>

          <form className="reserve__form" noValidate onSubmit={submitDetails} aria-label="Reservation details">
            <div className="field">
              <label className="label field__label" htmlFor={`${id}-name`}>Name</label>
              <input className="field__input" type="text" autoComplete="name" {...field('name')} />
              {message('name')}
            </div>
            <div className="field">
              <label className="label field__label" htmlFor={`${id}-email`}>Email</label>
              <input className="field__input" type="email" autoComplete="email" inputMode="email" {...field('email')} />
              {message('email')}
            </div>
            <div className="field-row">
              <div className="field">
                <label className="label field__label" htmlFor={`${id}-country`}>Country</label>
                <select className="field__input field__select" autoComplete="country-name" {...field('country')}>
                  <option value="">Choose</option>
                  {COUNTRIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                {message('country')}
              </div>
              <div className="field">
                <label className="label field__label" htmlFor={`${id}-wrist`}>Wrist size</label>
                <select className="field__input field__select" {...field('wrist')}>
                  <option value="">Choose</option>
                  {WRIST_SIZES.map((w) => (
                    <option key={w} value={w}>{w}</option>
                  ))}
                </select>
                {message('wrist')}
              </div>
            </div>
            <button type="submit" className="action">
              Continue
            </button>
          </form>
        </>
      )}

      {step === 'checkout' && (
        <>
          <h2 ref={heading} tabIndex={-1} data-focus-target className="display headline">
            One last look.
          </h2>
          <p className="demo-notice">Demo - no payment is taken</p>
          <dl className="review">
            <div><dt className="label">Watch</dt><dd>{describe(config)}</dd></div>
            <div><dt className="label">Name</dt><dd>{details.name.trim()}</dd></div>
            <div><dt className="label">Email</dt><dd>{details.email.trim()}</dd></div>
            <div><dt className="label">Country</dt><dd>{details.country}</dd></div>
            <div><dt className="label">Wrist</dt><dd>{details.wrist}</dd></div>
            <div><dt className="label">Price</dt><dd className="review__price">{formatPrice(priceOf(config))}</dd></div>
          </dl>
          <p className="reserve__fine">{NOTICE}. Nothing is charged and nothing leaves this browser.</p>
          <div className="actions">
            <button type="button" className="action" onClick={confirm}>
              Confirm reservation
            </button>
            <button type="button" className="text-link" onClick={() => setStep('details')}>
              Back to details
            </button>
          </div>
        </>
      )}

      {step === 'confirmed' && reservation && (
        <>
          <h2 ref={heading} tabIndex={-1} data-focus-target className="display headline">
            Reserved.
          </h2>
          <p className="label confirm__label">Reservation code</p>
          <p className="display confirm__code">{reservation.code}</p>
          <p className="reserve__summary">
            {reservation.name}, your {describe(reservation.config)} is held under this code.
          </p>
          <p className="reserve__fine">
            Saved on this device only. {NOTICE}.
          </p>
          <button type="button" className="text-link" onClick={startAgain}>
            Start a new reservation
          </button>
        </>
      )}
    </div>
  );
}
