import content from './content.json';

export type Folder='images'|'videos'|'audio';
export type WorkRef={
  kind:'post'|'image'|'video'|'link';
  index:number;
  folder:Folder;
  category:string;
};
export type WorkLibrary={
  images:string[]|null;
  videos:string[]|null;
  audio?:string[]|null;
  entries:WorkRef[];
  cover:number;
};
export type PortfolioProject = Omit<(typeof content.projects)[number], 'images'|'removedImages'> & {
  work?:WorkLibrary;
  // Absent selects the suggested color. An empty string explicitly removes it.
  backgroundColor?:string;
  coverImage?:string;
  coverSource?:string;
  linkCover?:{href:string;id:string};
  links?:{label:string;href:string}[];
  images: string[];
  memeImages?: string[];
  extraVideos?: string[];
  removedImages: {id: string; index: number}[];
};
export type HireNote = [topic:string, title:string, description:string];
export const defaultHireNotes:HireNote[]=[
  ['Digital marketing & branding','Make your brand easier to find','I turn customer questions into content for your brand. I use SEO, AEO and GEO to help people find it on Google and in AI answers.'],
  ['Computer Science & Engineering','Software development','I build desktop apps in Java. I use JavaFX to design the interface and MySQL to store and retrieve data.'],
  ['Paid media','Follow the click','I write ad copy, run Google and Meta ads and track which campaigns bring in enquiries.'],
  ['Web development & AI','From design to launch','I design interfaces in Figma, build websites with React and TypeScript, and deploy them. I use AI to help write and test code.'],
  ['Business development','Stay in touch after the sale','I manage B2B sales and client relationships. I bring client feedback into decisions about products and services.']
];
export type AdStep={category:string;title:string;description:string;cta:string;href:string};
export type AdWorkflow={platform:string;heading:string;intro:string;steps:AdStep[]};
export type PaidMedia={title:string;workflows:AdWorkflow[]};
export const defaultPaidMedia:PaidMedia={
  "title": "Paid media & growth",
  "workflows": [
    {
      "platform": "Meta Ads",
      "heading": "",
      "intro": "I choose who sees each ad, write the message and review the enquiries it brings in.",
      "steps": [
        {
          "category": "Creative",
          "title": "Social ads",
          "description": "I turn one product benefit into a visual, a short caption and a clear next step.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Creative",
          "title": "Ad copy",
          "description": "I write different headlines for the same offer and compare which ones bring in more enquiries.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Tracking",
          "title": "Meta Pixel",
          "description": "I set up the pixel and check whether it records the actions that matter on the website.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Reporting",
          "title": "Lead follow-up",
          "description": "I compare messages with sales conversations to see which offers attract the right clients.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        }
      ]
    },
    {
      "platform": "Google Ads",
      "heading": "",
      "intro": "I match search terms to the offer, write ads and check what visitors do after they click.",
      "steps": [
        {
          "category": "Search",
          "title": "Keyword research",
          "description": "I group searches by what people want to do, then exclude terms that would bring the wrong audience.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Search",
          "title": "Ad copy",
          "description": "I write headlines around a specific service and make sure the landing page answers the same question.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Tracking",
          "title": "Conversion tracking",
          "description": "I use Google tags to check actions such as form submissions and calls.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        },
        {
          "category": "Reporting",
          "title": "Campaign reviews",
          "description": "I review search terms, clicks and enquiries to decide where to adjust the campaign.",
          "cta": "Discuss a campaign",
          "href": "#contact"
        }
      ]
    }
  ]
};
export const defaultSlides=['SEO &\nPaid Media','Web\nDevelopment','Business\nDevelopment'];
export const defaultAreas='SEO, Meta Ads, Google Ads, Content, Client relations';
export const defaultLabels={
  experience:'Work experience',work:'Recent projects',creative:'Core skills',
  knowledge:'Highlighted knowledge',about:'About me',featured:'Featured video',
  education:'Education & training',approach:'Why hire me',contact:'Let’s work together.'
};
export const workflowLink=(href:string)=>{
  const target=href.trim();
  if(/^#[a-z][a-z0-9-]*$/i.test(target))return target;
  if(!/^https:\/\/[^\s\\]+$/i.test(target))return;
  try {
    const link=new URL(target);
    if(!link.username&&!link.password)return target;
  }catch { return; }
};
export type SkillGroup=(typeof content.skillGroups)[number] & {card?:{title:string;description:string;tags:string}};
// Match by group name so reordering groups in the editor also reorders the cards.
const skillExamples:Record<string,{icon:number;title:string;description:string;tags:string[]}>={
  'digital marketing & branding':{
    icon:0, title:'Digital marketing',
    description:'I use SEO to help customers find a business online. I also write and run ads on Google and Meta.',
    tags:['SEO','Google Ads','Meta Ads']
  },
  'ai, web & deployment':{
    icon:1, title:'Web development',
    description:'I build and deploy websites, connect them to databases and use AI to help write and test code.',
    tags:['React','TypeScript','SQL']
  },
  'design':{
    icon:2, title:'UI/UX design',
    description:'I map out each step a user takes. For Probin Nibash, I designed screens for resident records and donations.',
    tags:['Figma','Wireframing','Prototyping']
  },
  'sales & research':{
    icon:3, title:'Business development',
    description:'I research potential clients, learn what they need and help them choose the right products and services.',
    tags:['B2B sales','Market research']
  }
};

export function splitSkills(text:string){
  return text.replace(/\.$/,'').split(/,\s*|\n/).map(x=>x.trim().replace(/^and /i,'')).filter(Boolean);
}

export function skillCard(group:SkillGroup,index:number){
  const name=group.name.trim().toLowerCase();
  const example=Object.hasOwn(skillExamples,name)?skillExamples[name]:undefined;
  const items=splitSkills(group.skills);
  const show=example&&example.tags.every(tag=>items.some(x=>x.toLowerCase()===tag.toLowerCase()));
  return {icon:example?.icon??index,items,...(group.card??{
    title:show?example.title:'',description:show?example.description:'',tags:show?example.tags.join(', '):''
  })};
}

export type Portfolio = Omit<typeof content, 'projects'|'skillGroups'> & {
  projects:PortfolioProject[];skillGroups:SkillGroup[];hireNotes?:HireNote[];paidMedia?:PaidMedia;
  slides?:string[];workAreas?:string;labels?:Partial<typeof defaultLabels>;
};
export const initial: Portfolio = content;
export const offline = typeof location !== 'undefined' && (location.protocol === 'file:' ||
  (location.href === 'about:srcdoc' && document.baseURI.startsWith('file:')));
export let snapshot = false;
let overflow=new Set<string>();
export const useSnapshot=(value:boolean,ids:string[])=>{snapshot=value;overflow=new Set(ids)};
export const media = (id: string) => offline && id.startsWith('blob:') ? id : snapshot ? overflow.has(id)||id.endsWith('.mp4') ? 'https://forhad-hassan.vercel.app/api/media/'+id : 'https://raw.githubusercontent.com/itsforhadhasan/itsforhadhassan/main/archive/media/'+id : './api/media/' + id;
export const formatTime = (n: number) => {
  if (!Number.isFinite(n) || n < 0) return '–:––';
  const seconds = Math.round(n);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
};
export const salonKeys = ['p01','p02','p03','p04','p05','m01','m02','m03','m04','m05'];
export const salonPreview = (removed:boolean[]) =>
  [5,0,1,9,2,3,4,6,7,8].filter(index=>!removed[index]).slice(0,3);
export const lines = (text: string) => text.split('\n').map(line => line.trim()).filter(Boolean);
