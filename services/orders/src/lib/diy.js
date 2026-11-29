// A do-it-yourself Legal document out for signing: asks Digio whether every party has signed, once signed tells the
// person. Run by the "Check" button and the hourly job.
import {diyTemplate} from '@pirento/shared';
import {DiyDoc} from '../models/DiyDoc.js';
import {documentStatus} from './digio.js';
import {diyNews} from './notices.js';

export async function checkDiy(doc) {
  const status = await documentStatus(doc.digio.docId);
  if (status !== 'completed') return doc;
  const signed = await DiyDoc.findOneAndUpdate(
    {_id: doc._id, status: 'signing'},
    {$set: {status: 'signed', 'digio.status': status}},
    {new: true},
  );
  if (signed) diyNews(signed, 'Signed', `${diyTemplate(signed.template)?.title ?? 'Your document'} is signed by all.`);
  return signed ?? doc;
}
