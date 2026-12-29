// Version 22 predates the new priority. Keep draft data and older versions
// intact. The next publish uses the order chosen by the editor as usual.
export function publishedPage(version) {
  const {page,id}=version;
  if(id!==22)return page;
  const priority=['Introducing dotLaTeX','SinodTech','Amar Salon ERP','Shahin Architects Ltd.','Building Care Development Ltd.'];
  const rank=p=>priority.indexOf(p.name)<0 ? priority.length : priority.indexOf(p.name);
  return {...page,projects:[...page.projects].sort((a,b)=>rank(a)-rank(b))};
}
