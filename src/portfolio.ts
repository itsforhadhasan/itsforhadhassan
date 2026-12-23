export type PortfolioProject = {
  name: string;
  description: string;
  technologies: readonly string[];
  href: string;
  linkText: string;
  illustration: 'probin-logo' | 'health-chain-logo' | 'victory-day' | 'amar-salon';
  category: string;
};

export const projects = [
  {
    name: 'Amar Salon ERP',
    category: 'Social media design',
    description: 'I designed five product posts and five memes for Amar Salon’s Facebook page. A barber carrying a giant receipt shows how the software cuts paperwork. A Bangla joke asks why anyone still flips through a notebook to find a booking.',
    technologies: ['Social media design', 'Copywriting', 'Meme marketing'],
    href: './amar-salon/',
    linkText: 'View all 10 posts',
    illustration: 'amar-salon',
  },
  {
    name: 'Victory Day 2026 for SinodTech',
    category: 'Social media video',
    description: 'I created a Facebook reel for Bangladesh’s Victory Day. A red circle becomes the backdrop for the National Martyrs’ Memorial as its green lines rise into view.',
    technologies: ['Motion graphics', 'Google Antigravity', 'CapCut'],
    href: 'https://www.facebook.com/reel/1452064597074810',
    linkText: 'Watch on Facebook',
    illustration: 'victory-day',
  },
  {
    name: 'PROBIN NIBASH',
    category: 'Mobile interface design',
    description: 'I designed more than 30 mobile screens for elderly care home administrators. The app covers resident records, meals, finances, health records, appointments, and donations, including payment flows for cards and mobile banking.',
    technologies: ['Figma', 'UI/UX design', 'User flows'],
    href: 'https://www.figma.com/design/mGKXiMinf3GuMY40j38fJ4/oldage_caregiver?node-id=626-275',
    linkText: 'View Figma design',
    illustration: 'probin-logo',
  },
  {
    name: 'Health Chain',
    category: 'Healthcare application',
    description: 'I developed a JavaFX healthcare portal with dashboards for administrators, hospitals, doctors, and patients. It includes appointment booking, email verification, and chat support.',
    technologies: ['Java', 'JavaFX', 'MySQL', 'Maven'],
    href: 'https://github.com/itsforhadhasan/Health-Chain',
    linkText: 'View source on GitHub',
    illustration: 'health-chain-logo',
  },
] satisfies readonly PortfolioProject[];

export const contacts = [
  { label: 'Email', href: 'mailto:forhadhasan3344@gmail.com' },
  { label: 'Call 01886929175', href: 'tel:+8801886929175' },
  { label: 'WhatsApp 01776329173', href: 'https://wa.me/8801776329173' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/forhad-hassan-a2991a229/' },
  { label: 'GitHub', href: 'https://github.com/itsforhadhasan' },
  { label: 'Facebook', href: 'https://www.facebook.com/forhad.Nosa' },
] as const;

export const skillGroups = [
  {
    name: 'Digital marketing & branding',
    skills: 'Digital marketing, branding, SEO, answer engine optimization (AEO), generative engine optimization (GEO), Google AI Overview optimization, Meta Ads, Google Ads, and email marketing.',
  },
  {
    name: 'AI, web & deployment',
    skills: 'AI prompt engineering, AI-assisted software development, HTML, CSS, PHP, SQL, JavaScript, TypeScript, React, Tailwind CSS, website and software deployment, and cPanel management.',
  },
  {
    name: 'Design',
    skills: 'Foundational UI/UX design, Figma, wireframing, and prototyping.',
  },
  {
    name: 'Sales & research',
    skills: 'Client acquisition, B2B sales, relationship management, market analysis, market research, negotiation, networking, problem-solving, and time management.',
  },
] as const;
