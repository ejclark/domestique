/** The phone's side of the Chromecast test (cast.html, ADR 0132): one button that opens cast-tv.html on the TV. Google's own window picks the TV. */
import { RECEIVER_ID } from './cast-settings.js';

const SDK = 'https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';

/**
 * What the page says and what its button does.
 * @param {{id: string, api: boolean|null, state: string}} now api: may this browser cast, null while Google's file is on its way; state: Google's word for how things stand
 * @returns {{head: string, text: string, button: string, does: 'open'|'stop'|null}}
 */
export function says({ id, api, state }) {
  if (!id) return { head: 'Not set up yet', text: 'This page needs the Application ID that Google gives once the TV page is registered.', button: '', does: null };
  if (api === null) return { head: 'One moment', text: 'Google’s Cast button is loading.', button: '', does: null };
  if (!api) return { head: 'This browser can’t cast', text: 'Open this page in Chrome on the phone.', button: '', does: null };
  if (state === 'NO_DEVICES_AVAILABLE') return { head: 'No TV found', text: 'Phone and Chromecast need to be on the same Wi-Fi. A newly registered Chromecast has to be unplugged and plugged in again once Google’s page says it is ready.', button: 'Look again', does: 'open' };
  if (state === 'CONNECTING') return { head: 'Opening it on the TV', text: 'This can take a few seconds.', button: '', does: null };
  if (state === 'CONNECTED') return { head: 'It’s on the TV', text: 'It runs by itself: 3D first, then the clip, then both numbers side by side. Take a photo of the last screen.', button: 'Stop casting', does: 'stop' };
  return { head: 'Can your Chromecast draw the lifter?', text: 'The TV shows him in 3D, then as a recording, and times both. It takes about a minute.', button: 'Show it on the TV', does: 'open' };
}

function page() {
  const $ = (id) => document.getElementById(id), now = { id: RECEIVER_ID, api: RECEIVER_ID ? null : false, state: '' }; let does = null, trouble = '';
  const draw = () => { const s = says(now); $('head').textContent = s.head; $('text').textContent = trouble || s.text; $('go').hidden = !s.button; $('go').textContent = s.button; does = s.does; };
  const cast = () => window.cast.framework.CastContext.getInstance();
  $('go').onclick = () => { trouble = ''; if (does === 'stop') cast().endCurrentSession(true); else cast().requestSession().catch((e) => { if (e !== 'cancel') trouble = `The TV didn’t open it (${e?.code ?? e}). Try once more.`; draw(); }); };
  draw(); document.documentElement.dataset.ready = 'cast';
  if (!now.id) return;
  window.__onGCastApiAvailable = (ok) => {
    now.api = ok;
    if (ok) {
      const { CastContext, CastContextEventType } = window.cast.framework, c = CastContext.getInstance();
      c.setOptions({ receiverApplicationId: now.id, autoJoinPolicy: window.chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED });
      c.addEventListener(CastContextEventType.CAST_STATE_CHANGED, (e) => { now.state = e.castState; trouble = ''; draw(); }); now.state = c.getCastState();
    }
    draw();
  };
  const s = document.createElement('script'); s.src = SDK; s.onerror = () => { now.api = false; draw(); }; document.head.append(s);
}
if (typeof document !== 'undefined' && document.getElementById('go')) page();
