// Called by other services (orders, learning, identity, and auth when an account is deleted) only, never by a browser.
// A debit that is a sale (WALLET_SALES) is reported to orders for its invoice.
import {Router} from 'express';
import {z} from 'zod';
import {walletSaleOf} from '@pirento/shared';
import {callService, conflict, exportRoute, requireInternal, validate} from '@pirento/shared/server';
import {config} from '../config.js';
import {query} from '../lib/db.js';
import {balanceOf, move, transfer} from '../lib/move.js';
import {paidFromWallet} from '../lib/notices.js';

export const internalRoutes = Router();
internalRoutes.use('/internal', requireInternal);

/** The person's own records for their data download (auth's /auth/me/export). */
exportRoute(internalRoutes, (userId) => ({
  transactions: query(
    'SELECT type, amount, balance_after, note, ref, created_at FROM transactions WHERE user_id = $1 ORDER BY id',
    [userId],
  ).then((r) => r.rows),
  withdrawals: query(
    'SELECT id, amount, upi, status, utr, reason, created_at FROM withdrawals WHERE user_id = $1 ORDER BY created_at',
    [userId],
  ).then((r) => r.rows),
}));

/** Account deletion: withdrawal requests keep their amounts, but lose the email and UPI ID. */
internalRoutes.post('/internal/forget', validate(z.object({userId: z.string().min(1).max(40)})), async (req, res) => {
  const {userId} = req.body;
  // 'processing' too: a payout already sent through RazorpayX can still come back and need crediting.
  const open = await query(`SELECT 1 FROM withdrawals WHERE user_id = $1 AND status IN ('requested', 'processing')`, [
    userId,
  ]);
  if (open.rowCount)
    throw conflict('WITHDRAWAL_OPEN', 'A withdrawal is still being paid out. Finish it before deleting.');
  await query(`UPDATE withdrawals SET email = $2, upi = 'removed', updated_at = now() WHERE user_id = $1`, [
    userId,
    `deleted-${userId}@deleted.invalid`,
  ]);
  res.json({data: {forgotten: true}});
});

const moveBody = z.object({
  userId: z.string().min(1),
  amount: z.number().int().positive(), // paise
  ref: z.string().min(1).max(80),
  note: z.string().max(140),
});

for (const type of ['debit', 'credit']) {
  internalRoutes.post(`/internal/${type}`, validate(moveBody), async (req, res) => {
    const {userId, amount, ref, note} = req.body;
    const wallet = await move(userId, type, amount, note, ref);
    if (type === 'debit') {
      paidFromWallet(userId, amount, note, ref);
      // Its invoice now; orders' hourly sweep issues any this misses. Monthly sales (API calls) are summed later.
      const sale = walletSaleOf(ref);
      if (sale && !sale.monthly) {
        callService(config.ordersUrl, '/internal/invoices/sale', {ref, userId, amount, note}).catch((err) =>
          console.error('sale invoice', ref, err.message),
        );
      }
    }
    // A sale paid back in full gets its credit note; orders' hourly sweep catches any this misses.
    if (type === 'credit' && ref.startsWith('refund-')) {
      const sold = ref.slice('refund-'.length);
      const sale = walletSaleOf(sold);
      if (sale && !sale.monthly) {
        callService(config.ordersUrl, '/internal/invoices/sale-refund', {ref: sold}).catch((err) =>
          console.error('sale credit note', sold, err.message),
        );
      }
    }
    res.json({data: wallet});
  });
}

/** Pirento Capital: one wallet to another in one transaction (a bill paid to the shop, a P2P loan given or repaid). */
internalRoutes.post(
  '/internal/transfer',
  validate(moveBody.omit({userId: true}).extend({from: z.string().min(1), to: z.string().min(1)})),
  async (req, res) => {
    const {from, to, amount, note, ref} = req.body;
    if (from === to) throw conflict('SAME_WALLET', 'Money cannot move to the same wallet');
    res.json({data: await transfer(from, to, amount, note, ref)});
  },
);

/** Pirento Capital's credit score: how long the wallet has been used and how much came in. Summaries only. */
internalRoutes.post(
  '/internal/capital-history',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const r = await query(
      `SELECT MIN(created_at) AS first, COUNT(*) FILTER (WHERE type = 'credit') AS credits,
        COALESCE(SUM(amount) FILTER (WHERE type = 'credit' AND created_at > now() - interval '90 days'), 0) AS in90
       FROM transactions WHERE user_id = $1`,
      [req.body.userId],
    );
    const row = r.rows[0];
    res.json({data: {since: row.first, credits: Number(row.credits), in90: Number(row.in90)}});
  },
);

const period = {from: z.coerce.date(), to: z.coerce.date()};
const prefix = z.string().regex(/^[a-z:-]{2,30}$/);
const like = (p) => `${p.replace(/[\\%_]/g, '\\$&')}%`;

