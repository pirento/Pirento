// The site's language, chosen in the footer and kept in this browser: English, or Hindi for the frame (data/hindi.js).
// Switching reloads the page, so every part reads the same choice without a context.
import {HINDI} from '../data/hindi';

const read = () => {
  try {
    return localStorage.getItem('lang') === 'hi' ? 'hi' : 'en';
  } catch {
    return 'en';
  }
};

export const lang = typeof window === 'undefined' ? 'en' : read();
if (typeof document !== 'undefined') document.documentElement.lang = lang;

/** The words in the chosen language: Hindi where data/hindi.js has them, else as written. */
export const t = (text) => (lang === 'hi' && HINDI[text]) || text;

export function setLang(next) {
  try {
    localStorage.setItem('lang', next);
  } catch {
    /* storage blocked: the choice cannot be kept */
  }
  location.reload();
}
