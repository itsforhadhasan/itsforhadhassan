const origin='https://forhad-hassan.vercel.app';
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function projectHTML(shell,slug,project,page){
  const url=origin+'/projects/'+slug+'/';
  const title=escape(project.name+' | '+page.profile.name);
  const description=escape(project.description.trim().replace(/\s+/g,' ').slice(0,240));
  const id=project.coverImage || project.images[project.work?.cover??0] || project.linkCover?.id;
  const image=id ? '/api/media/'+id : slug==='sinodtech' ? '/sinodtech-victory-day.jpg' :
    slug==='amar-salon'&&!page.removed.posts[5] ? (page.salon[5]?'/api/media/'+page.salon[5]:'/amar-salon/m01.webp') : '';
  const meta=`<base href="../../">
    <meta name="project" content="${escape(slug)}">
    <title>${title}</title>
    <link rel="canonical" href="${url}">
    <meta name="description" content="${description}">
    <meta property="og:type" content="website">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${title}">
    <meta property="og:description" content="${description}">
    ${image?'<meta property="og:image" content="'+escape(origin+image)+'">':''}
    <meta name="twitter:card" content="summary_large_image">`;
  return shell.replace(/<title>.*?<\/title>/,'').replace(/<meta name="description"[^>]*>/,'')
    .replace('<head>',()=>'<head>\n    '+meta);
}
