import React from 'react';
import { Button, FieldError, Group, Input, Label, NumberField as AriaNumberField, Text } from 'react-aria-components';
import { Icon } from './Icon.jsx';

const FORMAT = { maximumFractionDigits: 2, useGrouping: false };

// What is typed so far: a number, NaN when empty, undefined when it isn't a number yet (".").
function read(text) {
  if (text.trim() === '') return NaN;
  const number = Number(text.trim().replace(',', '.'));
  return Number.isNaN(number) ? undefined : Math.round(number * 100) / 100;
}

/**
 * A number with its unit and a button either side.
 * It never bends what was typed into range: the page checks it and gives `error`, the reason.
 * `onChange` tells the number once it is settled (left, Enter, a button), `onType` at each key.
 */
export function NumberField({ label, unit, hint, error, onType, inputRef, ...props }) {
  return (
    <AriaNumberField
      {...props}
      className="field"
      commitBehavior="validate"
      validationBehavior="aria"
      isInvalid={Boolean(error)}
      formatOptions={FORMAT}
      isWheelDisabled
    >
      <Label className="label">
        {label} <span className="label-unit">in {unit}</span>
      </Label>
      <Group className="number">
        <Button slot="decrement" className="step">
          <Icon name="minus" />
        </Button>
        <Input ref={inputRef} className="number-input" onInput={(event) => onType?.(read(event.currentTarget.value))} />
        <Button slot="increment" className="step">
          <Icon name="plus" />
        </Button>
      </Group>
      {hint && (
        <Text slot="description" className="hint">
          {hint}
        </Text>
      )}
      <div aria-live="polite">
        <FieldError className="error">{error}</FieldError>
      </div>
    </AriaNumberField>
  );
}
