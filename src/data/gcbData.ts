export interface SubMenuItem {
  id: string;
  label: string;
  summary: string;
  targetSection: string;
  highlights: string[];
}

export interface MainMenuItem {
  id: string;
  label: string;
  highlighted?: boolean;
  targetSection: string;
  subItems?: SubMenuItem[];
}

export interface TopMenuItem {
  id: string;
  label: string;
  targetSection: string;
  summary: string;
  details: string[];
}

export interface HeroSlide {
  id: string;
  eyebrow: string;
  headline: string;
  subheadline: string;
  addressBadge?: string;
  footnote: string;
  ctaLabel: string;
  ctaTarget: string;
  accentTheme: 'gold' | 'charcoal' | 'amber';
}

export interface ServiceTile {
  id: string;
  title: string;
  description: string;
  category: string;
  ctaLabel: string;
  targetSection: string;
  features: string[];
}

export interface FeeRevisionRow {
  service: string;
  previousFee: string;
  revisedFee: string;
  effectiveNote: string;
}

export interface NewsArticle {
  id: string;
  category: string;
  date: string;
  title: string;
  excerpt: string;
  body: string[];
  featured?: boolean;
  feeTable?: FeeRevisionRow[];
}

export interface MobileAppInfo {
  id: 'gcb-mobile' | 'g-money';
  name: string;
  tagline: string;
  description: string;
  ussdCode: string;
  googlePlayUrl: string;
  appStoreUrl: string;
  versionNote: string;
  capabilities: string[];
}

export interface FxRate {
  currency: string;
  code: string;
  buying: number;
  selling: number;
}

export interface BranchItem {
  id: string;
  name: string;
  region: string;
  city: string;
  address: string;
  hours: string;
  hasAtm: boolean;
  atmNote: string;
  phone: string;
}

export interface DownloadableDocument {
  id: string;
  title: string;
  category: string;
  size: string;
  summary: string;
}

