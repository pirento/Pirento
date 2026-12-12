// What the browser and every service may import from '@pirento/shared'.
// Nothing here touches Node APIs or secrets: server-only helpers live in
// '@pirento/shared/server', and exam answers in '@pirento/shared/exam'.

// Products and the services they sell
export {PRODUCTS, getProduct} from './data/products.js';
export {BRAND, COMPANY, PANEL_COLOURS, PRODUCT_COLOURS} from './data/brand.js';
export {LEGAL_CATALOGUE, legalServiceSlug} from './data/legalCatalogue.js';
export {
  CONSULTATION_AREA,
  CONSULTATION_SLUGS,
  DIY_TEMPLATES,
  HEARING_REMIND_DAYS,
  RENEW_REMIND_DAYS,
  diyTemplate,
  diyValues,
  isConsultation,
  milestonesProblem,
  reminderDue,
} from './data/legalDesk.js';
export {
  SERVICES,
  getService,
  servicesFor,
  applyEdit,
  editedService,
  editedServicesFor,
  basePrice,
  categoriesOf,
  slugify,
  packagesOf,
  packageOf,
  servicePage,
  PAGE_SECTIONS,
  ART_SECTIONS,
  ART_SCENES,
} from './catalog/services.js';
export {LEGAL_PAGES} from './data/legalPages.js';

// Orders: life cycle and checkout questions
export {
  ORDER_STEPS,
  STAFF_TRANSITIONS,
  FULFILMENT,
  statusLabel,
  checkoutQuestions,
  serviceQuestions,
  askedQuestions,
  needsDetails,
  dueDays,
  isOverdue,
  FIXED_QUESTION_IDS,
  checkAnswers,
  validateIntake,
  validateFulfilment,
  SHIPPABLE,
} from './orders/rules.js';
export {
  GST_STATES,
  STATE_NAMES,
  GST_RATES,
  GSTIN_PATTERN,
  gstState,
  isGstin,
  stateOfGstin,
  financialYear,
  splitTax,
  amountInWords,
  WALLET_SALES,
  walletSaleOf,
} from './orders/invoice.js';

// Bharat ID: number format and the application form
export {bharatIdFromSeq, isBharatId, formatBharatId, verhoeffCheckDigit} from './identity/bharatId.js';
export {CHANGEABLE_SECTIONS, ID_SECTIONS, RELATIONS, validateFields, validateSection} from './identity/form.js';
export {
  BUSINESS_PROFILE,
  BUSINESS_REQUEST,
  BUSINESS_TYPES,
  CONSENT_FIELDS,
  ENTITY_TYPES,
  SANDBOX_AUTH,
  TEST_BHARAT_IDS,
} from './identity/business.js';
export {AUTH_METHODS, authMethod, pinProblem} from './identity/authMethods.js';
export {
  KYC_DONE,
  KYC_FAILED,
  declarationSigned,
  idLevelOf,
  identityChecked,
  kycDone,
  kycFailed,
} from './identity/verification.js';

// Money helpers
export {emi} from './money/emi.js';
export {EXAM_RULES, VAULT_LIMITS} from './data/examRules.js';
export {
  VAULT_KINDS,
  vaultKind,
  validateRecord,
  LEGACY,
  quietStage,
  DEATH_ISSUERS,
  deathIssuer,
  namesMatch,
  NET_WORTH,
  netWorth,
  VAULT_FILE_LABELS,
} from './data/vault.js';
export {
  BHARAT_ID_NOMINEE,
  CLAIM_GUIDES,
  DATE_REMIND_DAYS,
  PERSON_ROLES,
  PERSON_RELATIONS,
  VAULT_FREE,
  claimGuide,
  datesOf,
  missesNominee,
  personProblem,
  splitProblem,
} from './data/vaultCare.js';
export {PROGRAM_MONTHS, PROGRAM_SCORE, PROGRAM_PASS, gradeFor, finalMark} from './data/internProgram.js';
export {
  BADGES,
  POINTS,
  alertMatches,
  handleProblem,
  linkedInUrl,
  shortName,
  standingOf,
  streakOf,
} from './data/internPlus.js';
export {
  LOCK_DAYS,
  NO_COMMISSION,
  ONE_LINES,
  SALE_HOLD_DAYS,
  levelOf,
  oneCertNo,
  oneLine,
  oneLink,
  panProblem,
  parseOneCert,
  rateOf,
  saleKeyOf,
  shareOf,
  tdsOf,
} from './data/one.js';
export {LEGAL_ENTITY_TYPES, DUE_DATES, LEGAL_HOME_CHECKED, OFFICE, upcomingDueDates} from './data/legalHome.js';
export {GREEN_DONATION, GREEN_DRIVES} from './data/greenDrives.js';
export {
  AGREEMENT_MONTHS,
  CAPITAL_DEFAULTS,
  RENEW_DAYS,
  RISK_STAGES,
  creditScore,
  feeOf,
  maskBharatId,
  maskMobile,
  maskName,
  safeFor,
  stageName,
  MERCHANT_TYPES,
  MERCHANT_FIELDS,
  cleanMerchant,
  merchantProblems,
} from './data/capital.js';
export {greenCertNo, hasGreenCert, isDonation, parseGreenRef} from './orders/greenCertificate.js';
export {TERMS_VERSION, MIN_PASSWORD, toPhone, maskPhone, isUsername, passwordProblem} from './account/rules.js';
export {deviceName} from './account/devices.js';
export {
  STAFF_ROLES,
  STAFF,
  ROLES,
  roleLabel,
  ACCESS,
  READ_ONLY_ROLES,
  NO_TEAM_NOTICES,
  SEES_ALL_WORK,
  HANDS_OUT_WORK,
} from './account/roles.js';

// Notifications: every event, its channels and how it reads on each
export {
  NOTICE_CHANNELS,
  CHANNEL_NAMES,
  NOTICE_EVENTS,
  QUIET_HOURS,
  audienceOf,
  noticeEvent,
  quietUntil,
  renderNotice,
} from './data/notices.js';
export {WA_MENU, WA_TEXT, WA_WORDS, bookMatches, waIntent} from './data/whatsapp.js';
export * from './data/giftox.js';
export * from './data/greenPlus.js';
export * from './data/black.js';
export * from './data/blackBooks.js';
export * from './data/blackFormats.js';
export * from './data/blackReports.js';
export * from './data/blackGst.js';
export {GIFT_BOXES} from './data/giftBoxes.js';
export * from './data/blackItr.js';
export * from './data/blackTax.js';
export * from './data/blackAudit.js';
export * from './data/blackPro.js';
export * from './data/blackLedger.js';
export * from './data/blackDue.js';
export {KILL_SWITCHES, SWITCH_IDS} from './data/switches.js';
export {
  GRIEVANCE,
  GRIEVANCE_MOVES,
  GRIEVANCE_STATUSES,
  GRIEVANCE_TOPICS,
  GRIEVANCE_TOPIC_IDS,
  grievanceDue,
} from './data/grievance.js';
export {FIRST_REPLY_HOURS, replyDueAt, replyState} from './data/supportSla.js';
export {ROLLOUTS, ROLLOUT_IDS, ROLLOUT_MODES, bucketOf, rolledOut} from './data/rollouts.js';
export {REFERRAL} from './data/referral.js';
export {FAMILY} from './data/family.js';
export {START_STEPS, journeyProgress, stepState} from './data/startBusiness.js';
export {LAUNCH_CHECKS, LAUNCH_ENV, LAUNCH_GROUPS, LAUNCH_TICKS, launchState} from './data/launch.js';
