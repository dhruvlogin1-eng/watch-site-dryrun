import { useId, useSyncExternalStore } from 'react';

import { scrollToSection } from '../scroll/scrollTo';
import { configStore, formatPrice, OPTIONS, priceOf, type Config, type Group } from '../config/configurator';

const LEGENDS: Record<Group, string> = { dial: 'Dial', strap: 'Strap', case: 'Case' };

/**
 * Section 6. Labelled radio groups (native, so arrow keys move within a group
 * and Tab moves between groups). The 3D watch follows every choice; the price
 * is announced politely; the configuration lives in the URL.
 */
export function Configurator() {
  const config = useSyncExternalStore(configStore.subscribe, configStore.get, configStore.get);
  const id = useId();
  const price = priceOf(config);

  return (
    <div className="configurator" data-cue="s6">
      <p className="label">
        <span className="num">05</span> Configure
      </p>
      <h2 id={`${id}-title`} className="display headline" tabIndex={-1} data-focus-target>
        Make it yours.
      </h2>

      <form className="options" aria-labelledby={`${id}-title`} onSubmit={(e) => e.preventDefault()}>
        {(Object.keys(OPTIONS) as Group[]).map((group) => (
          <fieldset key={group} className="option-group">
            <legend className="label option-group__legend">{LEGENDS[group]}</legend>
            <div className="option-group__choices">
              {OPTIONS[group].map((option) => {
                const inputId = `${id}-${group}-${option.id}`;
                return (
                  <div key={option.id} className="choice">
                    <input
                      id={inputId}
                      className="choice__input"
                      type="radio"
                      name={`${id}-${group}`}
                      value={option.id}
                      checked={config[group] === option.id}
                      onChange={() => configStore.set(group, option.id as Config[typeof group])}
                    />
                    <label htmlFor={inputId} className="choice__label">
                      {/* Full name everywhere for assistive tech; a short one on phones. */}
                      <span className="choice__long">{option.label}</span>
                      <span className="choice__short" aria-hidden="true">
                        {option.short}
                      </span>
                    </label>
                  </div>
                );
              })}
            </div>
          </fieldset>
        ))}
      </form>

      <div className="price-row">
        <div className="price">
          <p className="label price__label" id={`${id}-price`}>
            Price
          </p>
          <p className="display price__value" aria-live="polite" aria-atomic="true" aria-describedby={`${id}-price`}>
            <span className="visually-hidden">Price </span>
            {formatPrice(price)}
          </p>
        </div>
        <a
          className="label reserve-link"
          href="#s7-reserve"
          onClick={(e) => {
            e.preventDefault();
            scrollToSection('s7-reserve');
          }}
        >
          Reserve
        </a>
      </div>
    </div>
  );
}
