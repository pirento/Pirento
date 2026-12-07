// Kill switches: money flows a superadmin can stop at once in admin → System, without a deploy. A switch only
// stops what the environment has on; it never turns on what the environment keeps off.

export const KILL_SWITCHES = [
  {
    id: 'capital-lending',
    label: 'Pirento Capital udhar',
    about: 'New udhar, bills to sign, P2P and collection stop. Bills already paid stay paid.',
  },
  {id: 'green-trading', label: 'Green carbon market', about: 'Buying, selling and limit orders stop.'},
  {id: 'wallet-topups', label: 'Wallet top-ups by card and UPI', about: 'No new Razorpay top-up opens.'},
  {
    id: 'wallet-payouts',
    label: 'Withdrawals through RazorpayX',
    about: 'Requests still save and stay held; nothing is sent until this is on again.',
  },
];
export const SWITCH_IDS = KILL_SWITCHES.map((s) => s.id);
