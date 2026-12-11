export type PortfolioProject = {
  name: string;
  description: string;
  technologies: readonly string[];
  href: string;
  linkText: string;
  illustration: 'probin-logo' | 'health-chain-logo';
};

export const projects = [
  {
    name: 'PROBIN NIBASH',
    description: 'I designed more than 30 mobile screens for elderly care home administrators. The app covers resident records, meals, finances, health records, appointments, and donations, including payment flows for cards and mobile banking.',
    technologies: ['Figma', 'UI/UX design', 'User flows'],
    href: 'https://www.figma.com/design/mGKXiMinf3GuMY40j38fJ4/oldage_caregiver?node-id=626-275',
    linkText: 'View Figma design',
    illustration: 'probin-logo',
  },
  {
    name: 'Health Chain',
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
