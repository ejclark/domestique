import React, { useRef, useState } from 'react';
import { NumberField } from './parts/NumberField.jsx';
import { EZ, whyNotEz } from './plan.js';

/** The EZ bar's weight. A good number is kept as it is typed; a bad one leaves the last good one. */
export function EzWeight({ value, onKeep }) {
  const [shown, setShown] = useState(value);
  const [error, setError] = useState(null);
  const good = useRef(value); // the last settled good number, to fall back on
  const latest = useRef(value); // what stands in the box, settled or not

  const reason = (lb) => `${whyNotEz(lb)} The bar is still ${good.current} lb.`;

  function settle(lb) {
    latest.current = lb;
    if (whyNotEz(lb)) {
      setError(reason(lb));
    } else {
      good.current = lb;
      setError(null);
    }
    onKeep(good.current);
  }

  function type(lb) {
    latest.current = lb === undefined ? shown : lb;
    if (lb === undefined) return;
    // "6" on the way to "65" is kept for a moment, then put back.
    onKeep(whyNotEz(lb) ? good.current : lb);
    // Too low may be half typed, so that waits; too high can't get better.
    setError(lb > EZ.max ? reason(lb) : null);
  }

  return (
    <NumberField
      label="EZ bar weight"
      unit="lb"
      hint={`${EZ.min} to ${EZ.max} lb, in steps of ${EZ.step}`}
      minValue={EZ.min}
      maxValue={EZ.max}
      step={EZ.step}
      value={shown}
      error={error}
      onChange={(lb) => {
        setShown(lb);
        settle(lb);
      }}
      onType={type}
      onBlur={() => settle(latest.current)}
    />
  );
}
