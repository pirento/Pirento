// A Pirento Black document from first answer to finished paper: Pirento AI's next questions and draft, the cut
// preview, paying (the document, and the e-stamp apart), Digio signing with the stamp, and the signed PDF kept.
import crypto from 'node:crypto';
import {
  FORMATS,
  PRO_KINDS,
  answerProblem,
  blackCode,
  blackDoc,
  cutWords,
  fieldsOf,
  fixedBody,
  layoutDoc,
  signersOf,
} from '@pirento/shared';
import {ApiError, badInput, conflict, openFile, sealFile} from '@pirento/shared/server';
import {config, digioOn} from '../config.js';
import {Doc} from '../models/Doc.js';
import {readSettings} from '../models/Settings.js';
import {askAi} from './ai.js';
import {docPdf} from './pdf.js';
import {documentStatus, signRequest, signedPdf} from './digio.js';
import {docNews} from './notices.js';
import {charge, uncharge} from './practice.js';
import {credit, debit} from './wallet.js';

export const DOC_AI_CALLS = 25; // AI rounds one document may use

const rupees = (paise) => `₹${(paise / 100).toLocaleString('en-IN')}`;

/** Every question the document asks now: the template's own, its format's (date, place, witnesses …), then Pirento AI's. */
export const questionsOf = (doc) => [...fieldsOf(blackDoc(doc.template)), ...(doc.extra ?? [])];

/** The page in its fixed format: the format's own lines around the body paragraphs given. */
export const blocksOf = (doc, paragraphs, paidAt) => layoutDoc(blackDoc(doc.template), doc.answers, paragraphs, paidAt);

/** What the browser sees: the preview is cut until paid; the full text never leaves before that. */
export function view(doc) {
  const paid = !['draft', 'paying'].includes(doc.status);
  const d = doc.draft?.paragraphs?.length ? doc.draft : null;
  return {
    _id: doc._id,
    no: doc.no,
    template: doc.template,
    title: doc.title,
    answers: doc.answers,
    questions: questionsOf(doc),
    status: doc.status,
    draft: d && {
      title: d.title,
      paragraphs: paid ? d.paragraphs : d.paragraphs.map((p) => cutWords(p)),
      missing: d.missing ?? [],
    },
    aiLeft: Math.max(0, DOC_AI_CALLS - (doc.aiCalls ?? 0)),
    price: doc.price ?? null,
    stamp: doc.stamp?.state ? doc.stamp : null,
    code: doc.code ?? null,
    signers: doc.signers ?? [],
    reason: doc.reason ?? null,
    hasFile: Boolean(doc.sha256),
    sha256: doc.sha256 ?? null,
    paidAt: doc.paidAt ?? null,
    createdAt: doc.createdAt,
    readyAt: doc.readyAt ?? null,
  };
}

/** Keeps the answers that check out; returns the first problem with a known question, if any. */
export function mergeAnswers(doc, input) {
  const qs = questionsOf(doc);
  const answers = {...doc.answers};
  for (const [id, raw] of Object.entries(input ?? {})) {
    const q = qs.find((x) => x.id === id);
    if (!q) continue;
    const v = String(raw ?? '').trim();
    if (!v) {
      delete answers[id];
      continue;
    }
    const problem = answerProblem(q, v);
    if (problem) return {problem};
    answers[id] = v;
  }
  return {answers};
}

/**
 * One AI round: from the answers so far, Pirento AI writes the draft and asks what it still needs (at most 3 new
 * questions). The round is taken first by a conditional update, so the cap holds however fast someone clicks.
 */
