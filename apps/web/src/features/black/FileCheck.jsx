// On /verify for a Pirento Black code: choose the PDF you were given and its SHA-256 is compared with the one kept
// when the paper was issued. Hashed in the browser; the file never leaves it.
import {useState} from 'react';
import {blackStudio} from '../../data/site';

const copy = blackStudio.fileCheck;
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export function FileCheck({sha256}) {
  const [same, setSame] = useState(null);
  const check = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSame(hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())) === sha256);
  };
  return (
    <div className="max-w-2xl space-y-3 rounded-[22px] border border-rule p-6">
      <p className="font-medium">{copy.title}</p>
      <p className="text-sm text-muted">{copy.intro}</p>
      <input type="file" accept="application/pdf" onChange={check} className="block w-full text-sm" />
      {same !== null && (
        <p role="status" className="text-sm font-medium">
          {same ? `✓ ${copy.same}` : `✕ ${copy.different}`}
        </p>
      )}
    </div>
  );
}
