// The fixed formats Pirento Black's documents are laid out in, shared by the browser's live preview and the black
// service's PDF so both show the same page. Each format brings its own questions (the parts every such document in
// India carries: the parties' parentage and address, the place, witnesses, the verification), builds the page from the
// answers, and leaves only the body (clauses, statements, powers, the letter's text) to Pirento AI. A rent receipt
// needs no AI at all. `notes` say what must still happen off Pirento (a notary, registration, a revenue stamp).
// shortcut: the notes are written from common Indian practice, have a lawyer check them before launch.
import {amountInWords} from '../orders/invoice.js';

const REL = (p) => ({id: `${p}Rel`, label: 'Son, daughter or wife of', choice: ['S/o', 'D/o', 'W/o']});
const RELATIVE = (p) => ({id: `${p}Relative`, label: 'Father’s or husband’s name'});
const HOME = (p) => ({id: `${p}Address`, label: 'Residential address', long: true});
const AGE = (p) => ({id: `${p}Age`, label: 'Age (years)', number: true});
const PLACE = {id: 'place', label: 'Place where it is signed (city)'};
const WITNESSES = [1, 2].flatMap((n) => [
  {id: `witness${n}Name`, label: `Witness ${n}: full name (optional)`, optional: true},
  {
    id: `witness${n}Mobile`,
    label: `Witness ${n}: mobile, to sign with Aadhaar eSign (optional)`,
    mobile: true,
    optional: true,
  },
]);
const PAN = (p) => ({id: `${p}Pan`, label: 'PAN (optional)', pan: true, optional: true});
const person = (p) => [REL(p), RELATIVE(p), HOME(p), PAN(p)];

const ORDINAL = ['first', 'second', 'third', 'fourth'];
const blank = '__________';
const val = (a, id) => String(a?.[id] ?? '').trim() || blank;
const intro = (a, p) =>
  `${val(a, `${p}Name`)}, ${a?.[`${p}Rel`] || 'S/o / D/o / W/o'} ${val(a, `${p}Relative`)}, residing at ${val(a, `${p}Address`)}${a?.[`${p}Pan`] ? `, holding PAN ${a[`${p}Pan`]}` : ''}`;
const signer = (a, p, label) => ({label, name: a?.[`${p}Name`] || ''});
const witnesses = (a) => [
  {k: 'h', t: 'WITNESSES'},
  {k: 'sign', who: [1, 2].map((n) => ({label: `Witness ${n}`, name: a?.[`witness${n}Name`] || ''}))},
];
const NOTARY = {k: 'box', t: 'Attested before me — Notary Public / Oath Commissioner (seal, signature and date)'};
const body = (paragraphs) => paragraphs.map((t) => ({k: 'p', t, body: true}));
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** YYYY-MM months from `from` to `to`, at most 12. */
export function monthsBetween(from, to) {
  const out = [];
  let [y, m] = String(from).split('-').map(Number);
  const [ty, tm] = String(to).split('-').map(Number);
  if (!y || !m || !ty || !tm) return out;
  while ((y < ty || (y === ty && m <= tm)) && out.length < 12) {
    out.push(`${y}-${String(m).padStart(2, '0')}`);
    if (++m > 12) ((m = 1), y++);
  }
  return out;
}
const monthName = (ym) => `${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`;

