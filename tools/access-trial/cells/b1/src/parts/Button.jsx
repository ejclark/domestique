import React from 'react';
import { Button as AriaButton } from 'react-aria-components';
import { Icon } from './Icon.jsx';

/** look: "plain", "go" (the one to press first), "danger" (outlined), "bad" (does the damage). */
export function Button({ look = 'plain', ...props }) {
  return <AriaButton {...props} className={`button button-${look}`} />;
}

/** A whole row to press, with a second line that says where things stand. */
export function RowButton({ title, line, ...props }) {
  return (
    <AriaButton {...props} className="row-button">
      <span className="two-lines">
        <span className="title">{title}</span>{' '}
        <span className="hint">{line}</span>
      </span>
      <Icon name="right" />
    </AriaButton>
  );
}
