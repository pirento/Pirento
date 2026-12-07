// Account → Family: invite people by mobile, accept or leave, see joined members' Bharat ID status and send them money.
import {useState} from 'react';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {Label} from '../../components/ui/Heading';
import {familyCopy as copy} from '../../data/site';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';

function SendMoney({link, rules, onDone}) {
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const send = async (e) => {
    e.preventDefault();
    const rupees = Math.floor(Number(amount));
    if (!rupees || !confirm(copy.confirm(rupees, link.name))) return;
    try {
      await api(`/auth/me/family/${link._id}/send`, {method: 'POST', body: {amount: rupees, key: crypto.randomUUID()}});
      setAmount('');
      setNote(copy.sent(rupees, link.name));
      onDone();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  return (
    <form onSubmit={send} className="mt-3 flex flex-wrap items-end gap-3">
      <Field
        label={copy.amount}
        type="number"
        min="1"
        max={rules.maxSendRupees}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <Button type="submit" variant="outline" icon={null}>
        {copy.send}
      </Button>
      {note && (
        <p role="status" className="w-full text-sm">
          {note}
        </p>
      )}
    </form>
  );
}

export function FamilyCard({n}) {
  const fam = useApi('/auth/me/family');
  const [f, setF] = useState({phone: '', relation: ''});
  const [note, setNote] = useState('');
  const act = async (fn) => {
    setNote('');
    try {
      await fn();
      fam.reload();
    } catch (err) {
      setNote(`⚠ ${err.message}`);
    }
  };
  const invite = (e) => {
    e.preventDefault();
    act(async () => {
      await api('/auth/me/family', {method: 'POST', body: f});
      setF({phone: '', relation: ''});
      setNote(copy.invited);
    });
  };
  const links = fam.data?.links ?? [];
  const rules = fam.data?.rules;
  return (
    <section id="family" className="rounded-[22px] border border-rule p-8" data-reveal>
      <Label n={n}>{copy.title}</Label>
      {rules && <p className="mt-4 max-w-2xl text-sm text-muted">{copy.intro(rules)}</p>}
      <form onSubmit={invite} className="mt-6 grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <Field
          label={copy.phone}
          inputMode="tel"
          required
          value={f.phone}
          onChange={(e) => setF({...f, phone: e.target.value})}
        />
        <Field label={copy.relation} value={f.relation} onChange={(e) => setF({...f, relation: e.target.value})} />
        <Button type="submit" variant="accent" icon={null}>
          {copy.invite}
        </Button>
      </form>
      {note && (
        <p role="status" className="mt-4 text-sm">
          {note}
        </p>
      )}
      {fam.data && links.length === 0 && <p className="mt-6 text-sm text-muted">{copy.none}</p>}
      <ul className="mt-6 divide-y divide-rule border-y border-rule empty:hidden">
        {links.map((l) => (
          <li key={l._id} className="py-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>
                {l.role === 'member' && l.status === 'invited' ? copy.asked(l.name) : l.name}
                {l.relation && <span className="text-muted"> · {l.relation}</span>}
                {l.phone && <span className="text-muted"> · {l.phone}</span>}
              </span>
              <span className="flex flex-wrap items-center gap-3">
                {l.role === 'owner' && l.status === 'invited' && <span className="text-muted">{copy.waiting}</span>}
                {l.role === 'owner' && l.status === 'joined' && (
                  <span className="text-muted">{copy.bharatId[String(l.bharatId)]}</span>
                )}
                {l.role === 'member' && l.status === 'joined' && (
                  <span className="text-muted">{copy.inFamilyOf(l.name)}</span>
                )}
                {l.role === 'member' && l.status === 'invited' && (
                  <button
                    className="underline underline-offset-4"
                    onClick={() => act(() => api(`/auth/me/family/${l._id}/accept`, {method: 'POST'}))}
                  >
                    {copy.accept}
                  </button>
                )}
                <button
                  className="underline underline-offset-4"
                  onClick={() => act(() => api(`/auth/me/family/${l._id}`, {method: 'DELETE'}))}
                >
                  {l.role === 'owner' ? copy.remove : l.status === 'invited' ? copy.decline : copy.leave}
                </button>
              </span>
            </div>
            {l.role === 'owner' && l.status === 'joined' && <SendMoney link={l} rules={rules} onDone={fam.reload} />}
          </li>
        ))}
      </ul>
    </section>
  );
}