/** Sales debited in a period whose ref starts with one of `prefixes`, for orders' invoice sweep. */
internalRoutes.post(
  '/internal/sales',
  validate(z.object({prefixes: z.array(prefix).min(1).max(10), ...period})),
  async (req, res) => {
    const {rows} = await query(
      `SELECT ref, user_id, amount, note, created_at FROM transactions
       WHERE type = 'debit' AND created_at >= $1 AND created_at < $2 AND ref LIKE ANY($3)
       ORDER BY created_at LIMIT 5000`,
      [req.body.from, req.body.to, req.body.prefixes.map(like)],
    );
    res.json({
      data: rows.map((r) => ({
        ref: r.ref,
        userId: r.user_id,
        amount: Number(r.amount),
        note: r.note,
        at: r.created_at,
      })),
    });
  },
);

/** Many small sales (API calls) summed per person over a period: what a monthly invoice covers. */
internalRoutes.post('/internal/sales/monthly', validate(z.object({prefix, ...period})), async (req, res) => {
  const {rows} = await query(
    `SELECT user_id, SUM(amount) AS amount, COUNT(*) AS count FROM transactions
     WHERE type = 'debit' AND created_at >= $1 AND created_at < $2 AND ref LIKE $3
     GROUP BY user_id`,
    [req.body.from, req.body.to, like(req.body.prefix)],
  );
  res.json({data: rows.map((r) => ({userId: r.user_id, amount: Number(r.amount), count: Number(r.count)}))});
});

/** Which of these refs are in the ledger: Pirento One asks whether a sale was refunded before paying on it. */
internalRoutes.post(
  '/internal/refunded',
  validate(z.object({refs: z.array(z.string().min(1).max(160)).min(1).max(100)})),
  async (req, res) => {
    const {rows} = await query(`SELECT ref FROM transactions WHERE ref = ANY($1)`, [req.body.refs]);
    res.json({data: rows.map((r) => r.ref)});
  },
);

/** Wallet top-ups paid by card or UPI: one by its Razorpay payment (a dispute), or all paid in a window (the
 * daily reconciliation in orders). */
internalRoutes.post(
  '/internal/topups',
  validate(
    z.object({
      paymentId: z.string().min(1).max(60).optional(),
      from: z.iso.datetime().optional(),
      to: z.iso.datetime().optional(),
    }),
  ),
  async (req, res) => {
    const {paymentId, from, to} = req.body;
    const {rows} = paymentId
      ? await query(`SELECT * FROM topups WHERE payment_id = $1`, [paymentId])
      : await query(`SELECT * FROM topups WHERE paid_at >= $1 AND paid_at < $2 LIMIT 20000`, [from, to]);
    res.json({
      data: rows.map((r) => ({
        id: r.id,
        userId: r.user_id,
        amount: Number(r.amount),
        paymentId: r.payment_id,
        razorpayOrderId: r.razorpay_order_id,
        paidAt: r.paid_at,
      })),
    });
  },
);

/** A balance, so auth can refuse to delete an account that still holds money. */
internalRoutes.post('/internal/balance', validate(z.object({userId: z.string().min(1)})), async (req, res) => {
  res.json({data: await balanceOf(req.body.userId)});
});

/** Pirento AI's look at a person's own wallet: the balance and the last few movements, nothing else. */
internalRoutes.post(
  '/internal/assistant',
  validate(z.object({userId: z.string().min(1).max(40)})),
  async (req, res) => {
    const [{balance}, rows] = await Promise.all([
      balanceOf(req.body.userId),
      query(
        'SELECT type, amount, note, created_at FROM transactions WHERE user_id = $1 ORDER BY created_at DESC LIMIT 5',
        [req.body.userId],
      ),
    ]);
    res.json({
      data: {
        balanceRupees: balance / 100,
        recent: rows.rows.map((t) => ({type: t.type, rupees: t.amount / 100, note: t.note, at: t.created_at})),
      },
    });
  },
);

/** Pirento AI's admin answers (finance): withdrawals by status with amounts, and the money held in wallets. */
internalRoutes.post('/internal/staff-summary', validate(z.object({}).passthrough()), async (_req, res) => {
  const [w, held] = await Promise.all([
    query(`SELECT status, COUNT(*) AS n, COALESCE(SUM(amount), 0) AS paise FROM withdrawals GROUP BY status`),
    query('SELECT COALESCE(SUM(balance), 0) AS paise, COUNT(*) AS wallets FROM wallets'),
  ]);
  res.json({
    data: {
      withdrawals: w.rows.map((r) => ({status: r.status, count: r.n, rupees: r.paise / 100})),
      heldRupees: held.rows[0].paise / 100,
      wallets: held.rows[0].wallets,
    },
  });
});
