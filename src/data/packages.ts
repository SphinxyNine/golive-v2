export interface PackageOffer {
  id: string;
  name: string;
  priceUsd: number;
  summary: string;
  timeline: string;
  keyInclusions: readonly string[];
  details: readonly string[];
  recommended: boolean;
}

export interface PackageCategory {
  id: string;
  label: string;
  inquiryAreas: readonly ('Branding' | 'Website')[];
  title: string;
  description: string;
  packages: readonly PackageOffer[];
}

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol',
  maximumFractionDigits: 0, minimumFractionDigits: 0,
});
export const formatPackagePrice = (amount: number) => usd.format(amount);

// Prices, scope, and estimates follow the original GoForward International Catalogue.
export const packageCategories: readonly PackageCategory[] = [
  {
    id: 'launch', label: 'Brand + Website', title: 'Business Launch Packages',
    inquiryAreas: ['Branding', 'Website'],
    description: 'For businesses that need a visual identity and a website built together.',
    packages: [
      {
        id: 'launch-start', name: 'Start', priceUsd: 1499, recommended: false,
        summary: 'For new businesses that need a professional identity and one page online.',
        timeline: '4–6 weeks',
        keyInclusions: ['Core visual identity and a mini brand guide', 'One-page website with up to 6 core sections', '2 Standard Launch Materials'],
        details: [
          'Brand discovery with a guided questionnaire, discovery session, audience discussion, and creative direction',
          '2 initial logo directions, a core logo suite, color palette, and typography',
          'Mini Brand Guide, approximately 4–6 pages',
          'Responsive one-page website with up to approximately 6 core sections',
          'One inquiry form, basic SEO metadata, analytics setup, and launch support',
          'Choice of 2 Standard Launch Materials',
          '7 calendar days of post-launch support for implementation issues within scope',
        ],
      },
      {
        id: 'launch-build', name: 'Build', priceUsd: 2999, recommended: true,
        summary: 'For growing businesses that need a complete visual identity and a multi-page website.',
        timeline: '6–8 weeks',
        keyInclusions: ['Complete visual identity and brand guidelines', 'Up to 5 core pages and 2 standard forms', '3 Launch Materials'],
        details: [
          'Brand discovery and creative direction with a light review of up to 3 competitors',
          'Complete visual identity with supporting graphics and basic imagery direction',
          'Brand Guidelines, approximately 10–15 pages',
          'Responsive business website with up to 5 core pages and 2 standard forms',
          'Technical SEO foundation, analytics, and Google Search Console setup where applicable',
          'Performance and responsive checks, plus website handover',
          'Choice of 3 Launch Materials, including up to 1 Bundled Application',
          '14 calendar days of post-launch support for implementation issues within scope',
        ],
      },
      {
        id: 'launch-complete', name: 'Complete', priceUsd: 5499, recommended: false,
        summary: 'For established businesses that need a fuller brand, website, and inquiry process.',
        timeline: '8–12 weeks',
        keyInclusions: ['Full visual brand system and 4 Launch Materials', 'Up to 8 core pages and 3 standard forms', 'One funnel with basic CRM and one workflow'],
        details: [
          'Extended brand discovery with up to 2 guided sessions and a light review of up to 5 competitors',
          'Complete visual brand system with expanded color, typography, graphics, iconography, and imagery direction',
          'Extended Brand Guidelines, approximately 20–30 pages',
          'Business website with up to 8 core pages and 3 standard forms',
          'Technical SEO foundation, analytics, and conversion tracking',
          'One lead-generation or booking funnel',
          'Basic CRM pipeline setup, lead routing, 1 standard workflow automation, and 1 standard supported integration',
          'Choice of 4 Launch Materials, including up to 2 Extended Applications',
          '14 calendar days of post-launch support for implementation issues within scope',
        ],
      },
    ],
  },
  {
    id: 'branding', label: 'Branding', title: 'Branding Packages',
    inquiryAreas: ['Branding'],
    description: 'For businesses that need a visual identity, from a core logo suite to a full brand system.',
    packages: [
      {
        id: 'branding-essentials', name: 'Brand Essentials', priceUsd: 399, recommended: false,
        summary: 'For new businesses that need the core pieces of a visual identity.',
        timeline: '2–3 weeks',
        keyInclusions: ['2 initial logo directions and a core logo suite', 'Color palette and typography', 'Mini Brand Guide, approximately 4–6 pages'],
        details: [
          'Brand discovery and creative direction',
          '2 initial logo directions and a core logo suite',
          'Color palette and typography',
          'Mini Brand Guide, approximately 4–6 pages',
          'Digital, print-ready, and editable logo files',
        ],
      },
      {
        id: 'branding-identity', name: 'Brand Identity', priceUsd: 599, recommended: true,
        summary: 'For growing businesses that need a consistent identity across customer touchpoints.',
        timeline: '3–5 weeks',
        keyInclusions: ['Complete logo suite and supporting graphics', 'Brand Guidelines, approximately 10–15 pages', '2 Standard Brand Applications'],
        details: [
          'Brand discovery and creative direction with a light competitor review and an audience summary',
          'Complete logo suite with expanded color, typography, and supporting graphics',
          'Brand Guidelines, approximately 10–15 pages',
          'Choice of 2 Standard Brand Applications',
          'Digital, print-ready, and editable files',
        ],
      },
      {
        id: 'branding-system', name: 'Brand System', priceUsd: 999, recommended: false,
        summary: 'For established businesses that need a brand system their team and partners can use.',
        timeline: '5–7 weeks',
        keyInclusions: ['Full visual system with voice and layout direction', 'Extended Brand Guidelines, approximately 20–30 pages', '2 Extended Brand Applications'],
        details: [
          'Extended brand discovery and creative direction with audience and competitor review',
          'Complete visual brand system with expanded colors, typography, graphics, iconography, and imagery',
          'Brand voice and layout direction',
          'Extended Brand Guidelines, approximately 20–30 pages',
          'Choice of 2 Extended Brand Applications',
          'Master files and brand handover',
        ],
      },
    ],
  },
  {
    id: 'websites', label: 'Websites', title: 'Website Development Packages',
    inquiryAreas: ['Website'],
    description: 'For businesses with a brand in place that need a website, with options for lead capture and booking.',
    packages: [
      {
        id: 'websites-essentials', name: 'Web Essentials', priceUsd: 799, recommended: false,
        summary: 'For small businesses and solo professionals that need a straightforward website.',
        timeline: '2–3 weeks',
        keyInclusions: ['Up to 3 website pages', '1 contact or inquiry form', 'Basic SEO and analytics setup'],
        details: [
          'Planning and responsive design and development for up to 3 website pages',
          '1 contact or inquiry form',
          'Basic SEO and analytics setup',
          'Domain configuration, DNS setup, and deployment',
          'Launch testing and website handover',
          '7 calendar days of post-launch support for implementation issues within scope',
        ],
      },
      {
        id: 'websites-business', name: 'Business Website', priceUsd: 1699, recommended: true,
        summary: 'For growing businesses that need more pages and clearer tracking.',
        timeline: '4–6 weeks',
        keyInclusions: ['Up to 6 pages and 2 standard forms', 'Technical SEO, analytics, and Search Console', '1 standard supported integration'],
        details: [
          'Website discovery and page planning',
          'Custom responsive design and development for up to 6 pages and 2 standard forms',
          'Technical SEO, analytics, and Google Search Console setup',
          '1 standard supported integration',
          'Domain configuration, DNS setup, deployment, and performance checks',
          '14 calendar days of post-launch support for implementation issues within scope',
        ],
      },
      {
        id: 'websites-connected', name: 'Connected Website', priceUsd: 3299, recommended: false,
        summary: 'For established businesses that need their site to capture and route inquiries.',
        timeline: '6–10 weeks',
        keyInclusions: ['Up to 8 pages and 3 standard forms', 'One lead-generation or booking funnel', 'Basic lead routing and one standard workflow'],
        details: [
          'Website and customer journey planning',
          'Custom responsive design and development for up to 8 pages and 3 standard forms',
          'One lead-generation or booking funnel',
          'Basic lead routing, 1 standard workflow automation, and 1 standard supported integration',
          'Technical SEO, analytics, deployment, an initial analytics overview, and website handover',
          '14 calendar days of post-launch support for implementation issues within scope',
        ],
      },
    ],
  },
];
