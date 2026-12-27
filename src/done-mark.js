/**
 * The small "done", beside words: one part for every page, its shape and colour the brand's (theme.css --done-mark, done-mark.css).
 * On a picture it is the class done-word instead. Only for finished: on target, picked and heard are other things.
 */

/** As HTML, for pages built from strings. @param {number} [size] px; else it goes by the words beside it */
export const doneTickHtml = (size) => `<span class="done-tick" role="img" aria-label="Done"${size ? ` style="width:${size}px;height:${size}px"` : ''}></span>`;

/** As an element. @param {string} [say] '' where the word beside it already says so @returns {HTMLElement} */
export function doneTick(say = 'done') {
  const n = Object.assign(document.createElement('span'), { className: 'done-tick' });
  if (say) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', say); } else n.setAttribute('aria-hidden', 'true');
  return n;
}
