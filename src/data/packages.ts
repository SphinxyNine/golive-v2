export interface PackageOffer {
  id: string;
  name: string;
  priceUsd: number;
  summary: string;
  keyInclusions: readonly string[];
  details: readonly string[];
  exclusions: readonly string[];
  recommended: boolean;
  provisional: boolean;
}

export interface PackageCategory {
  id: string;
  label: string;
  title: string;
  description: string;
  reviewStatus: 'proposed' | 'pending-partner-review';
  packages: readonly PackageOffer[];
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0, minimumFractionDigits: 0,
});
export const formatPackagePrice = (amount: number) => usd.format(amount);

// Technical USD rates follow the November 2026 pricing workbook.
// Bundle and branding rates are GoLive proposals. Branding awaits partner review.
export const packageCategories: readonly PackageCategory[] = [
  {
    id: 'launch', label: 'Brand + Website', title: 'Business Launch Packages',
    description: 'Build your brand and website together. These packages combine visual identity and website development in one coordinated project.',
    reviewStatus: 'proposed',
    packages: [
      {
        id: 'launch-start', name: 'Start', priceUsd: 1500, recommended: false, provisional: false,
        summary: 'For new businesses that need a clear visual identity and a focused one-page website.',
        keyInclusions: ['Core visual identity with 2 initial logo directions', 'One-page website with up to 6 sections and one inquiry form', 'Mini Brand Guide, approximately 4–6 pages'],
        details: ['Brand discovery and 2 initial logo directions, with one direction developed for approval', 'Primary logo, supporting variations, color palette, and typography', 'Mini Brand Guide, approximately 4–6 pages', 'Responsive one-page business website with up to 6 standard sections', 'One standard inquiry form', 'Basic SEO titles and descriptions', 'Two consolidated revision rounds within the agreed direction', 'Launch checks, deployment, and handover'],
        exclusions: ['Additional website pages, CRM setup, and automation', 'Original copywriting, photography, and print production'],
      },
      {
        id: 'launch-build', name: 'Build', priceUsd: 2700, recommended: true, provisional: false,
        summary: 'For growing businesses that need a complete visual identity and a multi-page business website.',
        keyInclusions: ['Complete visual identity with supporting graphics', 'Brand Guidelines, approximately 10–15 pages', 'Up to 5 website pages, 2 forms, and 3 defined launch materials'],
        details: ['Brand discovery and light review of up to 3 competitors', 'Complete visual identity with supporting graphics', 'Brand Guidelines, approximately 10–15 pages', 'Basic imagery direction', 'Responsive business website with up to 5 core pages', 'Up to 2 standard inquiry forms', 'Technical SEO foundation and analytics setup', 'Google Search Console connection, where applicable', 'Choice of 3 defined launch materials, including up to 1 bundled application', 'Two consolidated revision rounds within the agreed direction', 'Performance and responsive checks, deployment, and handover'],
        exclusions: ['CRM setup, automated follow-up, and custom integrations', 'Additional pages, ongoing content, and campaign management'],
      },
      {
        id: 'launch-complete', name: 'Complete', priceUsd: 4700, recommended: false, provisional: false,
        summary: 'For established businesses that need an extended brand system, a larger website, and a clear inquiry or booking journey.',
        keyInclusions: ['Extended visual identity and brand guidelines', 'Up to 8 website pages and 3 standard forms', 'One agreed lead-generation or booking funnel'],
        details: ['Brand discovery and a complete visual identity with supporting graphics', 'Extended brand guidelines covering the agreed visual system and applications', 'Responsive business website with up to 8 core pages', 'Up to 3 standard inquiry or booking forms', 'One lead-generation or booking funnel, with its steps and booking method agreed in the proposal', 'Basic SEO, analytics connection, and form-conversion tracking', 'Two consolidated revision rounds within the agreed direction', 'Launch testing, deployment, documentation, and handover'],
        exclusions: ['CRM configuration, workflow automation, and advanced reporting', 'Custom booking software, payment systems, and custom APIs'],
      },
    ],
  },
  {
    id: 'branding', label: 'Branding', title: 'Branding Packages',
    description: 'Give your business a consistent visual identity, from the essential logo system to guidelines and launch templates.',
    reviewStatus: 'pending-partner-review',
    packages: [
      {
        id: 'branding-essentials', name: 'Brand Essentials', priceUsd: 750, recommended: false, provisional: true,
        summary: 'For new businesses that need a practical logo system and a clear visual starting point.',
        keyInclusions: ['2 logo directions, with one approved direction', 'Logo variations, colors, and typography', 'Mini brand guide, approximately 4–6 pages'],
        details: ['A focused brand discovery brief and visual direction', '2 initial logo directions, with one direction developed for approval', 'Primary logo and supporting variations', 'Color palette and typography recommendations', 'Mini brand guide, approximately 4–6 pages', 'Two consolidated revision rounds within the agreed direction', 'Final logo exports for agreed print and digital uses'],
        exclusions: ['Naming, trademark registration, and full brand strategy', 'Website development, packaging, and additional launch templates'],
      },
      {
        id: 'branding-identity', name: 'Brand Identity', priceUsd: 1100, recommended: true, provisional: true,
        summary: 'For businesses that need a complete identity and ready-to-use materials for a consistent launch.',
        keyInclusions: ['Logo suite and supporting brand graphics', 'Brand guidelines, approximately 10–15 pages', '3 standard launch templates'],
        details: ['Brand discovery and agreed visual direction', 'Primary logo, supporting logo variations, and brand mark', 'Color and typography system with supporting graphics', 'Brand guidelines, approximately 10–15 pages', '3 standard launch templates, with formats and sizes agreed before work begins', 'Two consolidated revision rounds within the agreed direction', 'Final logo exports and editable files for the agreed templates'],
        exclusions: ['Naming, trademark registration, and full brand strategy', 'Website development, complex packaging, and print production'],
      },
      {
        id: 'branding-system', name: 'Brand System', priceUsd: 1700, recommended: false, provisional: true,
        summary: 'For established businesses that need an expanded identity system across more customer touchpoints.',
        keyInclusions: ['Expanded visual identity and application rules', 'Brand guidelines up to 20 pages', '6 standard launch templates'],
        details: ['Brand discovery and light competitor review', 'Primary and supporting logos with an agreed brand mark', 'Color, typography, and supporting visual elements', 'Expanded brand guidelines up to 20 pages', 'Usage examples for the agreed digital and print applications', '6 standard launch templates, with formats and sizes agreed before work begins', 'Two consolidated revision rounds within the agreed direction', 'Final identity exports, agreed editable template files, and handover'],
        exclusions: ['Naming, trademark registration, and extensive market research', 'Website development, complex packaging, and print production'],
      },
    ],
  },
  {
    id: 'websites', label: 'Websites', title: 'Websites & Digital Systems',
    description: 'Start with a focused website, or connect your website, lead capture, CRM, and follow-up as your business needs grow.',
    reviewStatus: 'proposed',
    packages: [
      {
        id: 'websites-landing', name: 'Landing Page', priceUsd: 850, recommended: false, provisional: false,
        summary: 'For a business, product, service, or campaign that needs one focused online page.',
        keyInclusions: ['One responsive page with up to 10 standard sections', 'One inquiry form and basic SEO metadata', 'Deployment and 2 revision rounds'],
        details: ['Responsive design and development for one page with up to 10 standard sections', 'One standard inquiry form', 'Basic SEO titles and descriptions', 'Mobile and launch checks', 'Two consolidated revision rounds', 'Deployment of the agreed website'],
        exclusions: ['CRM setup, automation, and advanced integrations', 'Additional pages, original copywriting, and campaign management'],
      },
      {
        id: 'websites-launch', name: 'Website Launch', priceUsd: 1800, recommended: false, provisional: false,
        summary: 'For businesses that need a professional multi-page website where customers can learn more and make inquiries.',
        keyInclusions: ['Up to 5 standard website pages', 'One inquiry form, basic SEO, and GA4 connection', 'Deployment, revisions, and handover'],
        details: ['Responsive design and development for up to 5 standard pages', 'One standard inquiry form', 'Basic SEO titles and descriptions', 'GA4 connection', 'Two consolidated revision rounds', 'Responsive and launch checks', 'Deployment and website handover'],
        exclusions: ['CMS functionality, booking systems, and complex integrations', 'Content migration, CRM setup, and automation'],
      },
      {
        id: 'websites-lead-capture', name: 'Lead Capture Starter', priceUsd: 1600, recommended: false, provisional: false,
        summary: 'For consultants and service businesses taking their first step toward collecting and organizing leads.',
        keyInclusions: ['Landing page, confirmation page, and one lead form', 'One CRM pipeline with up to 8 stages', 'One basic workflow and form-conversion tracking'],
        details: ['One landing page and one confirmation page', 'One standard lead form', 'One CRM pipeline with up to 8 stages', 'One basic notification or confirmation workflow with up to 5 actions and 1 conditional branch', 'Basic form-conversion tracking', 'Testing, documentation, and handover'],
        exclusions: ['Complex nurture sequences, advanced reporting, and multiple integrations', 'Campaign management and data migration'],
      },
      {
        id: 'websites-lead-generation', name: 'Lead Generation System', priceUsd: 2900, recommended: true, provisional: false,
        summary: 'For businesses actively generating inquiries that need connected lead management, follow-up, and tracking.',
        keyInclusions: ['Up to 3 funnel pages and one CRM pipeline', '2 basic workflows and up to 8 tracking events', 'Basic reporting dashboard and handover'],
        details: ['Up to 3 connected funnel pages and one standard lead form', 'One CRM pipeline with up to 8 stages', 'Two basic workflows, each with up to 5 actions and 1 conditional branch', 'Lead notifications and basic follow-up', 'GA4/GTM tracking with up to 8 defined events', 'One reporting dashboard with up to 10 widgets', 'Testing and documentation', 'A 90-minute handover session'],
        exclusions: ['Advanced nurture sequences, custom APIs, and data migrations', 'Advertising and campaign management'],
      },
      {
        id: 'websites-digital-launch', name: 'Digital Launch System', priceUsd: 5000, recommended: false, provisional: false,
        summary: 'For businesses building or rebuilding their website and lead-management process as one connected system.',
        keyInclusions: ['Up to 5 website pages plus 3 funnel steps', 'One CRM pipeline and up to 3 basic workflows', 'One standard integration, analytics, and handover'],
        details: ['Responsive website with up to 5 standard pages', 'One lead-generation funnel with up to 3 steps', 'One CRM pipeline with up to 8 stages', 'Up to 3 basic workflows, each with up to 5 actions and 1 conditional branch', 'One standard integration, with the supported platform pair agreed in the proposal', 'Analytics tracking with up to 8 defined events', 'One reporting dashboard with up to 10 widgets', 'Launch testing, documentation, and handover'],
        exclusions: ['Custom APIs, extensive migration, and advanced software development', 'Advertising and ongoing campaign management'],
      },
    ],
  },
];

export const provisionalPricingNote = 'Proposed starting packages. Final scope and quote confirmed after consultation.';
export const sharedPricingNote = 'Prices are starting rates for the listed scope. Hosting, subscriptions, paid licenses, and additional scope are quoted separately. Brand identity work is included only where listed in Brand + Website and Branding packages.';
