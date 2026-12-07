// Invoices for every product: one is issued by itself when an order is paid, and when a plan, a place or carbon
// credits are bought from the wallet (the wallet tells us; an hourly sweep catches any missed), plus one a month per
// business for its Bharat ID for Business API calls. Numbered per financial year, with GST worked out from admin's
// settings; cancelling a paid order adds a credit note. The price paid always includes GST, so the tax is taken out
// of it, never added on top.
import {
  COMPANY,
  PRODUCTS,
  SERVICES,
  SHIPPABLE,
  WALLET_SALES,
  amountInWords,
  financialYear,
  gstState,
  isGstin,
  splitTax,
  stateOfGstin,
  walletSaleOf,
} from '@pirento/shared';
import {HOUR, callService, indiaDay, lastIndiaMonth, nextSeq, runEvery} from '@pirento/shared/server';
import {config} from '../config.js';
import {Invoice} from '../models/Invoice.js';
import {InvoiceSettings} from '../models/InvoiceSettings.js';
import {Order} from '../models/Order.js';

const DAY = 24 * HOUR;

/** The settings row, made on first read. */
export const invoiceSettings = () =>
  InvoiceSettings.findOneAndUpdate({_id: 'main'}, {$setOnInsert: {prefix: 'PIR'}}, {upsert: true, new: true}).lean();

/**
 * Everything Pirento sells, each with admin's SAC/HSN code and GST rate (empty until set): the products sold through
 * orders, then the wallet sales (WALLET_SALES). `product` is the settings key.
 */
export function invoiceProducts(settings) {
  const rows = settings?.products ?? {};
  const rowOf = (key) => (rows instanceof Map ? rows.get(key) : rows[key]);
  const sold = PRODUCTS.filter((p) => SERVICES.some((s) => s.product === p.slug)).map((p) => ({
    product: p.slug,
    name: p.name,
    codeType: SHIPPABLE.includes(p.slug) ? 'HSN' : 'SAC',
  }));
  const wallet = WALLET_SALES.filter((w) => !sold.some((p) => p.product === w.key)).map((w) => ({
    product: w.key,
    name: w.name,
    codeType: 'SAC',
  }));
  return [...sold, ...wallet].map((p) => ({
    ...p,
    code: rowOf(p.product)?.code ?? '',
    rate: rowOf(p.product)?.rate ?? null,
  }));
}

/**
 * Where the supply takes place, for GST: goods go where they are delivered (the delivery state at checkout);
 * services to the buyer's address on record (billing details, else the state they gave), else the seller's state.
 */
export function placeOfSupply({order, billing, sellerState}) {
  const goods = SHIPPABLE.includes(order.product);
  const tries = goods
    ? [order.intake?.state, billing?.state]
    : [billing?.state, stateOfGstin(billing?.gstin)?.name, order.intake?.state];
  for (const t of tries) {
    const s = t && gstState(t);
    if (s) return s;
  }
  return sellerState;
}

/**
 * The invoice for an order (or a wallet sale shaped like one, see saleAsOrder), without its number: everything fixed
 * at the moment it is issued.
 */
