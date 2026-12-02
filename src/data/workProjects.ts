interface WorkLayer {
  images: readonly string[];
  // x, y, width and height in the 582 × 409.28 px Figma media frame.
  rect: readonly [number, number, number, number];
  frame?: 'screen' | 'inset-screen';
}

export interface WorkProject {
  id: string;
  title: string;
  category: string;
  description: string;
  slides: readonly {
    alt: string;
    background?: string;
    layers: readonly WorkLayer[];
  }[];
}

export const workProjects: readonly WorkProject[] = [
  {
    id: 'guesthouse-coffee',
    title: 'Guesthouse Coffee',
    category: 'Branding & Identity',
    description: 'Guest House Coffee needed a distinct identity in a competitive market. We created a consistent brand across its logo, menus, and promotional materials, helping it stand out and establish a recognizable presence online and at pop-up events.',
    slides: [
      { alt: 'Brand guidelines and printed designs arranged on a warm brown surface.', layers: [{ images: ['ac379'], rect: [-44, -19, 670, 447] }] },
      { alt: 'Guesthouse Coffee stationery, menu cards, and branded mugs.', layers: [{ images: ['857c5'], rect: [-59, -40, 700, 525] }] },
      { alt: 'A Guesthouse Coffee outdoor banner on a city wall.', layers: [{ images: ['3338f'], rect: [-45, -19, 671, 447] }] },
      { alt: 'A Guesthouse Coffee menu on an easel outside.', layers: [{ images: ['67db4'], rect: [-74, -59, 730, 487] }] },
      { alt: 'Guesthouse Coffee promotional material on phones and print mockups.', background: '#e6a93a', layers: [{ images: ['d1537'], rect: [-109, -19, 800, 467] }] },
    ],
  },
  {
    id: 'airbridge-freight',
    title: 'Airbridge Freight',
    category: 'Website Design & Development',
    description: 'Airbridge Freight needed a clearer way to present its logistics services online. We developed a clean, organized website that makes it easier for potential customers to explore its services, understand what the company offers, and get in touch.',
    slides: [
      { alt: 'The Airbridge Freight homepage on a laptop.', layers: [{ images: ['9fb62'], rect: [-15, 0, 612, 409] }] },
      { alt: 'A hand holding a phone displaying the Airbridge Freight site against an orange background.', layers: [{ images: ['174e8'], rect: [-173, -144, 785, 654] }] },
      {
        alt: 'Overlapping Airbridge Freight service and cargo inquiry pages on an orange background.',
        background: '#f99e3d',
        layers: [
          { images: ['268b2', '0f9a8'], rect: [20, 20, 449, 276], frame: 'screen' },
          { images: ['bab31'], rect: [167, 207, 394.213, 182], frame: 'inset-screen' },
        ],
      },
      {
        alt: 'The Airbridge Freight About page over a photograph of industrial cargo cranes.',
        layers: [
          { images: ['f111c'], rect: [-84, -45, 750, 500] },
          { images: ['86179'], rect: [66, 67, 449, 276], frame: 'screen' },
        ],
      },
      { alt: 'Multiple Airbridge Freight pages shown on a grid of phones.', background: '#f7e8dd', layers: [{ images: ['e253c'], rect: [-15, 0, 612, 409] }] },
    ],
  },
];
