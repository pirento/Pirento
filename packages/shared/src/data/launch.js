// The launch checklist in admin → System: what must be true before each part goes live. A check with `env` is read
// live from its service (set or not, never the value); a check with `flag` is on when that setting is `on`; the rest
// a superadmin ticks once the sign-off or confirmation is in hand.

export const LAUNCH_GROUPS = ['Legal sign-off', 'Provider confirmed', 'Keys and settings'];

export const LAUNCH_CHECKS = [
  // Legal sign-off: nothing here turns on until a lawyer or the regulator's route says yes.
  {
    id: 'legal-capital',
    group: 'Legal sign-off',
    label: 'Pirento Capital udhar',
    about: 'A lawyer signs off the digital-lending rules before CAPITAL_LENDING is set to on.',
  },
  {
    id: 'legal-green',
    group: 'Legal sign-off',
    label: 'Green carbon market',
    about: 'A lawyer checks the words on Pirento’s own credits before GREEN_TRADING is set to on.',
  },
  {
    id: 'legal-one-legal',
    group: 'Legal sign-off',
    label: 'Pirento One commission on Legal',
    about: 'A Bar Council check before members earn on Pirento Legal orders.',
  },
  {
    id: 'legal-vault-aa',
    group: 'Legal sign-off',
    label: 'Vault linked accounts',
    about: 'An FIU registration, Pirento’s own or a partner’s, before the Account Aggregator goes live.',
  },
  {
    id: 'legal-foundation',
    group: 'Legal sign-off',
    label: 'Pirento Foundation registration',
    about: 'Donation certificates say the registration is pending until it is done.',
  },
  {
    id: 'legal-black-formats',
    group: 'Legal sign-off',
    label: 'Pirento Black document formats',
    about: 'A lawyer reads each format’s layout and its notary and registration notes.',
  },
  {
    id: 'legal-tax-rules',
    group: 'Legal sign-off',
    label: 'Black tax and due-date rules',
    about:
      'A CA checks the tax, presumptive and due-date rules after the latest Budget, then the dates in the files move.',
  },
  {
    id: 'legal-one-tds',
    group: 'Legal sign-off',
    label: 'Pirento One TDS',
    about: 'A CA checks the 194H rate and the yearly threshold before finance turns TDS on.',
  },
  {
    id: 'legal-home-facts',
    group: 'Legal sign-off',
    label: 'Pirento Legal home facts',
    about:
      'A CA or lawyer checks the business types and due dates on Legal’s home, then its “last checked” date moves.',
  },
  {
    id: 'legal-grievance',
    group: 'Legal sign-off',
    label: 'Grievance officer',
    about:
      'A lawyer confirms the grievance times on /grievance (24 hours, 15 days), and a superadmin names the officer in admin → Grievances.',
  },
  // Provider confirmed: the request shapes we wrote ourselves, until each provider's docs and sandbox agree.
  {
    id: 'provider-digio-kyc',
    group: 'Provider confirmed',
    label: 'Digio KYC result fields',
    about: 'The masked Aadhaar and linked mobile fields, checked on Digio’s sandbox.',
  },
  {
    id: 'provider-digio-nach',
    group: 'Provider confirmed',
    label: 'Digio eNACH',
    about:
      'Mandate and debit paths for Capital bills and Black’s daily bill, and the mandate category for a services bill.',
  },
  {
    id: 'provider-eri',
    group: 'Provider confirmed',
    label: 'Income tax ERI',
    about: 'Black’s ITR filing contract against the ERI’s documents.',
  },
  {
    id: 'provider-gsp',
    group: 'Provider confirmed',
    label: 'GST GSP',
    about: 'Black’s GSTR-1 and GSTR-3B filing contract against the GSP’s documents.',
  },
  {
    id: 'provider-insurer',
    group: 'Provider confirmed',
    label: 'Capital credit insurer',
    about: 'Quote, premium and policy calls against the insurer’s documents.',
  },
  {
    id: 'provider-bluedart',
    group: 'Provider confirmed',
    label: 'Blue Dart',
    about: 'Waybill and tracking calls on Blue Dart’s test account, and transit days for Giftox’s ship-from date.',
  },
  {
    id: 'provider-apisetu',
    group: 'Provider confirmed',
    label: 'API Setu death certificates',
    about: 'Each issuer’s request body and fields on API Setu’s sandbox.',
  },
  {
    id: 'provider-whatsapp',
    group: 'Provider confirmed',
    label: 'WhatsApp update template',
    about: 'Meta approves the pirento_update template with its four values.',
  },
  {
    id: 'provider-setu',
    group: 'Provider confirmed',
    label: 'Setu as the Aadhaar backup',
    about: 'Setu’s documents and keys, before it stands in when Digio is down.',
  },
  // Keys and settings: read from each service.
  {
    id: 'keys-razorpay',
    group: 'Keys and settings',
    label: 'Razorpay payments',
    service: 'wallet',
    env: ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET'],
  },
  {
    id: 'keys-razorpayx',
    group: 'Keys and settings',
    label: 'RazorpayX withdrawals',
    service: 'wallet',
    env: ['RAZORPAYX_WEBHOOK_SECRET'],
  },
  {
    id: 'keys-digio',
    group: 'Keys and settings',
    label: 'Digio for Bharat ID',
    service: 'identity',
    env: ['DIGIO_CLIENT_ID', 'DIGIO_CLIENT_SECRET', 'DIGIO_WEBHOOK_SECRET', 'DIGIO_KYC_TEMPLATE'],
  },
  {
    id: 'keys-qr',
    group: 'Keys and settings',
    label: 'Bharat ID card QR key',
    service: 'identity',
    env: ['BHARAT_ID_QR_KEY'],
  },
  {id: 'keys-email', group: 'Keys and settings', label: 'Email', service: 'auth', env: ['SMTP_URL', 'EMAIL_FROM']},
  {id: 'keys-sms', group: 'Keys and settings', label: 'SMS', service: 'auth', env: ['SMS_WEBHOOK_URL']},
  {
    id: 'keys-push',
    group: 'Keys and settings',
    label: 'Browser notifications',
    service: 'auth',
    env: ['VAPID_PUBLIC_KEY', 'VAPID_PRIVATE_KEY'],
  },
  {
    id: 'keys-whatsapp',
    group: 'Keys and settings',
    label: 'WhatsApp',
    service: 'support',
    env: ['WHATSAPP_TOKEN', 'WHATSAPP_PHONE_ID', 'WHATSAPP_APP_SECRET'],
  },
  {id: 'keys-ai', group: 'Keys and settings', label: 'Pirento AI', service: 'ai', env: ['ANTHROPIC_API_KEY']},
  {
    id: 'keys-bluedart',
    group: 'Keys and settings',
    label: 'Blue Dart',
    service: 'orders',
    env: ['BLUEDART_CLIENT_ID', 'BLUEDART_CLIENT_SECRET', 'BLUEDART_LICENCE_KEY'],
  },
  {
    id: 'keys-insurer',
    group: 'Keys and settings',
    label: 'Capital insurer and eNACH',
    service: 'capital',
    env: ['INSURER_URL', 'INSURER_KEY', 'DIGIO_NACH_CONFIG'],
  },
  {
    id: 'keys-filing',
    group: 'Keys and settings',
    label: 'Black filing (ERI and GSP)',
    service: 'black',
    env: ['ERI_URL', 'ERI_KEY', 'GSP_URL', 'GSP_KEY'],
  },
  {
    id: 'keys-vault',
    group: 'Keys and settings',
    label: 'Vault: Account Aggregator and API Setu',
    service: 'vault',
    env: ['DIGIO_AA_TEMPLATE', 'APISETU_API_KEY'],
  },
  {
    id: 'flag-capital',
    group: 'Keys and settings',
    label: 'Capital lending switched on',
    service: 'capital',
    flag: 'CAPITAL_LENDING',
    after: 'legal-capital',
  },
  {
    id: 'flag-green',
    group: 'Keys and settings',
    label: 'Green trading switched on',
    service: 'green',
    flag: 'GREEN_TRADING',
    after: 'legal-green',
  },
  {
    id: 'domains-group',
    group: 'Keys and settings',
    label: 'Group sites on their own domains',
    about: 'The portfolio and Foundation links move from their vercel.app copies to their own domains.',
  },
];

/** Every setting name the checklist reads; a service answers only for these, and only "on", "set" or "". */
export const LAUNCH_ENV = [...new Set(LAUNCH_CHECKS.flatMap((c) => [...(c.env ?? []), ...(c.flag ? [c.flag] : [])]))];
export const LAUNCH_TICKS = LAUNCH_CHECKS.filter((c) => !c.env && !c.flag).map((c) => c.id);

const ticked = (ticks, id) => Boolean(ticks?.some((t) => t.id === id));

/**
 * How one check stands, from the services' answers (`env[service][NAME]`) and the ticks: done, missing, waiting,
 * off, unknown (the service did not answer), or early (a switch on before its sign-off was ticked).
 */
export function launchState(check, env, ticks) {
  if (check.flag) {
    if (env?.[check.service]?.[check.flag] !== 'on') return 'off';
    return check.after && !ticked(ticks, check.after) ? 'early' : 'done';
  }
  if (check.env) {
    const got = env?.[check.service];
    if (!got) return 'unknown';
    return check.env.every((n) => got[n]) ? 'done' : 'missing';
  }
  return ticked(ticks, check.id) ? 'done' : 'waiting';
}