export const MAIN_MENU_ITEMS: MainMenuItem[] = [
  {
    id: 'home',
    label: 'Home',
    highlighted: true,
    targetSection: 'hero',
  },
  {
    id: 'personal',
    label: 'Personal',
    targetSection: 'services',
    subItems: [
      {
        id: 'savings-accounts',
        label: 'Savings & Link2Home Accounts',
        summary: 'Everyday savings, Flexsave, and diaspora Save at Home accounts with competitive interest.',
        targetSection: 'services',
        highlights: ['Standard Savings & Flexsave', 'Link2Home Diaspora Banking', 'Zero monthly maintenance options'],
      },
      {
        id: 'current-accounts',
        label: 'Current & Salary Accounts',
        summary: 'Flexible transactional accounts paired with Visa/Mastercard debit cards and mobile access.',
        targetSection: 'services',
        highlights: ['Cheque & instant digital clearing', 'Salary advance eligibility', 'Multi-currency USD, GBP & EUR accounts'],
      },
      {
        id: 'personal-loans',
        label: 'Personal Loans & Easy Pick',
        summary: 'Fast consumer credit, salaried worker loans, and GCB Easy Pick asset financing.',
        targetSection: 'services',
        highlights: ['Flexible 12 to 60 month tenors', 'Buy Now Pay Later partnerships', 'Transparent Ghana Reference Rate pricing'],
      },
      {
        id: 'cards-eproducts',
        label: 'eProducts & Cards',
        summary: 'Secure Visa, Mastercard, Gh-link cards, and instant virtual cards via GCB Mobile App.',
        targetSection: 'app-download',
        highlights: ['Contactless tap-to-pay', 'Real-time card freeze & limit controls', '3D Secure online checkout'],
      },
    ],
  },
  {
    id: 'business',
    label: 'Business',
    targetSection: 'services',
    subItems: [
      {
        id: 'sme-solutions',
        label: 'SME & Growth Banking',
        summary: 'Tailored working capital, POS terminals, and advisory for Ghanaian enterprises.',
        targetSection: 'services',
        highlights: ['SME term loans & overdrafts', 'Dedicated relationship managers', 'GCB-Pay merchant QR acceptance'],
      },
      {
        id: 'corporate-banking',
        label: 'Corporate & Institutional',
        summary: 'Treasury management, structured finance, and Afro-Asia & SOE trade desks.',
        targetSection: 'services',
        highlights: ['Cash management & payroll sweeps', 'Custodial & escrow services', 'FX hedging & liquidity solutions'],
      },
    ],
  },
  {
    id: 'trades-payments',
    label: 'Trades & Payments',
    targetSection: 'services',
    subItems: [
      {
        id: 'trade-finance',
        label: 'Letters of Credit & Bills for Collection',
        summary: 'Import and export trade facilitation backed by global correspondent banking.',
        targetSection: 'services',
        highlights: ['Confirmed Letters of Credit', 'Bills for Collection', 'Bank Guarantees & Bid Bonds'],
      },
      {
        id: 'epay-papss',
        label: 'GCB ePay & PAPSS Cross-Border',
        summary: 'Customs duty collection portal and instant Pan-African local currency settlements.',
        targetSection: 'services',
        highlights: ['ICUMS Customs Duty settlement', 'PAPSS instant African transfers', 'GRA tax & statutory payments'],
      },
    ],
  },
  {
    id: 'news',
    label: 'News',
    targetSection: 'news',
  },
  {
    id: 'g-money',
    label: 'G-Money',
    targetSection: 'app-download',
  },
  {
    id: 'internet-banking',
    label: 'Internet Banking',
    highlighted: true,
    targetSection: 'ebanking',
    subItems: [
      {
        id: 'retail-ib',
        label: 'Personal Internet Banking Overview',
        summary: 'Manage balances, standing orders, utility bills, and local/SWIFT transfers 24/7.',
        targetSection: 'ebanking',
        highlights: ['Real-time statement downloads', 'Multi-factor token security', 'Chequebook & stop-cheque requests'],
      },
      {
        id: 'corporate-ib',
        label: 'Corporate Internet Banking Overview',
        summary: 'Maker-checker approval workflows, bulk vendor payroll, and statutory schedules.',
        targetSection: 'ebanking',
        highlights: ['Role-based multi-signatory matrix', 'Bulk ACH & GhIPSS Instant Pay', 'Audit trail & ERP reconciliation'],
      },
      {
        id: 'epay-portal',
        label: 'GCB ePay Portal Guide',
        summary: 'Streamlined customs duty, port charges, and institutional fee processing.',
        targetSection: 'ebanking',
        highlights: ['Instant receipt verification', '24/7 online clearing', 'Supported across all 185+ branches'],
      },
    ],
  },
];

