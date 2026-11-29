// Rossé: build a fresh sitemap from the current public catalogue.
const SITE='https://rossetienda.online';
const fixed=['/','/productos/','/contacto','/galeria','/sobre-rosse','/como-pedir','/blog/','/blog/que-regalar-en-navidad','/blog/anchetas-navidenas-para-compartir','/blog/regalos-de-cumpleanos','/blog/que-flores-regalar-segun-la-ocasion','/blog/regalos-por-menos-de-60000'];
const slug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const product=/^\/productos\/[a-z0-9-]+\/[a-z0-9-]+$|^\/regalo-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/;
const escapeXML=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function sitemapXML(catalog,rows,posts,productPath){
 const urls=new Map(fixed.map(p=>[p,'']));
 const active=catalog.filter(p=>!p.deleted&&product.test(productPath(p.id)));
 for(const p of active)urls.set(productPath(p.id),'');
 for(const r of rows){if(r.visible===1&&slug.test(r.slug)&&active.some(p=>p.category===r.slug||p.secondaryCategories?.includes(r.slug)))urls.set('/productos/'+r.slug,'');}
 for(const p of posts){if(!slug.test(p.slug)||!p.published_at)continue;const d=new Date(p.updated_at);urls.set('/revista-'+p.slug,Number.isFinite(d.getTime())?d.toISOString():'');}
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+[...urls].sort(([a],[b])=>a.localeCompare(b)).map(([p,d])=>'  <url><loc>'+escapeXML(SITE+p)+'</loc>'+(d?'<lastmod>'+escapeXML(d)+'</lastmod>':'')+'</url>').join('\n')+'\n</urlset>\n';
}
export async function liveSitemap(req,env,originals,edits,defaults,productPath){
 try{
  // Query the registry directly: categoryRows silently falls back on database errors.
  const [changes,registry,posts]=await Promise.all([edits(env),env.DB.prepare('SELECT slug,visible FROM suite_categories').all(),env.DB.prepare('SELECT slug,published_at,updated_at FROM blog_posts WHERE published_at IS NOT NULL').all()]);
  const catalog=[...new Map([...originals,...changes]).values()];
  const rows=[...new Map([...Object.keys(defaults).map(slug=>[slug,{slug,visible:1}]),...registry.results.map(r=>[r.slug,r])]).values()];
  const xml=sitemapXML(catalog,rows,posts.results,productPath);
  return new Response(req.method==='HEAD'?null:xml,{headers:{'Content-Type':'application/xml; charset=UTF-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
 }catch(e){console.error('Sitemap generation failed',e.name);return new Response(req.method==='HEAD'?null:'Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store','Retry-After':'300','Content-Type':'text/plain; charset=UTF-8'}});}
}
