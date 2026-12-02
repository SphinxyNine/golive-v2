export interface WhyBenefit {
  id: string;
  title: string;
  description: string;
  image?: {
    src: string;
    alt: string;
    width: number;
    height: number;
    /** Optional Figma geometry for an uncropped export. Omit for pre-cropped images. */
    crop?: {
      x: number;
      y: number;
      width: number;
      height: number;
      frameWidth: number;
      frameHeight: number;
    };
  };
}

export const whyBenefits: readonly WhyBenefit[] = [
  {
    id: 'clear-explanations',
    title: 'Clear explanations',
    description: "You don't need to know design or technical terms to work with us. We'll explain your options and help you understand the decisions involved in your project.",
    image: {
      src: '/export-image/why-clear-explanations.png',
      alt: 'Two people discussing notes beside a laptop.',
      width: 735,
      height: 495,
    },
  },
  {
    id: 'organized-process',
    title: 'An organized process',
    description: 'We break the project into clear steps, agree on what’s included, and keep you updated so you know what’s happening and what comes next.',
    image: {
      src: '/export-image/why-organized-process.png',
      alt: 'Person working on a laptop at a table.',
      width: 735,
      height: 495,
    },
  },
  {
    id: 'practical-recommendations',
    title: 'Practical recommendations',
    description: 'We recommend what fits your goals, budget, and current setup. We’ll explain the options and help you choose the services or tools your business needs.',
    image: {
      src: '/export-image/why-practical-recommendations.png',
      alt: 'Person writing on sticky notes during a planning session.',
      width: 735,
      height: 495,
    },
  },
];
