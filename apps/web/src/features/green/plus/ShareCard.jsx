// A picture of a planted sponsorship to share (no amount, no account): drawn on a canvas in the page's own theme
// colours, then shared through the phone's share sheet or saved as a PNG.
import {useState} from 'react';
import {Share2} from 'lucide-react';
import {greenPlus} from '../../../data/site';

const copy = greenPlus.share;
const token = (name) => getComputedStyle(document.body).getPropertyValue(name).trim();

function draw({trees, drive, site, number}) {
  const c = Object.assign(document.createElement('canvas'), {width: 1080, height: 1080});
  const g = c.getContext('2d');
  const font = getComputedStyle(document.body).fontFamily;
  g.fillStyle = token('--paper');
  g.fillRect(0, 0, 1080, 1080);
  g.strokeStyle = token('--ink');
  g.lineWidth = 6;
  g.strokeRect(60, 60, 960, 960);
  g.fillStyle = token('--accent');
  g.fillRect(60, 60, 960, 18);
  g.fillStyle = token('--ink');
  g.textAlign = 'center';
  g.font = `500 44px ${font}`;
  g.fillText('Pirento Green', 540, 220);
  g.font = `600 96px ${font}`;
  g.fillText(copy.title, 540, 420);
  g.font = `500 52px ${font}`;
  // Long drive or site names are cut to fit rather than run off the card.
  const fit = (text, y, size) => {
    g.font = `${size}px ${font}`;
    let t = text;
    while (g.measureText(t).width > 860 && t.length > 4) t = `${t.slice(0, -2)}…`;
    g.fillText(t, 540, y);
  };
  fit(copy.line(trees, drive), 560, 52);
  g.fillStyle = token('--muted');
  if (site) fit(copy.where(site), 650, 40);
  if (number) fit(copy.check(number), 900, 34);
  return c;
}

export function ShareCard(props) {
  const [note, setNote] = useState('');
  const share = async () => {
    setNote('');
    const blob = await new Promise((r) => draw(props).toBlob(r, 'image/png'));
    const file = new File([blob], `pirento-green-${props.number ?? 'trees'}.png`, {type: 'image/png'});
    try {
      if (navigator.canShare?.({files: [file]})) {
        await navigator.share({files: [file], text: copy.text(props.trees)});
        return;
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
    }
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), {href: url, download: file.name}).click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote('Saved');
  };
  return (
    <>
      <button
        onClick={share}
        className="inline-flex items-center gap-2 rounded-full border border-rule px-5 py-2.5 text-sm hover:border-ink"
      >
        <Share2 aria-hidden className="size-4" /> {copy.button}
      </button>
      {note && (
        <span role="status" className="text-sm text-muted">
          {note}
        </span>
      )}
    </>
  );
}
