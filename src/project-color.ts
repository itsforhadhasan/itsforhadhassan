import type { PortfolioProject } from './portfolio';

export const palette = {
  Sky: '#D8EBFF', Lavender: '#E5E3FF', Peach: '#FFE6CB', Mint: '#D8F2E8',
  Rose: '#FDE1EB', Butter: '#FEF1BC', Stone: '#E7EBF0', Navy: '#182B48'
};

// Keep defaults tied to the project when the owner changes its name or priority.
const suggestions = new Map([
  ['victory-day', palette.Sky], ['amar-salon', palette.Lavender],
  ['probin-logo', palette.Peach], ['health-chain-logo', palette.Mint],
]);

export function projectColor(p:PortfolioProject) {
  if(p.backgroundColor==='')return '';
  if(p.backgroundColor && /^#[0-9a-f]{6}$/i.test(p.backgroundColor))return p.backgroundColor;
  return suggestions.get(p.illustration) ?? palette.Stone;
}

// Pick a readable foreground for any opaque sRGB swatch, including dark custom colors.
export function projectPaint(p:PortfolioProject) {
  const backgroundColor=projectColor(p);
  if(!backgroundColor)return {backgroundColor:'transparent',color:'#141822'};
  const [r,g,b]=[1,3,5].map(offset=>{
    const v=parseInt(backgroundColor.slice(offset,offset+2),16)/255;
    return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;
  });
  const y=.2126*r+.7152*g+.0722*b;
  const color=y>=.24?'#141822':y>.179?'#000000':'#FFFFFF';
  return {backgroundColor,color};
}