export const FORMATS = {
  agreement: {
    name: 'Agreement or deed',
    fields: (t) => [...t.parties.flatMap((p) => person(p.p)), PLACE, ...WITNESSES],
    write:
      'Write the recitals (WHEREAS …) if the document needs them, then the numbered clauses (term, money, duties, ending it, disputes and jurisdiction). Do not write the title, the parties’ details, the closing “IN WITNESS WHEREOF” line or any signature or witness block.',
    notes: [
      'Signed by every party with Aadhaar eSign; witnesses you name sign the same way.',
      'A lease for a year or more must be registered at the Sub-Registrar’s office; an 11-month agreement need not be.',
    ],
    layout: (t, a, paras, date) => [
      {k: 'title', t: t.title.replace(/\s*\(.*\)$/, '').toUpperCase()},
      {
        k: 'p',
        t: `This ${t.title.replace(/\s*\(.*\)$/, '').toLowerCase()} is made and executed at ${val(a, 'place')} on ${date}, BETWEEN:`,
      },
      ...t.parties.flatMap((p, i) => [
        ...(i ? [{k: 'center', t: 'AND'}] : []),
        {
          k: 'p',
          t: `${intro(a, p.p)} (hereinafter called the “${p.role}”, which expression shall, unless repugnant to the context, include their heirs, legal representatives and assigns) of the ${ORDINAL[i]} part.`,
        },
      ]),
      {k: 'p', t: 'NOW THIS AGREEMENT WITNESSES AND THE PARTIES AGREE AS UNDER:'},
      ...body(paras),
      {
        k: 'p',
        t: 'IN WITNESS WHEREOF the parties have signed this agreement on the date and at the place first written above.',
      },
      {k: 'sign', who: t.parties.map((p) => signer(a, p.p, p.role))},
      ...witnesses(a),
    ],
  },
  affidavit: {
    name: 'Affidavit',
    fields: (t) => [REL(t.parties[0].p), RELATIVE(t.parties[0].p), AGE(t.parties[0].p), HOME(t.parties[0].p), PLACE],
    write:
      'Write only the numbered statements the deponent swears to, each a plain fact in the first person (“That I …”), the first being “That I am the deponent herein and am competent to swear this affidavit.” and the last saying where it will be submitted. Do not write the title, the opening “I, … do hereby solemnly affirm” line, the verification or the deponent’s signature.',
    notes: [
      'An affidavit is sworn before a Notary Public or an Oath Commissioner: print the signed copy and have it attested. Pirento cannot notarise it.',
    ],
    layout: (t, a, paras, date) => {
      const p = t.parties[0].p;
      return [
        {k: 'title', t: t.id === 'affidavit' ? 'AFFIDAVIT' : t.title.toUpperCase()},
        {
          k: 'p',
          t: `I, ${intro(a, p).replace(', residing', `, aged ${val(a, `${p}Age`)} years, residing`)}, do hereby solemnly affirm and declare as under:`,
        },
        ...body(paras),
        {k: 'right', t: 'DEPONENT'},
        {k: 'h', t: 'VERIFICATION'},
        {
          k: 'p',
          t: `Verified at ${val(a, 'place')} on ${date} that the contents of paragraphs 1 to ${paras.length || blank} of the above affidavit are true and correct to the best of my knowledge and belief, and nothing material has been concealed therefrom.`,
        },
        {k: 'sign', who: [signer(a, p, 'Deponent')]},
        NOTARY,
      ];
    },
  },
  bond: {
    name: 'Bond',
    fields: (t) => [
      REL(t.parties[0].p),
      RELATIVE(t.parties[0].p),
      AGE(t.parties[0].p),
      HOME(t.parties[0].p),
      PLACE,
      ...WITNESSES,
    ],
    write:
      'Write only the numbered terms of the bond: what was lost or is being issued, what the indemnifier promises to make good, and for how long. Do not write the title, the opening “KNOW ALL MEN” line, the closing line or any signature or witness block.',
    notes: ['Usually notarised: print the signed copy and have it attested.'],
    layout: (t, a, paras, date) => {
      const p = t.parties[0].p;
      return [
        {k: 'title', t: t.title.toUpperCase()},
        {
          k: 'p',
          t: `KNOW ALL MEN BY THESE PRESENTS that I, ${intro(a, p).replace(', residing', `, aged ${val(a, `${p}Age`)} years, residing`)} (hereinafter called the “${t.parties[0].role}”), execute this bond at ${val(a, 'place')} on ${date} as under:`,
        },
        ...body(paras),
        {k: 'p', t: 'IN WITNESS WHEREOF I have signed this bond on the date and at the place written above.'},
        {k: 'sign', who: [signer(a, p, t.parties[0].role)]},
        ...witnesses(a),
        NOTARY,
      ];
    },
  },
  poa: {
    name: 'Power of attorney',
    fields: (t) => [...t.parties.flatMap((p) => person(p.p)), PLACE, ...WITNESSES],
    write:
      'Write only the numbered powers the attorney is given, each one act, limited to what the answers say. Do not write the title, the opening appointment, the ratification line or any signature or witness block.',
    notes: [
      'Usually notarised. A power of attorney to sell, buy or mortgage immovable property must be registered at the Sub-Registrar’s office.',
    ],
    layout: (t, a, paras, date) => {
      const [pr, at] = t.parties;
      return [
        {k: 'title', t: t.title.toUpperCase()},
        {
          k: 'p',
          t: `KNOW ALL MEN BY THESE PRESENTS that I, ${intro(a, pr.p)} (hereinafter called the “${pr.role}”), do hereby appoint ${intro(a, at.p)} (hereinafter called the “${at.role}”) as my true and lawful attorney to do the following acts, deeds and things in my name and on my behalf:`,
        },
        ...body(paras),
        {
          k: 'p',
          t: `AND I hereby agree to ratify and confirm all acts, deeds and things lawfully done by my said ${at.role} under this power.`,
        },
        {k: 'p', t: `IN WITNESS WHEREOF I have signed this ${t.title.toLowerCase()} at ${val(a, 'place')} on ${date}.`},
        {k: 'sign', who: [signer(a, pr.p, `${pr.role} (executant)`), signer(a, at.p, `${at.role} (accepted)`)]},
        ...witnesses(a),
        NOTARY,
      ];
    },
  },
  letter: {
    name: 'Letter or certificate',
    fields: (t) => [{id: `${t.parties[0].p}Title`, label: 'Designation of the person signing'}, PLACE],
    write:
      'Write only the body of the letter in short paragraphs, in the first person plural for a company. Do not write the date, the address lines, the subject, the salutation’s closing or the signature block.',
    notes: [
      'Print it on the company’s or business’s letterhead if it has one; it is signed by the person named with Aadhaar eSign.',
      'There is no form prescribed for a GST letter of authorisation: it is uploaded on the GST portal with the registration or the change of signatory.',
    ],
    layout: (t, a, paras, date) => {
      const L = t.letter;
      const p = t.parties[0].p;
      const to = [L.to?.field ? val(a, L.to.field) : L.to, L.office && a?.[L.office]].filter(Boolean).join('\n');
      const acc = L.accept && t.parties.find((x) => x.p === L.accept);
      return [
        ...(L.from ? [{k: 'title', t: val(a, L.from).toUpperCase()}] : []),
        {k: 'right', t: `Date: ${date}`},
        {k: 'p', t: `To,\n${to}`},
        {k: 'p', t: `Subject: ${L.subject}`},
        ...body(paras),
        {
          k: 'sign',
          who: [
            {
              label: [val(a, `${p}Title`), L.from ? `for ${val(a, L.from)}` : ''].filter(Boolean).join(', '),
              name: a?.[`${p}Name`] || '',
            },
          ],
        },
        {k: 'p', t: `Place: ${val(a, 'place')}`},
        ...(acc
          ? [
              {k: 'h', t: 'ACCEPTANCE'},
              {
                k: 'p',
                t: `I, ${val(a, `${acc.p}Name`)}, hereby accept this authorisation and shall be responsible for all acts done by me as ${acc.role.toLowerCase()}.`,
              },
              {
                k: 'sign',
                who: [signer(a, acc.p, `${acc.role}${a?.[`${acc.p}Pan`] ? `, PAN ${a[`${acc.p}Pan`]}` : ''}`)],
              },
            ]
          : []),
      ];
    },
  },
  declaration: {
    name: 'Self-declaration',
    fields: (t) => [...person(t.parties[0].p), PLACE],
    write:
      'Write only the numbered facts the person declares, in the first person. Do not write the title, the opening “I, … hereby declare” line, the closing line, the place, the date or the signature.',
    notes: [
      'A self-declaration is signed by the person with Aadhaar eSign; some offices also ask for it on stamp paper or attested.',
    ],
    layout: (t, a, paras, date) => {
      const p = t.parties[0].p;
      return [
        {k: 'title', t: 'SELF-DECLARATION'},
        {k: 'p', t: `I, ${intro(a, p)}, do hereby declare as under:`},
        ...body(paras),
        {k: 'p', t: 'I declare that what is stated above is true and correct to the best of my knowledge and belief.'},
        {k: 'p', t: `Place: ${val(a, 'place')}\nDate: ${date}`},
        {k: 'sign', who: [signer(a, p, t.parties[0].role)]},
      ];
    },
  },
  resolution: {
    name: 'Board resolution',
    fields: () => [
      {id: 'meetingOn', label: 'Date of the board meeting', date: true, group: 'The meeting'},
      {id: 'place', label: 'Place of the meeting (city)'},
      {id: 'directorDin', label: 'DIN of the director signing', din: true},
    ],
    write:
      'Write only the resolution itself: paragraphs starting “RESOLVED THAT …” and “RESOLVED FURTHER THAT …”, naming who is authorised to do what. Do not write the company name, the heading, the meeting line, the certification or the signature.',
    notes: [
      'Signed as a certified true copy by a director; the minutes of the meeting stay in the company’s minutes book.',
    ],
    layout: (t, a, paras, date) => [
      {k: 'title', t: val(a, 'company').toUpperCase()},
      {k: 'center', t: `CIN: ${val(a, 'cin')}\n${val(a, 'office')}`},
      {
        k: 'center',
        t: `CERTIFIED TRUE COPY OF THE RESOLUTION PASSED BY THE BOARD OF DIRECTORS OF ${val(a, 'company').toUpperCase()} AT ITS MEETING HELD ON ${(a?.meetingOn ? dayText(a.meetingOn) : blank).toUpperCase()} AT ${val(a, 'place').toUpperCase()}`,
      },
      ...body(paras),
      {k: 'p', t: `Certified true copy\nFor ${val(a, 'company')}`},
      {k: 'sign', who: [{label: `Director, DIN ${val(a, 'directorDin')}`, name: a?.directorName || ''}]},
      {k: 'p', t: `Date: ${date}\nPlace: ${val(a, 'place')}`},
    ],
  },
  receipt: {
    name: 'Rent receipts',
    fields: () => [
      {id: 'fromMonth', label: 'First month', month: true, group: 'Months and payment'},
      {id: 'toMonth', label: 'Last month (up to 12)', month: true, group: 'Months and payment'},
      {id: 'mode', label: 'Paid by', choice: ['bank transfer', 'UPI', 'cheque', 'cash'], group: 'Months and payment'},
      {
        id: 'landlordPan',
        label: 'Landlord’s PAN (needed when the yearly rent is above ₹1,00,000)',
        pan: true,
        optional: true,
        group: 'Months and payment',
      },
    ],
    notes: [
      'Give the landlord’s PAN when the rent is above ₹1,00,000 a year.',
      'Rent paid in cash above ₹5,000 needs a ₹1 revenue stamp signed across each receipt: print them and fix it.',
    ],
    // Every receipt is fixed text from the answers, so no AI round is needed.
    body: (t, a) =>
      monthsBetween(a?.fromMonth, a?.toMonth).map((ym) => {
        const rent = Math.round(Number(String(a?.rent ?? '0').replace(/,/g, '')) * 100);
        return `RENT RECEIPT — ${monthName(ym)}. Received ₹${(rent / 100).toLocaleString('en-IN')} (${amountInWords(rent)}) from ${val(a, 'tenant')} towards the rent of the premises at ${val(a, 'address')} for ${monthName(ym)}, paid by ${a?.mode || blank}.`;
      }),
    layout: (t, a, paras, date) => [
      {k: 'title', t: 'RENT RECEIPTS'},
      ...body(paras),
      {
        k: 'p',
        t: `Landlord: ${val(a, 'landlordName')}${a?.landlordPan ? `, PAN ${a.landlordPan}` : ''}. Date: ${date}`,
      },
      {k: 'sign', who: [signer(a, 'landlord', 'Landlord')]},
      ...(a?.mode === 'cash' && Number(String(a?.rent ?? '0').replace(/,/g, '')) > 5000
        ? [{k: 'box', t: 'Fix a ₹1 revenue stamp here and sign across it (cash rent above ₹5,000)'}]
        : []),
    ],
  },
};

