// Capital → Insurance: the policy that big amounts need. The person uploads it; the team checks it by hand.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {DashSection} from '../../components/ui/DashSection';
import {Field} from '../../components/ui/Field';
import {Tag} from '../../components/ui/Tag';
import {appDashboards} from '../../data/site';
import {api} from '../../lib/api/client';
import {Note, StatusTag, day, money} from './parts';

const copy = appDashboards.capital.insurance;
const toBase64 = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = () => reject(new Error('Could not read the file'));
    r.readAsDataURL(file);
  });

export function Insurance({d, reload}) {
  const [form, setForm] = useState({insurer: '', policyNo: '', cover: '', expiresOn: ''});
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const set = (k) => (e) => setForm((f) => ({...f, [k]: e.target.value}));
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!file || file.size > 4 * 1024 * 1024) return setError(copy.fileSize);
    setBusy(true);
    try {
      await api('/capital/insurance', {
        method: 'POST',
        body: {
          insurer: form.insurer,
          policyNo: form.policyNo,
          coverRupees: Number(form.cover),
          expiresOn: form.expiresOn,
          file: {name: file.name, mimeType: file.type, data: await toBase64(file)},
        },
      });
      setNote(copy.sent);
      setForm({insurer: '', policyNo: '', cover: '', expiresOn: ''});
      setFile(null);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <DashSection n={1} id="why" label={copy.why.label} title={copy.why.title}>
        <p className="body max-w-2xl">{copy.why.body(money(d.settings.insuranceAbove))}</p>
        <p className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted">
          {copy.why.buy} <Tag>Expected</Tag>
        </p>
      </DashSection>
      <DashSection n={2} id="mine" label={copy.mine.label} title={copy.mine.title}>
        {d.insurance.length === 0 && <p className="body text-muted">{copy.mine.empty}</p>}
        <ul className="border-t border-rule">
          {d.insurance.map((p) => (
            <li key={p._id} className="flex flex-wrap items-center justify-between gap-3 border-b border-rule py-4">
              <span>
                <span className="block font-medium">
                  {p.insurer} · {p.policyNo}
                </span>
                <span className="text-sm text-muted">
                  {copy.mine.cover(money(p.cover), day(p.expiresOn))}
                  {p.reason && ` · ${p.reason}`}
                </span>
              </span>
              <StatusTag status={p.status} />
            </li>
          ))}
        </ul>
      </DashSection>
      <DashSection n={3} id="add" label={copy.add.label} title={copy.add.title}>
        <form onSubmit={submit} className="grid max-w-2xl gap-4 sm:grid-cols-2">
          <Field label={copy.add.insurer} required value={form.insurer} onChange={set('insurer')} />
          <Field label={copy.add.policyNo} required value={form.policyNo} onChange={set('policyNo')} />
          <Field label={copy.add.cover} type="number" min="1000" required value={form.cover} onChange={set('cover')} />
          <Field label={copy.add.expires} type="date" required value={form.expiresOn} onChange={set('expiresOn')} />
          <label className="block sm:col-span-2">
            <span className="text-sm font-medium">{copy.add.file}</span>
            <input
              type="file"
              required
              accept="application/pdf,image/jpeg,image/png"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="mt-2 block w-full text-sm"
            />
          </label>
          <div className="space-y-3 sm:col-span-2">
            <Note error={error} note={note} />
            <Button type="submit" variant="accent" disabled={busy}>
              {busy ? copy.add.sending : copy.add.send}
            </Button>
          </div>
        </form>
      </DashSection>
    </>
  );
}
