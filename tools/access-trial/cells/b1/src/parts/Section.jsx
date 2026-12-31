import React, { useId } from 'react';

/**
 * A panel with a heading. Its child is a function that gets the heading's id,
 * to name the control inside: `{(id) => <Choice aria-labelledby={id} />}`.
 * `inline` puts a small control on the heading's own line.
 */
export function Section({ title, inline = false, children }) {
  const id = useId();
  return (
    <section className={inline ? 'panel section section-inline' : 'panel section'}>
      <h2 id={id}>{title}</h2>
      {children(id)}
    </section>
  );
}