export const TOP_MENU_ITEMS: TopMenuItem[] = [
  {
    id: 'gcb-capital',
    label: 'GCB Capital',
    targetSection: 'services',
    summary: 'Investment banking, wealth management, and treasury advisory subsidiary of GCB Bank PLC.',
    details: [
      'Fixed income & money market fund management',
      'Corporate finance & capital raising advisory',
      'Institutional & high-net-worth portfolio solutions',
    ],
  },
  {
    id: 'about-gcb',
    label: 'About GCB',
    targetSection: 'news',
    summary: 'Established in 1953, GCB Bank PLC is Ghana’s largest indigenous bank serving communities nationwide.',
    details: [
      'Over 185 branches across all 16 regions of Ghana',
      'Listed on the Ghana Stock Exchange (GSE: GCB)',
      'Recognized leader in digital inclusion and trade finance',
    ],
  },
  {
    id: 'board-members',
    label: 'Board Members',
    targetSection: 'news',
    summary: 'Led by Managing Director Farihan Alhassan and an experienced Board of Directors.',
    details: [
      'Farihan Alhassan — Managing Director, GCB Bank PLC',
      'Strong corporate governance & risk oversight committees',
      'Focused on digital transformation and SME growth',
    ],
  },
  {
    id: 'downloads',
    label: 'Downloads',
    targetSection: 'downloads',
    summary: 'Access official mobile apps, tariff guides, account opening forms, and annual reports.',
    details: [
      'GCB Mobile App (Android & iOS)',
      'G-Money Digital Wallet App',
      '2026 Tariff Guide & Personal Account Forms',
    ],
  },
  {
    id: 'customer-experience',
    label: 'Customer Experience',
    targetSection: 'branches',
    summary: 'Dedicated 24/7 contact centre, service charter, and multi-channel feedback desk.',
    details: [
      'Toll-Free: 0800 422 422',
      'Standard banking hours: Mon – Fri, 8:30 am – 4:00 pm',
      'Whistleblower & dispute resolution desk',
    ],
  },
  {
    id: 'branch-contacts',
    label: 'Branch Contacts',
    targetSection: 'branches',
    summary: 'Find branch locations, SWIFT code (GHCBGHAC), and direct branch telephone lines.',
    details: [
      'Head Office: Thorpe Road, High Street, Accra',
      'Nationwide network spanning every regional capital',
      'Weekend-open mall & airport service points',
    ],
  },
  {
    id: 'money-transfer',
    label: 'Money Transfer',
    targetSection: 'services',
    summary: 'Receive funds from around the globe directly into your GCB account or G-Money wallet.',
    details: [
      'Western Union, MoneyGram, Ria, WorldRemit & Remitly',
      'Instant credit to GCB accounts or cash pickup',
      'PAPSS cross-border African remittances',
    ],
  },
  {
    id: 'link-ghana-card',
    label: 'Link Your Ghana Card',
    targetSection: 'news',
    summary: 'Comply with Bank of Ghana directives by linking your NIA Ghana Card seamlessly.',
    details: [
      'Verify via the GCB Mobile App self-service menu',
      'Quick biometric update at any GCB branch',
      'Required for uninterrupted digital and teller transactions',
    ],
  },
  {
    id: 'our-atms',
    label: 'Our ATMs',
    targetSection: 'branches',
    summary: 'Over 340+ ATMs nationwide supporting cash withdrawal, cardless G-Money cash-out, and deposits.',
    details: [
      '24/7 Visa, Mastercard & Gh-link acceptance',
      'Intelligent Cash Deposit ATMs at key hubs',
      'Cardless cash-out via G-Money token',
    ],
  },
  {
    id: 'amber-club',
    label: 'Amber Club',
    targetSection: 'services',
    summary: 'Invitation-only relationship and lifestyle programme for GCB’s most valued clients.',
    details: [
      'Dedicated private relationship managers',
      'Priority lounge & expedited branch access',
      'Curated hospitality, travel & wealth privileges',
    ],
  },
];

export const HERO_SLIDES: HeroSlide[] = [
  {
    id: 'one-digital-home',
    eyebrow: 'GCB Bank PLC · Your Bank for Life',
    headline: 'One bank, one online address, one digital home',
    subheadline:
      'Access personal accounts, corporate trade services, G-Money, and nationwide branch support from one unified platform.',
    addressBadge: 'www.gcb.com.gh',
    footnote: 'Please update your bookmarks',
    ctaLabel: 'Download Mobile App',
    ctaTarget: 'app-download',
    accentTheme: 'gold',
  },
  {
    id: 'mobile-app-launch',
    eyebrow: 'GCB Mobile App · Android & iOS',
    headline: 'Bank smart from your phone, anywhere in Ghana',
    subheadline:
      'Open an instant account, buy ECG prepaid tokens, control your cards, and send instant transfers with biometric security.',
    addressBadge: 'Google Play & App Store',
    footnote: 'Also available via *422# USSD',
    ctaLabel: 'Get the App Now',
    ctaTarget: 'app-download',
    accentTheme: 'charcoal',
  },
  {
    id: 'remittance-and-trade',
    eyebrow: 'Remittances & Save at Home',
    headline: 'Receive global transfers and grow savings locally',
    subheadline:
      'Instant inward remittances via Western Union, MoneyGram, Ria, and PAPSS paired with Link2Home diaspora savings.',
    addressBadge: '185+ Branches Nationwide',
    footnote: 'SWIFT: GHCBGHAC',
    ctaLabel: 'Explore Services',
    ctaTarget: 'services',
    accentTheme: 'amber',
  },
];

