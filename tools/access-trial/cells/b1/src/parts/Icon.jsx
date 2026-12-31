import React from 'react';

const PATHS = {
  down: 'M6 9l6 6 6-6',
  right: 'M9 6l6 6-6 6',
  tick: 'M5 12.5l4.5 4.5L19 7.5',
  minus: 'M6 12h12',
  plus: 'M6 12h12M12 6v12',
  close: 'M7 7l10 10M17 7L7 17',
};

/** A line icon. Always decoration: the words beside it, or the button's label, say what it is. */
export function Icon({ name }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
