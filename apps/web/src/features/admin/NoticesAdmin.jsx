// Admin → Notifications: everything Pirento sends, in one section. Superadmins set which channels each event goes on
// (with a preview of how it reads on the dashboard, in email, SMS and WhatsApp, and a test to themselves), read the
// delivery log and send announcements; the support team works the WhatsApp chats here too.
import {useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Send} from 'lucide-react';
import {
  CHANNEL_NAMES,
  GST_STATES,
  NOTICE_CHANNELS,
  PRODUCTS,
  QUIET_HOURS,
  audienceOf,
  getProduct,
} from '@pirento/shared';
import {Button} from '../../components/ui/Button';
import {Field} from '../../components/ui/Field';
import {TextArea} from '../../components/ui/TextArea';
import {WhatsAppInbox, WhatsAppSettings} from './WhatsAppAdmin';
import {Tag} from '../../components/ui/Tag';
import {api} from '../../lib/api/client';
import {useApi} from '../../lib/api/useApi';
import {formatDate} from '../../lib/format';
import {chip} from '../../components/ui/chip';

// Events of the account centre and the team, which are not a product of their own.
const GROUP = {
  orders: 'Orders and payments',
  support: 'Support',
  wallet: 'Wallet',
  admin: 'The team',
  pirento: 'Other',
};
const groupName = (g) => GROUP[g] ?? getProduct(g)?.name ?? g;

// Who receives each event: customers, business owners, or the team (by the admin area their role works).
const AUDIENCES = [
  ['customer', 'Customers'],
  ['business', 'Businesses'],
  ['team', 'The team'],
];

function Preview({p}) {
  return (
    <div className="mt-4 grid gap-4 text-sm lg:grid-cols-2">
      <div className="rounded-[14px] border border-rule p-4">
        <p className="text-xs text-muted">Dashboard bell</p>
        <p className="mt-2 text-xs text-muted">{p.dashboard.brand}</p>
        <p className="font-medium">
          {p.dashboard.label}: {p.dashboard.big}
        </p>
        <p className="text-muted">{p.dashboard.note}</p>
      </div>
      <div className="rounded-[14px] border border-rule p-4">
        <p className="text-xs text-muted">Email</p>
        <p className="mt-2 font-medium">{p.email.subject}</p>
        {p.email.lines.map((l) => (
          <p key={l} className="break-words text-muted">
            {l}
          </p>
        ))}
      </div>
      <div className="rounded-[14px] border border-rule p-4">
        <p className="text-xs text-muted">SMS · {p.sms.length} characters</p>
        <p className="mt-2 font-mono text-xs break-words">{p.sms}</p>
      </div>
      <div className="rounded-[14px] border border-rule p-4">
        <p className="text-xs text-muted">WhatsApp · template values {'{{1}}–{{4}}'}</p>
        <p className="mt-2 break-words whitespace-pre-line">{p.whatsapp.text}</p>
      </div>
    </div>
  );
}