function dayText(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : blank;
}

/** The date printed on a document: the day it was paid for, or a blank line in the preview. */
export const docDate = (paidAt) =>
  paidAt
    ? dayText(new Date(new Date(paidAt).getTime() + 330 * 60_000).toISOString().slice(0, 10))
    : '(the day you pay)';

/** Every question a template asks: its own, then its format's. */
export const fieldsOf = (t) => {
  const many = t.parties.length > 1;
  // With two parties "Residential address" twice says nothing: each is named for its party.
  const named = (f) => {
    const party =
      many &&
      t.parties.find(
        (x) => /^(Rel|Relative|Address|Age|Pan|Title)$/.test(f.id.slice(x.p.length)) && f.id.startsWith(x.p),
      );
    return party
      ? {
          ...f,
          label: `${party.role}: ${/^[A-Z]{2}/.test(f.label) ? f.label : f.label[0].toLowerCase() + f.label.slice(1)}`,
        }
      : f;
  };
  return [...t.fields, ...(FORMATS[t.format]?.fields(t) ?? []).map(named)];
};

/** The body from the answers alone, for a format that needs no AI (rent receipts); else null. */
export const fixedBody = (t, answers) => FORMATS[t.format]?.body?.(t, answers) ?? null;

/** The whole page as blocks: {k: title|center|p|right|h|sign|box, t, who, body}. `body` marks Pirento AI's text. */
export const layoutDoc = (t, answers, paragraphs, paidAt) =>
  FORMATS[t.format].layout(t, answers ?? {}, paragraphs ?? [], docDate(paidAt));

