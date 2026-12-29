import type {PortfolioProject} from './portfolio';

// Keep shared URLs independent of carousel position and changing display names.
const originals:Record<string,string>={
  'amar-salon':'amar-salon', 'victory-day':'sinodtech',
  'probin-logo':'probin-nibash', 'health-chain-logo':'health-chain'
};
const named:Record<string,string>={
  'adonia':'adonia', 'introducing dotlatex':'dotlatex',
  'shahin architects ltd.':'shahin-architects', 'building care development ltd.':'building-care'
};

export function projectSlug(p:PortfolioProject){
  const name=p.name.trim().toLowerCase();
  if(Object.hasOwn(originals,p.illustration))return originals[p.illustration];
  if(Object.hasOwn(named,name))return named[name];
  return '';
}

export function projectPath(p:PortfolioProject){
  const slug=projectSlug(p);
  return slug && import.meta.env.PROD ? './projects/'+slug+'/' :
    slug ? './?project='+slug : './?work='+encodeURIComponent(p.name);
}

export function resolveProject(projects:PortfolioProject[],slug:string,name:string){
  return projects.find(p=>p.visible && (slug?projectSlug(p)===slug:!!name&&p.name===name));
}
