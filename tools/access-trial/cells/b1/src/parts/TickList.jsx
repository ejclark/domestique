import React from 'react';
import { CheckboxButton, CheckboxField, CheckboxGroup } from 'react-aria-components';
import { Icon } from './Icon.jsx';

/** Tick any of a list. options: [{ value, title }]; value is the list of ticked values. */
export function TickList({ options, ...props }) {
  return (
    <CheckboxGroup {...props} className="ticks">
      {options.map((option) => (
        <CheckboxField key={option.value} value={option.value} className="tick-field">
          <CheckboxButton className="tick">
            <span className="tick-box" aria-hidden="true">
              <Icon name="tick" />
            </span>
            <span className="title">{option.title}</span>
          </CheckboxButton>
        </CheckboxField>
      ))}
    </CheckboxGroup>
  );
}
