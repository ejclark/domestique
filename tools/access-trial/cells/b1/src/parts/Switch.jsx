import React from 'react';
import { SwitchButton, SwitchField } from 'react-aria-components';

/** On or off, with a line that says what it does. The whole row can be pressed. */
export function Switch({ title, hint, ...props }) {
  return (
    <SwitchField {...props} className="switch-field">
      <SwitchButton className="switch">
        <span className="two-lines">
          <span className="title">{title}</span>{' '}
          <span className="hint">{hint}</span>
        </span>
        <span className="track" aria-hidden="true">
          <span className="knob" />
        </span>
      </SwitchButton>
    </SwitchField>
  );
}