export function buildInvoice({order, settings, billing, issuedAt = new Date()}) {
  const sellerState = stateOfGstin(COMPANY.gstin);
  const row = invoiceProducts(settings).find((p) => p.product === (order.settingsKey ?? order.product));
  const kind =
    settings?.address && sellerState && row?.code && row.rate !== null && row.rate !== undefined ? 'tax' : 'plain';
  const pos = placeOfSupply({order, billing, sellerState});
  const amounts =
    kind === 'tax'
      ? splitTax(order.amount, row.rate, pos?.code === sellerState?.code)
      : {taxable: order.amount, cgst: 0, sgst: 0, igst: 0, total: order.amount};
  const buyerState = gstState(billing?.state) ?? stateOfGstin(billing?.gstin) ?? (pos !== sellerState ? pos : null);
  return {
    kind,
    fy: financialYear(issuedAt),
    ...(order._id ? {orderId: String(order._id), orderNo: order.orderNo} : {ref: order.ref}),
    userId: order.userId,
    product: order.product,
    issuedAt,
    seller: {
      name: COMPANY.legalName,
      gstin: COMPANY.gstin,
      cin: COMPANY.cin,
      email: COMPANY.supportEmail,
      address: settings?.address ?? '',
      state: sellerState?.name,
      stateCode: sellerState?.code,
    },
    buyer: {
      name: billing?.name || '',
      email: order.email,
      phone: billing?.phone || order.intake?.phone || '',
      gstin: isGstin(billing?.gstin) ? billing.gstin : '',
      address: billing?.address || '',
      state: buyerState?.name ?? '',
      stateCode: buyerState?.code ?? '',
    },
    placeOfSupply: pos ? {state: pos.name, code: pos.code} : {},
    // Goods: where they go, when that is not the buyer (a gift).
    shipTo: SHIPPABLE.includes(order.product)
      ? {
          name: order.intake?.recipientName ?? '',
          address: [order.intake?.address, order.intake?.pincode].filter(Boolean).join(', '),
          state: gstState(order.intake?.state)?.name ?? '',
          stateCode: gstState(order.intake?.state)?.code ?? '',
        }
      : undefined,
    line: {
      description: `${order.serviceName}${order.package?.name ? ` · ${order.package.name}` : ''}`,
      codeType: row?.codeType ?? 'SAC',
      code: row?.code ?? '',
      qty: order.quantity ?? 1,
      gross: order.amount + (order.discount ?? 0),
      discount: order.discount ?? 0,
      rate: kind === 'tax' ? row.rate : null,
    },
    amounts,
    words: amountInWords(order.amount),
    note: settings?.note ?? '',
    payment: {
      method: order.payment?.method,
      ref: order.payment?.razorpayPaymentId ?? '',
      paidAt: order.paidAt ?? order.timeline?.find((t) => t.status === 'paid')?.at ?? issuedAt,
    },
  };
}

/** Numbers and saves one invoice; a clash on its order or sale means another copy issued it, so that one is returned. */
async function issue(source, unique) {
  const existing = await Invoice.findOne(unique).lean();
  if (existing) return existing;
  const settings = await invoiceSettings();
  const billing = await callService(config.authUrl, '/internal/billing', {userId: source.userId}).catch(() => null);
  if (!source._id) source = {...source, email: billing?.email ?? ''};
  const draft = buildInvoice({order: source, settings, billing});
  const seq = await nextSeq(`invoice-${draft.fy}`);
  const invoiceNo = `${settings.prefix || 'PIR'}/${draft.fy}/${String(seq).padStart(5, '0')}`;
  try {
    return (await Invoice.create({...draft, invoiceNo})).toObject();
  } catch (err) {
    if (err.code === 11000) return Invoice.findOne(unique).lean();
    throw err;
  }
}

/** Issues the order's invoice once; returns it, or the one already there. */
export async function issueInvoice(order) {
  if (!order?.payment?.method) return null;
  const invoice = await issue(order, {orderId: String(order._id)});
  if (!order.invoiceNo) {
    await Order.updateOne({_id: order._id}, {$set: {invoiceNo: invoice.invoiceNo, invoiceId: String(invoice._id)}});
  }
  return invoice;
}

/**
 * A wallet sale in the shape buildInvoice reads: the ledger row ({ref, userId, amount, note, at}) and what it sold.
 * A month of API calls carries its own ref (bid-<user>-<month>) and how many calls.
 */
export const saleAsOrder = ({ref, userId, amount, note, at, calls}, sale) => ({
  ref,
  userId,
  product: sale.product,
  settingsKey: sale.key,
  serviceName: sale.monthly ? `${sale.name}, ${calls} call${calls === 1 ? '' : 's'} (${note})` : note || sale.name,
  amount,
  quantity: 1,
  intake: {},
  payment: {method: 'wallet'},
  paidAt: at ? new Date(at) : undefined,
});

/** The invoice for one wallet sale (once per ledger ref). Refs that are not sales are refused. */
export async function issueSaleInvoice(row) {
  const sale = walletSaleOf(row.ref);
  if (!sale || sale.monthly) return null;
  return issue(saleAsOrder(row, sale), {ref: row.ref});
}