export const SERVICE_TILES: ServiceTile[] = [
  {
    id: 'money-transfer',
    title: 'Money Transfer',
    category: 'Global Remittances',
    description: 'Receive funds from around the globe directly into your GCB account, G-Money wallet, or cash pickup.',
    ctaLabel: 'Try Web Transfers',
    targetSection: 'web-transactions',
    features: ['Western Union & MoneyGram', 'Ria & WorldRemit', 'PAPSS Cross-Border'],
  },
  {
    id: 'ebanking',
    title: 'eBanking',
    category: '24/7 Digital Channels',
    description: 'Bank smart with our digital services including Internet Banking, GCB Mobile App, GCB-Pay, and *422#.',
    ctaLabel: 'Explore Digital Channels',
    targetSection: 'ebanking',
    features: ['GCB Mobile App', 'Personal & Corporate IB', 'GCB ePay Customs Portal'],
  },
  {
    id: 'save-at-home',
    title: 'Save at home',
    category: 'Personal & Diaspora Savings',
    description: 'Build lasting wealth with Flexsave, Standard Savings, and Link2Home accounts designed for home and abroad.',
    ctaLabel: 'Compare Accounts',
    targetSection: 'downloads',
    features: ['Link2Home Diaspora Account', 'High-Yield Term Deposits', 'Goal-Based Flexsave'],
  },
  {
    id: 'gcb-app-tile',
    title: 'GCB Mobile App',
    category: 'Official App Download',
    description: 'Download the official GCB Mobile App on Google Play or Apple App Store for instant banking on the go.',
    ctaLabel: 'Download App',
    targetSection: 'app-download',
    features: ['Biometric Face ID & Fingerprint', 'ECG Prepaid & Utility Bills', 'Virtual Card Issuance'],
  },
];

export const NEWS_ITEMS: NewsArticle[] = [
  {
    id: 'revision-of-fees-2026',
    category: 'News · Official Customer Notice',
    date: 'October 2026',
    title: 'Revision of Fees for Selected Banking Services - October 2026',
    excerpt:
      'We wish to inform you of a revision to the charges for selected banking services, following adjustments to processing fees by the Ghana Interbank Payment and Settlement Systems (GhIPSS).',
    featured: true,
    body: [
      'Dear Cherished Customer,',
      'We wish to inform you of a revision to the charges for selected banking services, following adjustments to processing fees by the Ghana Interbank Payment and Settlement Systems (GhIPSS).',
      'Additionally, withdrawals made with cards issued by other banks at GCB ATMs will attract a charge of GH¢40, revised from GH¢8. A GhIPSS processing charge of GH¢0.30 will also apply to relevant transactions.',
      'We encourage customers to take advantage of GCB Mobile App, Internet Banking, and G-Money digital channels for seamless, cost-effective transactions.',
    ],
    feeTable: [
      {
        service: 'Cheque Clearing Express',
        previousFee: 'GH¢60',
        revisedFee: 'GH¢80',
        effectiveNote: 'Express same-day clearing',
      },
      {
        service: 'ATM Cash Withdrawal (On-Us / Standard)',
        previousFee: 'GH¢10',
        revisedFee: 'GH¢13',
        effectiveNote: 'Selected card tiers',
      },
      {
        service: 'Other-Bank Card Withdrawal at GCB ATMs',
        previousFee: 'GH¢8',
        revisedFee: 'GH¢40',
        effectiveNote: 'GhIPSS off-us tariff',
      },
      {
        service: 'GhIPSS Processing Charge',
        previousFee: 'Standard',
        revisedFee: 'GH¢0.30',
        effectiveNote: 'Applicable interbank rails',
      },
    ],
  },
  {
    id: 'farihan-alhassan-md',
    category: 'Leadership & Strategy',
    date: 'September 2026',
    title: 'Farihan Alhassan — MD, GCB Bank PLC Drives Digital-First Expansion',
    excerpt:
      'Under the leadership of Managing Director Farihan Alhassan, GCB Bank PLC accelerates mobile banking adoption, SME credit access, and seamless cross-border payments.',
    body: [
      'GCB Bank PLC continues to strengthen its position as Ghana’s premier indigenous financial institution under Managing Director Farihan Alhassan.',
      'Key priorities include expanding instant digital onboarding through the GCB Mobile App, scaling G-Money interoperability across every district, and deepening trade corridors for Ghanaian SMEs.',
    ],
  },
  {
    id: 'reference-rate-update',
    category: 'Rates & Treasury',
    date: 'October 2026',
    title: 'Ghana Reference Rate (GRR) & Lending Transparency Notice',
    excerpt:
      'Review the latest Ghana Reference Rate benchmark guiding base lending facilities, SME working capital, and consumer loan pricing across all GCB branches.',
    body: [
      'In line with Bank of Ghana transparency guidelines, GCB Bank PLC publishes monthly Ghana Reference Rate (GRR) updates alongside risk-based credit margins.',
      'Customers seeking personal loans, mortgages, or SME asset financing can consult any branch relationship manager or request a personalized repayment schedule.',
    ],
  },
  {
    id: 'ghana-card-linkage',
    category: 'Compliance & Security',
    date: 'Ongoing Notice',
    title: 'Link Your Ghana Card for Uninterrupted Banking Access',
    excerpt:
      'Ensure your National Identification Authority (NIA) Ghana Card is linked to your GCB accounts and G-Money wallet via our mobile app or nearest branch.',
    body: [
      'Linking your Ghana Card protects your account identity and ensures uninterrupted access to Internet Banking, mobile transfers, ATM withdrawals, and teller services.',
      'Open the GCB Mobile App and select Self-Service → Update Ghana Card, or visit any of our 185+ branches with your physical card.',
    ],
  },
];

