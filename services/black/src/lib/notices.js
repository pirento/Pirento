// Every notice Pirento Black sends, worded once.
import {notify} from '@pirento/shared/server';

export const docNews = (doc, big, note) =>
  notify(doc.userId, {
    event: 'black.doc',
    brand: 'Pirento Black',
    label: `Document #${doc.no}`,
    big,
    note,
    link: `/black/dashboard/documents#doc-${doc._id}`,
  });