/** One invoice a month per business for its API calls, from the wallet's sums; issued on the 1st to the 3rd. */
export async function issueMonthlyInvoices(now = new Date()) {
  if (Number(indiaDay(now).slice(8)) > 3) return 0;
  const {month, from, to} = lastIndiaMonth(now);
  const sale = WALLET_SALES.find((w) => w.monthly);
  const sums = await callService(config.walletUrl, '/internal/sales/monthly', {prefix: sale.prefix, from, to});
  let made = 0;
  for (const s of sums) {
    const row = {ref: `${sale.prefix.replace(/:$/, '')}-${s.userId}-${month}`, userId: s.userId, amount: s.amount};
    const source = saleAsOrder({...row, note: month, calls: s.count, at: to}, sale);
    if (await issue(source, {ref: row.ref}).catch((err) => console.error('monthly invoice', row.ref, err.message)))
      made++;
  }
  return made;
}

/** Marks one issued invoice cancelled with its own credit note number (CN/<fy>/00001); null when none is issued. */
async function creditNote(filter, reason) {
  const invoice = await Invoice.findOne({...filter, status: 'issued'}, {_id: 1}).lean();
  if (!invoice) return null;
  const fy = financialYear();
  const no = `CN/${fy}/${String(await nextSeq(`credit-${fy}`)).padStart(5, '0')}`;
  return Invoice.findOneAndUpdate(
    {_id: invoice._id, status: 'issued'},
    {$set: {status: 'cancelled', creditNote: {no, at: new Date(), reason: reason.slice(0, 200)}}},
    {new: true},
  ).lean();
}

/** A credit note for a cancelled paid order. */
export const cancelInvoice = (order, reason = 'Order cancelled') => creditNote({orderId: String(order._id)}, reason);

/**
 * A credit note for a wallet sale paid back (the wallet's `refund-<ref>`).
 * shortcut: every refund of a sale today is in full, so it cancels the whole invoice; a partial refund would need a
 * credit note for its amount.
 */
export const creditSaleRefund = (ref) => creditNote({ref}, 'Paid back to the wallet');

/** Sale invoices of the last 90 days whose sale the wallet has since paid back, credit-noted (a missed call). */
async function sweepSaleRefunds(now) {
  const open = await Invoice.find(
    {ref: {$type: 'string'}, status: 'issued', issuedAt: {$gte: new Date(now - 90 * DAY)}},
    {ref: 1},
  )
    .limit(2000)
    .lean();
  let made = 0;
  for (let i = 0; i < open.length; i += 100) {
    const refs = open.slice(i, i + 100).map((x) => `refund-${x.ref}`);
    const back = await callService(config.walletUrl, '/internal/refunded', {refs});
    for (const r of back) if (await creditSaleRefund(r.slice('refund-'.length))) made++;
  }
  return made;
}

/**
 * Anything paid in the last 30 days without its invoice (a restart, a missed call): paid orders, and wallet sales the
 * wallet lists. Every issue is once per order or ref, so running it again is harmless.
 */
export async function sweepInvoices(now = new Date()) {
  const since = new Date(now - 30 * DAY);
  const orders = await Order.find({
    'payment.method': {$exists: true},
    invoiceNo: {$exists: false},
    createdAt: {$gte: since},
  })
    .limit(500)
    .lean();
  let made = 0;
  for (const order of orders) {
    if (await issueInvoice(order).catch((err) => console.error('invoice', order.orderNo, err.message))) made++;
  }
  const prefixes = WALLET_SALES.filter((w) => !w.monthly).map((w) => w.prefix);
  const sales = await callService(config.walletUrl, '/internal/sales', {prefixes, from: since, to: now}).catch(
    (err) => {
      console.error('wallet sales', err.message);
      return [];
    },
  );
  const issued = new Set(
    (await Invoice.find({ref: {$in: sales.map((s) => s.ref)}}, {ref: 1}).lean()).map((i) => i.ref),
  );
  for (const s of sales.filter((x) => !issued.has(x.ref))) {
    if (await issueSaleInvoice(s).catch((err) => console.error('invoice', s.ref, err.message))) made++;
  }
  made += await issueMonthlyInvoices(now).catch((err) => (console.error('monthly invoices', err.message), 0));
  return made + (await sweepSaleRefunds(now).catch((err) => (console.error('sale refunds', err.message), 0)));
}

export function startInvoiceSweep() {
  // An invoice is for an order or a sale: bring older databases' indexes in line (the old one was orders only).
  Invoice.syncIndexes().catch((err) => console.error('invoice indexes', err.message));
  runEvery('invoices', HOUR, sweepInvoices, 90_000);
}
