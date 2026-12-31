import React from 'react';
import { RadioButton, RadioField, RadioGroup } from 'react-aria-components';

/** Pick one of a few, each a card. options: [{ value, title, lines: [] }], values are strings. */
export function Choice({ options, ...props }) {
  return (
    <RadioGroup {...props} orientation="horizontal" className="choice">
      {options.map((option) => (
        <RadioField key={option.value} value={option.value} className="choice-field">
          <RadioButton className="choice-card">
            <span className="dot" aria-hidden="true" />
            <span className="title">{option.title}</span>
            {option.lines.map((line) => (
              <React.Fragment key={line}>
                {' '}
                <span className="hint">{line}</span>
              </React.Fragment>
            ))}
          </RadioButton>
        </RadioField>
      ))}
    </RadioGroup>
  );
}
