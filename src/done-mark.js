/**
 * "Done": one part for every page, its shapes and colour the brand's (theme.css --done-mark and --done-word, done-mark.css). The small
 * check stands beside words; on a picture it is the class done-pic. Only for finished: on target, picked and heard are other things.
 */

/** As HTML, for pages built from strings. @param {number} [size] px; else it goes by the words beside it */
export const doneTickHtml = (size) => `<span class="done-tick" role="img" aria-label="Done"${size ? ` style="width:${size}px;height:${size}px"` : ''}></span>`;

/** As an element. @param {string} [say] '' where the word beside it already says so @returns {HTMLElement} */
export function doneTick(say = 'done') {
  const n = Object.assign(document.createElement('span'), { className: 'done-tick' });
  if (say) { n.setAttribute('role', 'img'); n.setAttribute('aria-label', say); } else n.setAttribute('aria-hidden', 'true');
  return n;
}

/** The word itself, painted: big and once, for a whole workout. Real text, so it is read out where it stands. @returns {HTMLElement} */
export const doneWord = () => Object.assign(document.createElement('span'), { className: 'done-word', textContent: 'done' });