export const MOBILE_APPS: MobileAppInfo[] = [
  {
    id: 'gcb-mobile',
    name: 'GCB Mobile App',
    tagline: 'Full-service personal & digital banking in your pocket',
    description:
      'Open an instant account, manage debit and virtual cards, pay ECG prepaid & utility bills, send interbank or PAPSS cross-border transfers, and sign in securely with Face ID or Fingerprint.',
    ussdCode: '*422#',
    googlePlayUrl: 'https://play.google.com/store/apps/details?id=gcb.com.gh.gcbapp',
    appStoreUrl: 'https://apps.apple.com/gh/app/gcb-mobile-app/id6444342295',
    versionNote: 'Android 8.0+ · iOS 14.0+ · Free Official Download',
    capabilities: [
      'Instant account opening with Ghana Card verification',
      'Biometric login (Fingerprint & Face ID)',
      'ECG prepaid meter tokens, water & TV bill payments',
      'Local bank, MoMo, G-Money & PAPSS transfers',
      'Request, freeze & manage debit and virtual cards',
      'Term deposit booking with competitive yields',
    ],
  },
  {
    id: 'g-money',
    name: 'G-Money Wallet App',
    tagline: 'Bank-led mobile money across every network in Ghana',
    description:
      'Send money across all telco networks, cash in or out at any GCB ATM or G-Money agent, pay merchant QR codes, and access micro-savings without needing a traditional bank branch visit.',
    ussdCode: '*422#',
    googlePlayUrl: 'https://play.google.com/store/apps/details?id=com.gcb.gmoney',
    appStoreUrl: 'https://apps.apple.com/app/g-money-app/id1531393081',
    versionNote: 'Android & iOS · Telco-Independent Wallet',
    capabilities: [
      'Send & receive across MTN MoMo, Telecel Cash & AT Money',
      'Cardless cash-out at 340+ GCB ATMs nationwide',
      'Instant GCB bank account to G-Money wallet linking',
      'QR merchant payments & airtime top-ups',
      'Group susu & personal goal wallets',
      '24/7 USSD fallback on *422# without data',
    ],
  },
];

export const FX_RATES: FxRate[] = [
  { currency: 'US Dollar', code: 'USD', buying: 14.85, selling: 15.45 },
  { currency: 'British Pound', code: 'GBP', buying: 18.92, selling: 19.74 },
  { currency: 'Euro', code: 'EUR', buying: 16.05, selling: 16.72 },
  { currency: 'Canadian Dollar', code: 'CAD', buying: 10.62, selling: 11.18 },
];

