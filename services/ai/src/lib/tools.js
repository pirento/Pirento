// The assistant's tools: reading the signed-in person's own account in another part of Pirento, opening a support
// ticket for them when they ask, offering an action as a card they confirm themselves, and (when admin allows) web search for current public facts. The person is always
// the one signed in (never an id the model gives), and each service returns only a short summary.
import {SERVICES} from '@pirento/shared';
import {callService} from '@pirento/shared/server';
import {config} from '../config.js';

export const AREAS = Object.keys(config.areas);

export const TOOLS = [
  {
    name: 'my_account',
    description:
      'Read the signed-in person\'s own Pirento account in one area: "wallet" (balance, last movements), "orders" ' +
      '(latest orders with status and links), "bharat_id" (application status and next step), "intern" (programme, ' +
      'mark, open tasks, paid work, applications, certificates), "support" (their tickets), "capital" (Pirento ' +
      'Capital credit score, risk stage, limit and next bill), "green" (trees, carbon credits and their value), ' +
      '"vault" (how many records, documents and nominees, dates coming up; never what is inside) or ' +
      '"notifications" (their latest notices). Use it whenever they ask ' +
      'about their own account instead of guessing. Returns JSON.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {area: {type: 'string', enum: AREAS}},
      required: ['area'],
      additionalProperties: false,
    },
  },
  {
    name: 'open_support_ticket',
    description:
      'Open a support ticket for the signed-in person. Only when they clearly ask you to raise a request, complaint ' +
      'or ticket, after you have told them the subject and message you will send. Write the message in their words, ' +
      'with the order number if there is one. Returns the ticket number and its link.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {subject: {type: 'string'}, message: {type: 'string'}},
      required: ['subject', 'message'],
      additionalProperties: false,
    },
  },
  {
    name: 'propose_action',
    description:
      'Offer the signed-in person one action as a card with a Confirm button; nothing happens unless they press ' +
      'it. Types: "book_service" (slug: a service slug from the catalog; Confirm opens its checkout), ' +
      '"job_alert" (track, mode remote|onsite|hybrid, keyword; saves a Pirento Intern job alert), ' +
      '"freeze_bharat_id" (only when they say their phone or ID is lost or misused; freezes their Bharat ID until ' +
      'they open it with an Aadhaar OTP). Use empty strings for fields a type does not need. Say in your answer ' +
      'what the card will do.',
    strict: true,
    input_schema: {
      type: 'object',
      properties: {
        type: {type: 'string', enum: ['book_service', 'job_alert', 'freeze_bharat_id']},
        slug: {type: 'string'},
        track: {type: 'string'},
        mode: {type: 'string'},
        keyword: {type: 'string'},
      },
      required: ['type', 'slug', 'track', 'mode', 'keyword'],
      additionalProperties: false,
    },
  },
];

/** An action card, checked here so the page only ever shows one that can work. Null when it cannot. */
export function actionCard(input) {
  const t = input?.type;
  if (t === 'book_service') {
    const service = SERVICES.find((s) => s.slug === input.slug && s.price);
    return service ? {type: t, slug: service.slug, name: service.name, price: service.price} : null;
  }
  if (t === 'job_alert') {
    const mode = ['remote', 'onsite', 'hybrid'].includes(input.mode) ? input.mode : '';
    const card = {
      type: t,
      track: String(input.track ?? '').slice(0, 40),
      mode,
      keyword: String(input.keyword ?? '').slice(0, 60),
    };
    return card.track || card.mode || card.keyword ? card : null;
  }
  if (t === 'freeze_bharat_id') return {type: t};
  return null;
}

/** Anthropic's own web search, run on their side; a few searches per answer at most. */
export const WEB_SEARCH = {type: 'web_search_20260209', name: 'web_search', max_uses: 3};

/**
 * Runs one tool call for the signed-in person ({userId, email, product}). Never throws: a failure goes back to
 * the model as an error result.
 */
export async function runTool(name, input, who, call = callService) {
  const {userId} = typeof who === 'string' ? {userId: who} : who;
  if (name === 'open_support_ticket') {
    try {
      const data = await call(config.areas.support, '/internal/tickets', {
        userId,
        email: who.email,
        subject: String(input?.subject ?? '').slice(0, 120),
        message: String(input?.message ?? '').slice(0, 4000),
        ...(who.product && {product: who.product}),
      });
      return {content: JSON.stringify(data)};
    } catch (err) {
      return {content: `Could not open the ticket: ${err.message}`, is_error: true};
    }
  }
  if (name === 'propose_action') {
    // Cards show only where a page can render them; on WhatsApp the model gives the link instead.
    if (!who.actions)
      return {content: 'Cards cannot be shown here: give the link in your answer instead.', is_error: true};
    const card = actionCard(input);
    if (!card) return {content: 'That action cannot be offered (unknown service or empty alert).', is_error: true};
    if (who.actions.length >= 3) return {content: 'Enough cards for one answer.', is_error: true};
    who.actions.push(card);
    return {content: 'The card is shown under your answer; the person decides.'};
  }
  if (name !== 'my_account' || !AREAS.includes(input?.area)) {
    return {content: 'Unknown tool or area', is_error: true};
  }
  try {
    const data = await call(config.areas[input.area], '/internal/assistant', {userId});
    return {content: JSON.stringify(data).slice(0, 8000)};
  } catch (err) {
    return {content: `Could not read ${input.area} right now: ${err.message}`, is_error: true};
  }
}
