// A plain name for the browser a sign-in or a vault unlock came from, for the "new browser" notices. The server
// remembers browsers only as a short hash (deviceHash in @pirento/shared/server), never the user agent or the IP.

const BROWSERS = [
  ['Edge', /Edg\//],
  ['Opera', /OPR\//],
  ['Samsung Internet', /SamsungBrowser/],
  ['Chrome', /Chrome\//],
  ['Firefox', /Firefox\//],
  ['Safari', /Safari\//],
];
const SYSTEMS = [
  ['iPhone', /iPhone/],
  ['iPad', /iPad/],
  ['Android', /Android/],
  ['Windows', /Windows/],
  ['Mac', /Mac OS X|Macintosh/],
  ['Linux', /Linux/],
];

/** "Chrome on Windows", "Safari on iPhone", or "An app or browser" when the user agent says nothing we know. */
export function deviceName(ua = '') {
  const browser = BROWSERS.find(([, re]) => re.test(ua))?.[0];
  const system = SYSTEMS.find(([, re]) => re.test(ua))?.[0];
  if (browser && system) return `${browser} on ${system}`;
  return browser ?? system ?? 'An app or browser';
}