function EventRow({e, ready, onSaved}) {
  const [channels, setChannels] = useState(e.channels);
  const [msg, setMsg] = useState('');
  const save = async (next) => {
    setChannels(next);
    setMsg('');
    try {
      await api(`/auth/staff/notices/${e.id}`, {method: 'PUT', body: {channels: next}});
      onSaved();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  const test = async () => {
    setMsg('');
    try {
      const {route} = await api(`/auth/staff/notices/${e.id}/test`, {method: 'POST'});
      setMsg(
        `Sent to you: ${NOTICE_CHANNELS.map((c) => `${CHANNEL_NAMES[c]} ${route[c] === true ? '✓' : `(${route[c]})`}`).join(' · ')}`,
      );
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  return (
    <details className="border-b border-rule">
      <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-4 py-4 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block font-medium">
            {e.title} {e.important && <Tag tone="rule">Important</Tag>}{' '}
            {e.staff && <Tag tone="rule">{e.area ? `Team · ${e.area}` : 'Team · the one staffer'}</Tag>}{' '}
            {e.critical && <Tag tone="rule">Critical · texts too</Tag>}{' '}
            {e.system && <Tag tone="rule">System · fixed channels</Tag>}
          </span>
          <span className="block font-mono text-xs text-muted">{e.id}</span>
        </span>
        <span className="flex flex-wrap gap-3 text-sm" onClick={(x) => x.stopPropagation()}>
          {NOTICE_CHANNELS.map((c) => (
            <label key={c} className={`flex items-center gap-1.5 ${ready[c] ? '' : 'text-muted'}`}>
              <input
                type="checkbox"
                className="size-4"
                checked={Boolean(channels[c])}
                disabled={e.system}
                onChange={(x) => save({...channels, [c]: x.target.checked})}
              />
              {CHANNEL_NAMES[c]}
            </label>
          ))}
        </span>
      </summary>
      <div className="pb-6">
        <Preview p={e.preview} />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button variant="outline" icon={Send} onClick={test}>
            Send me a test
          </Button>
          {msg && (
            <p role="status" className="text-sm">
              {msg}
            </p>
          )}
        </div>
      </div>
    </details>
  );
}

function Events() {
  const one = useApi('/auth/staff/notices');
  const [audience, setAudience] = useState('customer');
  const d = one.data;
  if (!d) return <p className="text-sm text-muted">Loading…</p>;
  const events = d.events.filter((e) => audienceOf(e) === audience);
  const groups = [...new Set(events.map((e) => e.product))];
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-2 text-sm">
        {NOTICE_CHANNELS.map((c) => (
          <Tag key={c} tone={d.ready[c] ? 'rule' : 'accent'}>
            {CHANNEL_NAMES[c]}: {d.ready[c] ? 'set up' : 'not set up'}
          </Tag>
        ))}
      </div>
      <p className="max-w-3xl text-sm text-muted">
        WhatsApp notices go from +{d.whatsapp.number} with the approved template “{d.whatsapp.template}” (four values:
        product, subject, what happened, details and link), to people who said yes. Important notices ignore a person’s
        email and SMS switches. Texts that are not important wait from {QUIET_HOURS.from}:00 to {QUIET_HOURS.to}:00
        India time. The team gets the bell and email only, except critical alerts; work nobody has taken leaves
        everyone’s bell once someone takes it.
      </p>
      <div className="flex flex-wrap gap-2">
        {AUDIENCES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={audience === id}
            onClick={() => setAudience(id)}
            className={chip(audience === id)}
          >
            {label} <span className="opacity-60">{d.events.filter((e) => audienceOf(e) === id).length}</span>
          </button>
        ))}
      </div>
      {groups.map((g) => (
        <div key={g}>
          <p className="text-xs tracking-[0.12em] text-muted uppercase">{groupName(g)}</p>
          <div className="mt-2 border-t border-rule">
            {events
              .filter((e) => e.product === g)
              .map((e) => (
                <EventRow key={e.id} e={e} ready={d.ready} onSaved={one.reload} />
              ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function Log() {
  const [channel, setChannel] = useState('');
  const [status, setStatus] = useState('');
  const log = useApi(`/auth/staff/notices/log?channel=${channel}&status=${status}`);
  const d = log.data;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {['', ...NOTICE_CHANNELS].map((c) => (
          <button
            key={c || 'all'}
            type="button"
            aria-pressed={channel === c}
            onClick={() => setChannel(c)}
            className={chip(channel === c)}
          >
            {c ? CHANNEL_NAMES[c] : 'All channels'}
          </button>
        ))}
        {['', 'sent', 'queued', 'skipped', 'failed'].map((s) => (
          <button
            key={s || 'any'}
            type="button"
            aria-pressed={status === s}
            onClick={() => setStatus(s)}
            className={chip(status === s)}
          >
            {s || 'Any status'}
          </button>
        ))}
      </div>
      {d && (
        <p className="text-sm text-muted">
          Last 7 days:{' '}
          {NOTICE_CHANNELS.map((c) => {
            const sent = d.week.find((w) => w.channel === c && w.status === 'sent')?.n ?? 0;
            const failed = d.week.find((w) => w.channel === c && w.status === 'failed')?.n ?? 0;
            return `${CHANNEL_NAMES[c]} ${sent} sent${failed ? `, ${failed} failed` : ''}`;
          }).join(' · ')}
        </p>
      )}
      <ul className="border-t border-rule text-sm">
        {d?.items.map((r) => (
          <li key={r._id} className="flex flex-wrap items-center gap-3 border-b border-rule py-3">
            <span className="w-36 shrink-0 text-muted">{formatDate(r.createdAt)}</span>
            <span className="w-24 shrink-0">{CHANNEL_NAMES[r.channel]}</span>
            <span className="font-mono text-xs">{r.event}</span>
            <Tag tone={r.status === 'failed' ? 'accent' : 'rule'}>{r.status}</Tag>
            {r.reason && <span className="text-muted">{r.reason}</span>}
          </li>
        ))}
      </ul>
      {d?.items.length === 0 && <p className="body">Nothing here.</p>}
    </div>
  );
}

/** One announcement to every customer or every staff member, on the "announcement" event's channels. */
function Broadcast() {
  const list = useApi('/auth/staff/notices/broadcasts');
  const empty = {audience: 'customers', label: '', big: '', note: '', link: ''};
  const [f, setF] = useState(empty);
  const [seg, setSeg] = useState({product: '', state: '', bharatId: ''});
  const [count, setCount] = useState(null);
  const [msg, setMsg] = useState('');
  const set = (k) => (e) => setF({...f, [k]: e.target.value});
  const setS = (k) => (e) => {
    setSeg({...seg, [k]: e.target.value});
    setCount(null);
  };
  // Only the chosen parts of the segment go; empty ones mean everyone.
  const segment = Object.fromEntries(Object.entries(seg).filter(([, v]) => v));
  const reach = async () => {
    try {
      const data = await api('/auth/staff/notices/broadcasts/count', {
        method: 'POST',
        body: {audience: f.audience, segment},
      });
      setCount(data.count);
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  const send = async (e) => {
    e.preventDefault();
    const who =
      f.audience === 'staff'
        ? 'every staff member'
        : Object.keys(segment).length
          ? 'these customers'
          : 'every customer';
    if (!confirm(`Send this to ${who}?`)) return;
    setMsg('');
    try {
      const b = await api('/auth/staff/notices/broadcasts', {method: 'POST', body: {...f, segment}});
      setMsg(`Sending to ${b.total}.`);
      setF(empty);
      list.reload();
    } catch (err) {
      setMsg(`⚠ ${err.message}`);
    }
  };
  return (
    <div className="space-y-8">
      <form onSubmit={send} noValidate className="grid gap-4 rounded-[22px] border border-rule p-6 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="text-sm font-medium">To</span>
          <select
            value={f.audience}
            onChange={set('audience')}
            className="mt-2 block rounded-[14px] border border-rule bg-paper px-4 py-3"
          >
            <option value="customers">Every customer</option>
            <option value="staff">Every staff member</option>
          </select>
        </label>
        {f.audience === 'customers' && (
          <fieldset className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
            <legend className="mb-2 text-sm font-medium">Only customers who… (all optional)</legend>
            <select
              aria-label="Bought from"
              value={seg.product}
              onChange={setS('product')}
              className="rounded-[14px] border border-rule bg-paper px-4 py-3"
            >
              <option value="">Bought anything or nothing</option>
              {PRODUCTS.map((p) => (
                <option key={p.slug} value={p.slug}>
                  Bought from {p.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Billing state"
              value={seg.state}
              onChange={setS('state')}
              className="rounded-[14px] border border-rule bg-paper px-4 py-3"
            >
              <option value="">Any state</option>
              {GST_STATES.map(([code, name]) => (
                <option key={code} value={name}>
                  Billing state: {name}
                </option>
              ))}
            </select>
            <select
              aria-label="Bharat ID"
              value={seg.bharatId}
              onChange={setS('bharatId')}
              className="rounded-[14px] border border-rule bg-paper px-4 py-3"
            >
              <option value="">With or without a Bharat ID</option>
              <option value="issued">Bharat ID issued</option>
              <option value="none">No Bharat ID yet</option>
            </select>
            <p className="text-sm sm:col-span-3">
              <button type="button" onClick={reach} className="underline underline-offset-4">
                How many does this reach?
              </button>{' '}
              {count !== null && <span>{count} people.</span>}
            </p>
          </fieldset>
        )}
        <Field label="Subject (e.g. News)" maxLength={80} value={f.label} onChange={set('label')} />
        <Field label="Headline" maxLength={80} value={f.big} onChange={set('big')} />
        <div className="sm:col-span-2">
          <TextArea label="Details" rows={3} maxLength={600} value={f.note} onChange={set('note')} />
        </div>
        <Field
          label="Link (a page like /green, optional)"
          maxLength={300}
          value={f.link}
          onChange={set('link')}
          required={false}
        />
        <p className="text-sm text-muted sm:col-span-2">
          It goes on the channels set for “Announcement to everyone” and each person’s own choices; muted products and
          WhatsApp without a yes are respected.
        </p>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Button type="submit" variant="primary" icon={Send}>
            Send announcement
          </Button>
          {msg && (
            <p role="status" className="text-sm">
              {msg}
            </p>
          )}
        </div>
      </form>
      <ul className="border-t border-rule text-sm">
        {list.data?.map((b) => (
          <li key={b._id} className="flex flex-wrap items-center gap-3 border-b border-rule py-3">
            <span className="w-36 shrink-0 text-muted">{formatDate(b.createdAt)}</span>
            <span className="min-w-0 flex-1">
              <span className="block font-medium">
                {b.label}: {b.big}
              </span>
              <span className="block text-muted">
                {b.audience}
                {Object.entries(b.segment ?? {}).map(([k, v]) => ` · ${k}: ${v}`)} · {b.sent} of {b.total} · by {b.by}
              </span>
            </span>
            <Tag tone={b.status === 'failed' ? 'accent' : 'rule'}>{b.status}</Tag>
          </li>
        ))}
      </ul>
      {list.data?.length === 0 && <p className="body">No announcements yet.</p>}
    </div>
  );
}

/**
 * Every message Pirento sends, in one place: the events and their channels, the delivery log and announcements
 * (superadmins), and the WhatsApp chats (the support team too) with the bot's settings.
 */
export function NoticesAdmin({me}) {
  const [params, setParams] = useSearchParams();
  const superadmin = me?.role === 'superadmin';
  const tabs = [
    superadmin && ['events', 'Notifications'],
    ['chats', 'WhatsApp chats'],
    superadmin && ['log', 'Delivery log'],
    superadmin && ['broadcast', 'Broadcast'],
    superadmin && ['whatsapp', 'WhatsApp settings'],
  ].filter(Boolean);
  const tab = tabs.some(([id]) => id === params.get('tab')) ? params.get('tab') : tabs[0][0];
  return (
    <div className="mt-8 space-y-8">
      <div className="flex flex-wrap gap-2" role="tablist">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            onClick={() => setParams({tab: id})}
            className={chip(tab === id)}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'events' && <Events />}
      {tab === 'chats' && <WhatsAppInbox />}
      {tab === 'log' && <Log />}
      {tab === 'broadcast' && <Broadcast />}
      {tab === 'whatsapp' && <WhatsAppSettings />}
    </div>
  );
}
