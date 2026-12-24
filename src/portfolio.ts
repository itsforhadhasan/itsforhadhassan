import content from './content.json';

export type PortfolioProject = Omit<(typeof content.projects)[number], 'images'> & { images: string[] };
export type Portfolio = Omit<typeof content, 'projects'> & { projects: PortfolioProject[] };
export const initial: Portfolio = content;
export const media = (id: string) => './api/media/' + id;
export const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
