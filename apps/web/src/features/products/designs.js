// How each product home is laid out, so the ten sites feel like ten places built on one system.
//   hero:     split (text + widget) · split-reverse · center (widget below) · editorial (huge type, widget in its own band)
//   features: bento · rows · cards
//   how:      steps (dark band) · timeline (paper, vertical)
//   title:    a heading in plain words instead of the quote, which then shows small under it (reach: hours and WhatsApp)
//   covers:   the section the widget already is (extra = prices or the product's own list, how): the anchor it takes
//   order:    the home's sections in order (keys of SECTIONS in ProductHomePage); `dark` is the one drawn on a dark
//             band (How's steps variant is dark by itself), never next to another dark one
//   who:      cards · rows · split    faq: side · wide    related: cards · chips
import {BoxStrip} from './widgets/BoxStrip';
import {ChatSample} from './widgets/ChatSample';
import {RiskQuote} from './widgets/RiskQuote';
import {ExamFacts} from './widgets/ExamFacts';
import {RateCard} from './widgets/RateCard';
import {ReferralFlow} from './widgets/ReferralFlow';
import {SampleIdCard} from './widgets/SampleIdCard';
import {ServiceSearch} from './widgets/ServiceSearch';
import {SpecSheet} from './widgets/SpecSheet';
import {CarbonPrice} from './widgets/CarbonPrice';
import {legalHome} from '../../data/site';

export const DESIGNS = {
  legal: {
    hero: 'split',
    Widget: ServiceSearch,
    features: 'bento',
    how: 'timeline',
    title: legalHome.hero.title,
    reach: true,
    order: [
      'features',
      'extra',
      'compare',
      'documents',
      'how',
      'dueDates',
      'who',
      'directory',
      'faq',
      'office',
      'related',
    ],
  },
  black: {
    hero: 'editorial',
    Widget: RateCard,
    features: 'rows',
    how: 'timeline',
    covers: 'extra',
    order: ['features', 'blackDocuments', 'blackDue', 'who', 'how', 'faq', 'related'],
    dark: 'blackDocuments',
    faq: 'wide',
    related: 'chips',
  },
  green: {
    hero: 'split-reverse',
    Widget: CarbonPrice,
    features: 'cards',
    how: 'steps',
    order: ['features', 'extra', 'greenImpact', 'greenMore', 'how', 'who', 'faq', 'related'],
  },
  intern: {
    hero: 'center',
    Widget: ExamFacts,
    features: 'rows',
    how: 'timeline',
    order: ['who', 'features', 'internTracks', 'programmes', 'how', 'faq', 'related'],
    dark: 'programmes',
    who: 'split',
    faq: 'wide',
    related: 'chips',
  },
  ai: {
    hero: 'split',
    Widget: ChatSample,
    features: 'cards',
    how: 'steps',
    covers: 'extra',
    order: ['features', 'aiTools', 'aiEverywhere', 'who', 'aiPlans', 'how', 'faq', 'related'],
    who: 'rows',
    faq: 'wide',
    related: 'chips',
  },
  vault: {
    hero: 'editorial',
    Widget: SpecSheet,
    features: 'bento',
    how: 'timeline',
    covers: 'extra',
    order: ['features', 'vaultKeep', 'vaultFree', 'who', 'vaultQuiet', 'how', 'faq', 'related'],
    dark: 'vaultQuiet',
    who: 'rows',
  },
  one: {
    hero: 'center',
    Widget: ReferralFlow,
    features: 'cards',
    how: 'steps',
    covers: 'how',
    order: ['oneLines', 'features', 'oneMaths', 'who', 'plans', 'faq', 'related'],
    dark: 'oneMaths',
    who: 'split',
    faq: 'wide',
    related: 'chips',
  },
  capital: {
    hero: 'split',
    Widget: RiskQuote,
    features: 'rows',
    how: 'timeline',
    order: ['features', 'capitalStages', 'capitalApproval', 'who', 'capitalBusiness', 'how', 'faq', 'related'],
    dark: 'capitalApproval',
  },
  'bharat-id': {
    hero: 'split-reverse',
    Widget: SampleIdCard,
    features: 'bento',
    how: 'timeline',
    order: ['features', 'extra', 'idWays', 'idSafety', 'idAuth', 'who', 'idBusiness', 'how', 'faq', 'related'],
    dark: 'idSafety',
    who: 'rows',
    faq: 'wide',
    related: 'chips',
  },
  giftox: {
    hero: 'center',
    Widget: BoxStrip,
    features: 'cards',
    how: 'steps',
    covers: 'extra',
    order: ['features', 'giftoxWays', 'giftoxCompanies', 'who', 'how', 'faq', 'related'],
  },
};

export const designFor = (slug) => DESIGNS[slug] ?? DESIGNS.legal;
