/**
 * The last speech errors on this phone, kept so diagnostics can say what kind they were (ADR 0036): the count alone
 * told us the voice was failing, never why. The kind, when, whether the page was in the background and which try;
 * never the words.
 */
import { K } from './saved-keys.js';

export const VOICE_KEY = K.voiceErrors;
const KEEP = 20;

export function voiceErrors(storage         )                                                                {
  try {
    const list = JSON.parse(storage.getItem(VOICE_KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function keepVoiceError(storage         , { error, tries, last }                                               , { hidden, mic, now }                                              ) {
  try {
    storage.setItem(VOICE_KEY, JSON.stringify([...voiceErrors(storage), { error, tries, last, at: now, hidden, mic }].slice(-KEEP)));
  } catch {
    /* full or blocked storage: the voice matters more than its log */
  }
}
