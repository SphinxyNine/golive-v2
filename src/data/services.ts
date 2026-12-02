/** Original illustration exports include their Figma shadow margins.
 * The visible 768 × 249 frame begins at (36, 34.7826) in the 840 × 361 SVG. */
export const serviceArtworkGeometry = {
  width: 840, height: 361,
  frameWidth: 768, frameHeight: 249,
  frameX: 36, frameY: 34.7826,
} as const;

export const services = [
  {
    id: 'branding', title: 'Branding',
    description: 'Give your business a clear and consistent look. We create logos, visual identities, and brand guidelines that help you present your business across different materials.',
    tags: ['Logo design', 'Visual identity', 'Brand guidelines'],
    illustration: '/assets/figma/services-branding.svg', illustrationNode: '33980:116',
    icon: '/assets/figma/services-branding-icon.svg', iconNode: '33821:16',
  },
  {
    id: 'websites', title: 'Websites',
    description: 'Give customers a place to learn about your business and get in touch. We design and build websites that are easy to navigate and work across desktop and mobile devices.',
    tags: ['Business websites', 'Landing pages', 'Website redesign'],
    illustration: '/assets/figma/services-websites.svg', illustrationNode: '33980:393',
    icon: '/assets/figma/services-websites-icon.svg', iconNode: '33980:261',
  },
  {
    id: 'funnels-and-digital-systems', title: 'Funnels and Digital Systems',
    description: 'Make it easier to collect inquiries, organize customer details, and manage routine tasks. We build inquiry and booking funnels, and set up chatbots, CRM tools, and automations based on your workflow.',
    tags: ['CRM setup', 'Chatbots', 'Automation'],
    illustration: '/assets/figma/services-digital-systems.svg', illustrationNode: '33980:428',
    icon: '/assets/figma/services-digital-systems-icon.svg', iconNode: '33980:280',
  },
  {
    id: 'creative-design', title: 'Creative Design',
    description: 'Get consistent designs for the materials your business uses. We create social media graphics, presentations, flyers, posters, and other digital or print layouts.',
    tags: ['Social media design', 'Presentations', 'Print materials'],
    illustration: '/assets/figma/services-creative-design.svg', illustrationNode: '33980:463',
    icon: '/assets/figma/services-creative-design-icon.svg', iconNode: '33980:335',
  },
] as const;
