// Pirento Green beyond the sponsorship itself, shared by the browser and the services: survival checks on planted
// trees, trees given to someone else, a tree every month, planting events, teams (companies, colleges, groups),
// anniversaries, the map, and the market's price alerts and limit orders.

export const GREEN_PLUS = {
  checkMonths: [6, 12], // the team checks a planting this many months after it went in
  checkGraceDays: 30, // a check is "due" from its month for this long, then "late"
  planMaxTrees: 20, // trees a month on a monthly plan
  planFailures: 2, // wallet refusals in a row before a monthly plan stops
  teamMax: 5, // teams one person may be in
  alertsMax: 5, // price alerts per person
  limitsMax: 5, // open limit orders per person
};

export const TEAM_KINDS = ['Company', 'College', 'School', 'Group'];

/** The questions a Green checkout adds: all optional; a name means the trees are a gift. */
export const greenGiftQuestions = () => [
  {
    id: 'giftName',
    label: 'Plant them for someone? Their name',
    optional: true,
    max: 80,
    help: 'Leave it empty if the trees are yours. A gift gets its own certificate and a page they can open.',
  },
  {
    id: 'giftMobile',
    label: 'Their mobile (we text them the link)',
    placeholder: '10-digit mobile number',
    pattern: '^[6-9]\\d{9}$',
    optional: true,
  },
  {id: 'giftFrom', label: 'From (the name they see)', optional: true, max: 80},
  {id: 'giftMessage', label: 'A message for them', long: true, optional: true, max: 300},
];
export const GREEN_GIFT_IDS = greenGiftQuestions().map((q) => q.id);

/** Whether a Green order's trees were given to someone else. */
export const isGreenGift = (order) => Boolean(order?.intake?.giftName);

// ── Survival checks ──

const addMonths = (iso, n) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};

/** The planting's check months still to do and when each falls: [{months, on}] for checks not written yet. */
export function checksDue(plantedOn, checks = []) {
  if (!plantedOn) return [];
  return GREEN_PLUS.checkMonths
    .filter((m) => !checks.some((c) => c.months === m))
    .map((months) => ({months, on: addMonths(plantedOn, months)}));
}

/** Alive out of planted, as a whole percent, or null when nothing was checked. */
export const survivalPct = (alive, planted) => (planted > 0 ? Math.round((alive / planted) * 100) : null);

/** A check's answers as the team gives them, or why not. */
export function checkProblem({months, alive}, planted) {
  if (!Number.isInteger(months) || months < 1 || months > 120) return 'Say how many months after planting this is';
  if (!Number.isInteger(alive) || alive < 0) return 'Give how many trees are alive';
  if (alive > planted) return `Only ${planted} were planted`;
  return null;
}

// ── Anniversaries ──

/** Whole years since the planting, when today (an India date) is its day; else 0. Feb 29 counts on Feb 28. */
export function anniversaryYears(plantedOn, today) {
  if (!plantedOn || !today) return 0;
  const years = Number(today.slice(0, 4)) - Number(plantedOn.slice(0, 4));
  if (years < 1) return 0;
  let md = plantedOn.slice(5);
  const y = Number(today.slice(0, 4));
  if (md === '02-29' && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0))) md = '02-28';
  return today.slice(5) === md ? years : 0;
}

// ── The map ──

const coord = (v, max) => {
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= max ? n : null;
};
/** A planting's point, or null when the team did not write both coordinates. */
export const pointOf = (f) => {
  const lat = coord(f?.lat, 90);
  const lng = coord(f?.lng, 180);
  return lat === null || lng === null ? null : {lat, lng};
};
/** OpenStreetMap's embeddable page around one point, with its marker. */
export const osmEmbed = ({lat, lng}, pad = 0.02) =>
  `https://www.openstreetmap.org/export/embed.html?bbox=${lng - pad},${lat - pad},${lng + pad},${lat + pad}&layer=mapnik&marker=${lat},${lng}`;
export const osmLink = ({lat, lng}) => `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=15/${lat}/${lng}`;

// ── Teams ──

/** A team's join code: 8 letters and digits without the ones people misread. */
export const TEAM_CODE = /^[A-HJ-NP-Z2-9]{8}$/;
export const cleanCode = (code) =>
  String(code ?? '')
    .trim()
    .toUpperCase()
    .replace(/[\s-]/g, '');

// ── The market ──

/** Whether a price alert fires at this price: "above" at or over its price, "below" at or under it. */
export const alertFires = (alert, price) =>
  alert.dir === 'above' ? price >= alert.price : alert.dir === 'below' ? price <= alert.price : false;

/** Whether a limit order trades at this price: a buy at or under its limit, a sell at or over it. */
export const limitFills = (order, price) => (order.side === 'buy' ? price <= order.limit : price >= order.limit);
