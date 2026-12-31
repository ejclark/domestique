import React from 'react';
import { Button, Disclosure, DisclosurePanel, Heading } from 'react-aria-components';
import { Icon } from './Icon.jsx';

/** A panel that opens and closes. `line` says what is inside while it is closed. */
export function Fold({ title, line, children, ...props }) {
  return (
    <Disclosure {...props} className="panel fold">
      <Heading level={2} className="fold-heading">
        <Button slot="trigger" className="fold-button">
          <span className="two-lines">
            <span className="title">{title}</span>{' '}
            <span className="hint">{line}</span>
          </span>
          <Icon name="down" />
        </Button>
      </Heading>
      <DisclosurePanel className="fold-panel">
        <div className="fold-inside">{children}</div>
      </DisclosurePanel>
    </Disclosure>
  );
}