/** Witnesses who gave a mobile sign with Aadhaar eSign too. */
export const witnessSigners = (answers) =>
  [1, 2]
    .filter((n) => answers?.[`witness${n}Name`] && answers?.[`witness${n}Mobile`])
    .map((n) => ({role: `Witness ${n}`, name: answers[`witness${n}Name`], mobile: answers[`witness${n}Mobile`]}));

export const STEP_MAX = 7; // questions on one step of the form

/**
 * The form in steps of at most STEP_MAX questions, one fact each: each party's details, then the template's groups,
 * then anything else the format asks, then where it is signed and the witnesses, then Pirento AI's questions
 * (`ai: true`). `questions` is the full list the document asks now (the server's `questionsOf`); every question lands
 * in exactly one step.
 */
export function stepsOf(t, questions = fieldsOf(t)) {
  const own = new Set(fieldsOf(t).map((f) => f.id));
  const left = questions.filter((q) => own.has(q.id));
  const steps = [];
  const take = (keep) => left.filter(keep).map((q) => left.splice(left.indexOf(q), 1)[0]);
  const add = (title, qs, ai = false) => {
    for (let i = 0; i < qs.length; i += STEP_MAX)
      steps.push({title: i ? `${title} (more)` : title, questions: qs.slice(i, i + STEP_MAX), ai});
  };
  for (const p of t.parties)
    add(
      p.role,
      take((q) => q.id.startsWith(p.p) && /^[A-Z]/.test(q.id.slice(p.p.length))),
    );
  for (const group of [...new Set(left.map((q) => q.group).filter(Boolean))])
    add(
      group,
      take((q) => q.group === group),
    );
  const signing = take((q) => q.id === 'place' || q.id.startsWith('witness'));
  add(
    'More details',
    take(() => true),
  );
  add('Where it is signed', signing);
  add(
    'Pirento AI asks',
    questions.filter((q) => !own.has(q.id)),
    true,
  );
  return steps;
}