export const BRANCH_DIRECTORY: BranchItem[] = [
  {
    id: 'high-street-hq',
    name: 'High Street Head Office & Main Branch',
    region: 'Greater Accra',
    city: 'Accra',
    address: 'Thorpe Road, High Street, Accra Central',
    hours: 'Mon – Fri · 8:30 am – 4:00 pm',
    hasAtm: true,
    atmNote: '24/7 Cash Deposit & Visa/Mastercard ATMs',
    phone: '+233 (0)30 266 4910',
  },
  {
    id: 'airport-city',
    name: 'Airport City & Liberation Road Branch',
    region: 'Greater Accra',
    city: 'Accra',
    address: 'Liberation Road, Airport Residential Area',
    hours: 'Mon – Fri · 8:30 am – 4:00 pm · Sat · 9:00 am – 1:00 pm',
    hasAtm: true,
    atmNote: '24/7 Multi-Currency & Cardless G-Money ATM',
    phone: '+233 (0)30 278 4412',
  },
  {
    id: 'tema-harbour',
    name: 'Tema Main & Customs ePay Hub',
    region: 'Greater Accra',
    city: 'Tema',
    address: 'Community 1, Harbour Road, Tema',
    hours: 'Mon – Fri · 8:30 am – 4:30 pm',
    hasAtm: true,
    atmNote: '24/7 Dual ATM Lobby',
    phone: '+233 (0)30 320 2761',
  },
  {
    id: 'kumasi-adum',
    name: 'Kumasi Main (Adum) Branch',
    region: 'Ashanti',
    city: 'Kumasi',
    address: 'Harper Road, Adum, Kumasi',
    hours: 'Mon – Fri · 8:30 am – 4:00 pm',
    hasAtm: true,
    atmNote: '24/7 Cash Deposit & Withdrawal Lobby',
    phone: '+233 (0)32 202 2541',
  },
  {
    id: 'takoradi-market',
    name: 'Takoradi Market Circle Branch',
    region: 'Western',
    city: 'Takoradi',
    address: 'Liberation Road, Market Circle, Takoradi',
    hours: 'Mon – Fri · 8:30 am – 4:00 pm',
    hasAtm: true,
    atmNote: '24/7 Visa, Gh-link & G-Money ATM',
    phone: '+233 (0)31 202 3108',
  },
  {
    id: 'tamale-main',
    name: 'Tamale Main Branch',
    region: 'Northern',
    city: 'Tamale',
    address: 'Rivoli Road, Central Business District, Tamale',
    hours: 'Mon – Fri · 8:30 am – 4:00 pm',
    hasAtm: true,
    atmNote: '24/7 Lobby ATMs',
    phone: '+233 (0)37 202 2488',
  },
];

export const DOWNLOAD_DOCUMENTS: DownloadableDocument[] = [
  {
    id: 'tariff-guide-2026',
    title: 'Personal & Business Tariff Guide (October 2026)',
    category: 'Tariffs & Fees',
    size: '420 KB · PDF',
    summary: 'Updated cheque clearing, ATM withdrawal, and GhIPSS interbank processing schedule.',
  },
  {
    id: 'account-opening-form',
    title: 'Individual & Link2Home Account Opening Checklist',
    category: 'Account Forms',
    size: '310 KB · PDF',
    summary: 'KYC checklist including Ghana Card requirements, proof of address, and digital onboarding steps.',
  },
  {
    id: 'trade-lc-application',
    title: 'Trade Finance & Letter of Credit Application Guide',
    category: 'Business & Trade',
    size: '540 KB · PDF',
    summary: 'Documentation checklist for import LCs, bills for collection, and GCB ePay customs settlements.',
  },
  {
    id: 'ebanking-terms',
    title: 'Electronic Banking & G-Money Terms and Conditions',
    category: 'Legal & Governance',
    size: '285 KB · PDF',
    summary: 'Security guidelines, transaction limits, and consumer protection standards for digital channels.',
  },
];
