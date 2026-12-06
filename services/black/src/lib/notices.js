// Every notice Pirento Black sends, worded once.
import {notify, notifyStaff} from '@pirento/shared/server';

// A document a professional makes for a client tells the professional, who did the work.
export const docNews = (doc, big, note) =>
  notify(doc.by ?? doc.userId, {
    event: 'black.doc',
    brand: 'Pirento Black',
    label: `Document #${doc.no}`,
    big,
    note,
    link: `/black/dashboard/documents#doc-${doc._id}`,
  });

// A filed return tells whoever filed it (the professional for a client) and the books' owner when they have an account.
export const filingNews = (f, big, note) => {
  const label = `${{itr: 'Income tax return', gstr1: 'GSTR-1', gstr3b: 'GSTR-3B'}[f.kind]} · ${f.period}`;
  const send = (to) =>
    notify(to, {event: 'black.filing', brand: 'Pirento Black', label, big, note, link: '/black/dashboard/filings'});
  send(f.userId);
  if (f.owner !== f.userId && !f.owner.startsWith('pc-')) send(f.owner);
};

export const billNews = (bill, big, note) =>
  notify(bill.proId, {
    event: 'black.bill',
    brand: 'Pirento Black',
    label: `Bill #${bill.no}`,
    big,
    note,
    link: '/black/dashboard/billing',
  });

export const proNews = (pro, big, note) =>
  notify(pro._id, {
    event: 'black.pro',
    brand: 'Pirento Black',
    label: pro.name,
    big,
    note,
    link: '/black/dashboard/practice',
  });

/** A person gave a professional access to their books, or took it back. */
export const accessNews = (proId, name, big) =>
  notify(proId, {
    event: 'black.pro',
    brand: 'Pirento Black',
    label: name,
    big,
    note: 'Open Client accounts in Pirento Black.',
    link: '/black/dashboard/practice',
  });

export const proRequest = (pro) =>
  notifyStaff('black', {
    event: 'staff.black-pro',
    label: pro.name,
    big: 'Professional to check',
    note: `${pro.kind.toUpperCase()} · ${pro.regNo}`,
    link: '/admin/black?tab=pros',
    product: 'black',
    key: `black-pro-${pro._id}`,
  });
