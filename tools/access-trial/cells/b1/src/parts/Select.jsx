import React from 'react';
import { Button, Label, ListBox, ListBoxItem, Popover, Select as AriaSelect, SelectValue } from 'react-aria-components';
import { Icon } from './Icon.jsx';

/** Pick one from a list that opens. options: [{ id, name }]. Give a `label`, or `aria-labelledby`. */
export function Select({ label, options, ...props }) {
  return (
    <AriaSelect {...props} className="field">
      {label && <Label className="label">{label}</Label>}
      <Button className="select-button">
        <SelectValue className="select-value" />
        <Icon name="down" />
      </Button>
      <Popover className="popover">
        <ListBox className="list" items={options}>
          {(option) => (
            <ListBoxItem id={option.id} textValue={option.name} className="list-item">
              <span>{option.name}</span>
              <Icon name="tick" />
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
