/**
 * One mark of the family (marks.css), to stand beside words that say the same: 'done', 'next', 'back', 'up', 'down', 'more', 'same', 'avoid', 'warn'. A shape in the color
 * of its job; garage.css says how it is drawn. The words carry the meaning for a screen reader.
 */
export function mark(name) {
  const i = document.createElement('i'); i.className = 'st-mk'; i.dataset.mark = name; i.setAttribute('aria-hidden', 'true');
  return i;
}
