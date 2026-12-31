import React, { useRef, useState } from 'react';
import { Button } from './parts/Button.jsx';
import { NumberField } from './parts/NumberField.jsx';
import { Select } from './parts/Select.jsx';
import { isLiftLb, LIFT_LB, LIFTS } from './plan.js';

/** The form in the "What you usually lift" box: one lift and its weight. */
export function UsualLift({ usual, onSave, onCancel }) {
  const [lift, setLift] = useState(LIFTS[0].id);
  const [weight, setWeight] = useState(usual[lift] ?? NaN);
  const [error, setError] = useState(null);
  const latest = useRef(weight); // what stands in the box, settled or not
  const typed = useRef(false);
  const input = useRef(null);

  function pickLift(id) {
    // Show what is filled in for this lift; else a weight just typed stays.
    const next = usual[id] ?? (typed.current ? latest.current : NaN);
    if (usual[id] !== undefined) typed.current = false;
    latest.current = next;
    setLift(id);
    setWeight(next);
    setError(null);
  }

  function save(event) {
    event.preventDefault();
    if (isLiftLb(latest.current)) {
      onSave(lift, latest.current);
    } else {
      setError(`Type a weight from ${LIFT_LB.min} to ${LIFT_LB.max} lb.`);
      input.current?.focus();
    }
  }

  return (
    <form className="form" onSubmit={save} noValidate>
      <Select label="Lift" options={LIFTS} value={lift} onChange={(id) => pickLift(String(id))} />
      <NumberField
        label="Weight"
        unit="lb"
        minValue={0}
        maxValue={LIFT_LB.max}
        step={5}
        value={weight}
        error={error}
        inputRef={input}
        onChange={(lb) => {
          typed.current = true;
          latest.current = lb;
          setWeight(lb);
          setError(null);
        }}
        onType={(lb) => {
          typed.current = true;
          latest.current = lb === undefined ? weight : lb;
          setError(null);
        }}
      />
      <div className="actions">
        <Button onPress={onCancel}>Cancel</Button>
        <Button type="submit" look="go">
          Save
        </Button>
      </div>
    </form>
  );
}