export async function draftRound(doc) {
  const t = blackDoc(doc.template);
  const fixed = fixedBody(t, doc.answers);
  if (fixed) {
    // Rent receipts are worked out from the answers, so they take no AI round.
    const missing = fieldsOf(t)
      .filter((f) => !f.optional && !doc.answers?.[f.id])
      .map((f) => f.label);
    return Doc.findOneAndUpdate(
      {_id: doc._id, status: 'draft'},
      {$set: {draft: {title: t.title, paragraphs: fixed, missing}}},
      {new: true},
    );
  }
  const took = await Doc.findOneAndUpdate(
    {_id: doc._id, status: 'draft', aiCalls: {$lt: DOC_AI_CALLS}},
    {$inc: {aiCalls: 1}},
    {new: true},
  );
  if (!took) throw conflict('AI_USED', 'This document has used its Pirento AI rounds. Pay for it or start again.');
  const f = FORMATS[t.format];
  const out = await askAi('blackDoc', {
    document: {
      title: t.title,
      category: t.category,
      format: f.name,
      write: f.write,
      parties: t.parties.map((p) => p.role),
    },
    questions: questionsOf(took).map(({id, label}) => ({id, label})),
    answers: took.answers,
  });
  const known = new Set(questionsOf(took).map((q) => q.id));
  const extra = (out.ask ?? [])
    .filter((q) => /^[a-z][a-zA-Z0-9]{1,30}$/.test(q.id) && !known.has(q.id))
    .slice(0, 3)
    .map((q) => ({id: q.id, label: String(q.label).slice(0, 160), long: Boolean(q.long)}));
  return Doc.findOneAndUpdate(
    {_id: doc._id, status: 'draft'},
    {
      $push: {extra: {$each: extra}},
      $set: {
        draft: {
          title: t.title,
          paragraphs: (out.paragraphs ?? []).map((p) => String(p).slice(0, 3000)).slice(0, 80),
          missing: (out.missing ?? []).map(String).slice(0, 10),
        },
      },
    },
    {new: true},
  );
}

/** The preview PDF: cut words and the red watermark, never the document. */
export const previewPdf = (doc) =>
  docPdf({
    blocks: blocksOf(
      doc,
      doc.draft.paragraphs.map((p) => cutWords(p)),
      null,
    ),
    preview: true,
  });

/** The stamp option the person chose, from admin's list, or null. */
const stampOf = (stamps, pick) =>
  pick ? (stamps.find((s) => s.state === pick.state && s.value === pick.value) ?? null) : null;

/**
 * Pays and sends the document on. The document is debited first (invoiced), the e-stamp second (duty, not invoiced);
 * if Digio then refuses, both come back. A document without a stamp and without signing is ready at once.
 */
