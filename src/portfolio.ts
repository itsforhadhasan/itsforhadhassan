import content from './content.json';

export type PortfolioProject = Omit<(typeof content.projects)[number], 'images'> & { images: string[] };
export type Portfolio = Omit<typeof content, 'projects'> & { projects: PortfolioProject[] };
export const initial: Portfolio = content;
export const offline = typeof location !== 'undefined' && (location.protocol === 'file:' ||
  (location.href === 'about:srcdoc' && document.baseURI.startsWith('file:')));
export const media = (id: string) => offline && id.startsWith('blob:') ? id : './api/media/' + id;
export const formatTime = (n: number) => {
  if (!Number.isFinite(n) || n < 0) return '–:––';
  const seconds = Math.round(n);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
export const salonKeys = ['p01','p02','p03','p04','p05','m01','m02','m03','m04','m05'];
export const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