export async function payDoc(doc, {stamp: pick, sign}, req) {
  const t = blackDoc(doc.template);
  if (!doc.draft?.paragraphs?.length) throw badInput('Let Pirento AI write the draft first');
  const missing = fieldsOf(t).find((f) => !f.optional && !doc.answers[f.id]);
  if (missing) throw badInput(`${missing.label} is needed`);
  const settings = await readSettings();
  const price = settings.docPrices?.[doc.template] ?? null;
  if (!price)
    throw new ApiError(409, 'NOT_ON_SALE', 'This document is not on sale yet. Our team is setting its price.');
  const stamp = stampOf(settings.stamps ?? [], pick);
  if (pick && !stamp) throw badInput('Pick one of the e-stamps on offer for your state');
  const signers = signersOf(t, doc.answers);
  const signing = Boolean(stamp) || sign;
  if (signing && !digioOn()) throw new ApiError(503, 'DIGIO_OFF', 'E-stamps and eSign are not switched on yet.');
  if (signing && signers.some((s) => !s.name || !/^[6-9]\d{9}$/.test(s.mobile)))
    throw badInput('Every party needs a name and a mobile to sign');

  const code = blackCode(crypto.randomBytes(8));
  const claimed = await Doc.findOneAndUpdate(
    {_id: doc._id, status: 'draft'},
    {$set: {status: 'paying', price, stamp: stamp ?? undefined, code, signers}, $inc: {tries: 1}},
    {new: true},
  );
  if (!claimed) throw conflict('NOT_DRAFT', 'This document is already paid for');
  // A try given back (the e-stamp could not be paid) keeps its refs; the next try pays under new ones.
  const at = claimed.tries > 1 ? `-${claimed.tries}` : '';
  const back = async (why) => {
    await Doc.updateOne(
      {_id: doc._id, status: 'paying'},
      {$set: {status: 'draft'}, $unset: {code: 1, price: 1, stamp: 1}},
    );
    throw why;
  };
  // The signed-in person pays: themselves, or a professional for a client, whose document goes on their daily bill.
  const payer = req.user.sub;
  const ref = `black-doc-${doc._id}${at}`;
  if (req.pro) await charge(req, {kind: 'doc', ref, amount: price, note: t.title}).catch(back);
  else await debit(payer, price, ref, `${t.title} · Pirento Black`).catch(back);
  const refund = (why) =>
    req.pro ? uncharge(ref) : credit(payer, price, `refund-black-doc-${doc._id}${at}`, `${t.title}: ${why}`);
  if (stamp) {
    await debit(
      payer,
      stamp.price,
      `black-stamp-${doc._id}${at}`,
      `E-stamp ${rupees(stamp.value)} (${stamp.state})`,
    ).catch(async (err) => {
      await refund('not paid in full').catch(() => {});
      return back(err);
    });
  }
  const blocks = blocksOf(claimed, claimed.draft.paragraphs, new Date());
  // A professional's document carries who drafted it, with their registration, after the signatures.
  if (req.pro) {
    const k = PRO_KINDS[req.pro.kind];
    blocks.push({
      k: 'p',
      t: `Drafted by ${req.pro.name}${req.pro.firm ? `, ${req.pro.firm}` : ''}, ${k.label} (${k.reg} ${req.pro.regNo}).`,
    });
  }
  const pdf = docPdf({blocks, code});
  if (!signing) return finish(claimed, pdf, 'Ready to download');
  try {
    const {id} = await signRequest({
      fileName: `${t.id}-${claimed.no}.pdf`,
      pdf,
      signers,
      reason: t.title,
      callback: `black-doc-${doc._id}`,
      stampTag: stamp?.tag,
    });
    const sent = await Doc.findOneAndUpdate(
      {_id: doc._id, status: 'paying'},
      {$set: {status: 'signing', paidAt: new Date(), digio: {docId: id}, checkAt: new Date(Date.now() + 3600_000)}},
      {new: true},
    );
    docNews(sent, 'Sent for signing', `${t.title}: each party gets a link by SMS to sign with Aadhaar.`);
    return sent;
  } catch (err) {
    await refund('Digio refused').catch((e) => console.error('black refund', doc.no, e.message));
    if (stamp)
      await credit(
        payer,
        stamp.price,
        `refund-black-stamp-${doc._id}${at}`,
        `E-stamp for ${t.title}: Digio refused`,
      ).catch((e) => console.error('black stamp refund', doc.no, e.message));
    await Doc.updateOne({_id: doc._id}, {$set: {status: 'failed', reason: err.message.slice(0, 200)}});
    throw err;
  }
}

/** Keeps the finished PDF (sealed) with its SHA-256, which /verify shows so anyone can check a copy. */
async function finish(doc, pdf, big) {
  const sealed = await sealFile(config.fileKey, pdf, 'black-docs');
  const done = await Doc.findOneAndUpdate(
    {_id: doc._id, status: {$in: ['paying', 'signing']}},
    {
      $set: {
        status: 'ready',
        file: sealed,
        sha256: crypto.createHash('sha256').update(pdf).digest('hex'),
        readyAt: new Date(),
        paidAt: doc.paidAt ?? new Date(),
      },
      $unset: {checkAt: 1},
    },
    {new: true},
  );
  if (done) docNews(done, big, `${done.title} · code ${done.code}.`);
  return done ?? doc;
}

/** Asks Digio whether everyone signed; once so, keeps the signed and stamped PDF. */
export async function checkSigning(doc) {
  if (doc.status !== 'signing') return doc;
  const status = await documentStatus(doc.digio.docId);
  if (status !== 'completed') {
    await Doc.updateOne({_id: doc._id}, {$set: {checkAt: new Date(Date.now() + 3600_000), 'digio.status': status}});
    return doc;
  }
  return finish(doc, await signedPdf(doc.digio.docId), doc.stamp?.state ? 'Stamped and signed' : 'Signed');
}

export const fileOf = (doc) => openFile(config.fileKey, doc.file);
