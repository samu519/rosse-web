import suitePage from './suite.html';
import shell from './suite-shell.html';
const base={desayunos:'Desayunos',anchetas:'Anchetas',flores:'Flores',cajas:'Cajas',peluches:'Peluches','rosas-eternas':'Rosas eternas','ramos-de-maquillaje':'Ramos de maquillaje'};
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'};
const json=(x,status=200)=>Response.json(x,{status,headers});
export async function categoryRows(env){const defaults=Object.entries(base).map(([slug,name],position)=>({slug,name,position,visible:1,revision:0,description:'',seo_title:'',seo_description:'',cover:''}));try{const {results}=await env.DB.prepare('SELECT * FROM suite_categories').all();return [...new Map([...defaults,...results].map(r=>[r.slug,r])).values()].sort((a,b)=>a.position-b.position||a.slug.localeCompare(b.slug));}catch(e){console.error('Category registry unavailable',e.name);return defaults;}}
export function shellResponse(response,path){if(!response.ok||!response.headers.get('Content-Type')?.includes('text/html'))return response;return new HTMLRewriter().on('body',{element(e){e.setAttribute('data-suite-path',path);e.prepend(shell,{html:true});}}).transform(response);}
export async function suite(req,env,path){const db=env.DB;try{
 if(req.method==='GET'&&path==='/suite')return new Response(suitePage,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
 if(req.method==='GET'&&path==='/suite/api/categories')return json(await categoryRows(env));
 if(req.method==='GET'&&path==='/suite/api/finance'){
 const u=new URL(req.url),start=u.searchParams.get('start'),end=u.searchParams.get('end');const valid=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&!isNaN(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;if(!valid(start)||!valid(end)||start>end)return json('Periodo inválido',400);
 const queries=[db.prepare(`SELECT o.due day, COUNT(*) orders,SUM(o.amount) sales,SUM(CASE WHEN k.amount IS NOT NULL THEN o.amount ELSE 0 END) covered_sales,SUM(COALESCE(k.amount,0)) cost,SUM(CASE WHEN k.amount IS NULL THEN 1 ELSE 0 END) missing FROM crm_orders o LEFT JOIN biz_costs k ON k.order_id=o.id WHERE o.status='delivered' AND o.due BETWEEN ? AND ? GROUP BY o.due ORDER BY o.due`).bind(start,end),db.prepare('SELECT paid_on day,SUM(amount) receipts FROM crm_payments WHERE paid_on BETWEEN ? AND ? GROUP BY paid_on').bind(start,end),db.prepare('SELECT paid_on day,SUM(amount) expenses,SUM(CASE WHEN order_id IS NULL THEN amount ELSE 0 END) overhead FROM biz_expenses WHERE paid_on BETWEEN ? AND ? GROUP BY paid_on').bind(start,end),db.prepare("SELECT COUNT(*) n FROM crm_orders WHERE status='delivered' AND due=''"),db.prepare("SELECT COUNT(*) n FROM crm_customers"),db.prepare("SELECT status,COUNT(*) n FROM crm_opportunities GROUP BY status")];const r=await db.batch(queries);return json({sales:r[0].results,payments:r[1].results,expenses:r[2].results,undated:r[3].results[0].n,customers:r[4].results[0].n,opportunities:r[5].results});}
 if(path!=='/suite/api/categories'||req.method!=='POST')return json('Ruta desconocida',404);
 if(req.headers.get('Origin')!==new URL(req.url).origin)return json('Origen inválido',403);
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))return json('Formato inválido',415);
 const raw=await req.text();if(raw.length>10000)return json('Solicitud demasiado grande',413);const d=JSON.parse(raw),slug=d.slug;
 const fields=['name','description','seo_title','seo_description','cover'];
 const limits=[100,500,120,300,250];
 const labels=['Nombre','Descripción','Título SEO','Descripción SEO','Portada'];

 if(typeof slug!=='string'||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>60||['index','productos','todos','buscar','api'].includes(slug))
   return json('URL inválida: usa letras minúsculas, números y guiones, sin espacios ni tildes.',400);

 for(let i=0;i<fields.length;i++){
   const k=fields[i];
   if(typeof d[k]!=='string')
     return json(labels[i]+': formato inválido.',400);
   d[k]=d[k].trim();
 }

 d.cover=d.cover.replace(/^https:\/\/(www\.)?rossetienda\.online(?=\/)/i,'');
 if(/^(img|media)\//.test(d.cover))
   d.cover='/'+d.cover;

 for(let i=0;i<fields.length;i++){
   if(d[fields[i]].length>limits[i])
     return json(labels[i]+': máximo '+limits[i]+' caracteres.',400);
 }

 if(!d.name) return json('El nombre es obligatorio.',400);
 if(!Number.isSafeInteger(d.position)||d.position<0||d.position>9999)
   return json('El orden debe ser un número entero entre 0 y 9999.',400);
 if(![0,1].includes(d.visible))
   return json('Selecciona una opción de visibilidad válida.',400);
 if(!Number.isSafeInteger(d.revision)||d.revision<0)
   return json('Recarga la categoría antes de guardarla.',400);

 if((d.cover&&!/^\/(?:img\/[a-zA-Z0-9._/-]+\.(?:webp|jpg|jpeg|png)|media\/[a-f0-9-]{36}\.webp)$/.test(d.cover))||d.cover.includes('..'))
   return json('Portada inválida. Ejemplo: /img/studio.png',400);
 const values=fields.map(k=>d[k].trim());const args=[...values,d.position,d.visible];const result=d.revision===0?await db.prepare('INSERT OR IGNORE INTO suite_categories(slug,name,description,seo_title,seo_description,cover,position,visible) VALUES(?,?,?,?,?,?,?,?)').bind(slug,...args).run():await db.prepare('UPDATE suite_categories SET name=?,description=?,seo_title=?,seo_description=?,cover=?,position=?,visible=?,revision=revision+1 WHERE slug=? AND revision=?').bind(...args,slug,d.revision).run();return result.meta.changes?json('Guardado'):json('Categoría desactualizada o ya existente',409);
 }catch(e){console.error('Suite operation failed',e.name);return json('No se pudo cargar o guardar. Revisa la migración.',503);}}
export function categoryFilters(response,rows,current){const links='<a href="/productos/"'+(!current?' aria-current="page"':'')+'>Todos</a>'+rows.filter(r=>r.visible||r.slug===current).map(r=>`<a href="/productos/${r.slug}"${r.slug===current?' aria-current="page"':''}>${esc(r.name)}</a>`).join('');return new HTMLRewriter().on('main .filters',{element(e){e.setInnerContent(links,{html:true})}}).transform(response);}
export function categoryPage(response,row,rows,cards){const title=row.seo_title||row.name+' | Rossé',desc=row.seo_description||row.description||'Descubre '+row.name+' en Rossé.',url='https://rossetienda.online/productos/'+row.slug;const rw=new HTMLRewriter().on('title',{element(e){e.setInnerContent(title)}}).on('meta[name="description"],meta[property="og:description"]',{element(e){e.setAttribute('content',desc)}}).on('meta[property="og:title"]',{element(e){e.setAttribute('content',title)}}).on('link[rel="canonical"]',{element(e){e.setAttribute('href',url)}}).on('meta[property="og:url"]',{element(e){e.setAttribute('content',url)}}).on('body',{element(e){e.setAttribute('data-category',row.slug)}}).on('main .category-banner h1',{element(e){e.setInnerContent(row.name)}}).on('main .category-banner p',{element(e){e.setInnerContent(row.description||desc)}}).on('main .category-banner img',{element(e){if(row.cover)e.setAttribute('src',row.cover)}}).on('main .catalog-search,main #search-status,main .collection-empty',{element(e){e.remove()}}).on('main .grid',{element(e){e.setInnerContent(cards||'<p>Próximamente encontrarás regalos en esta categoría.</p>',{html:true})}}).on('script[type="application/ld+json"]',{element(e){e.remove()}});return categoryFilters(rw.transform(response),rows,row.slug);}
export function categoryOptions(response,rows){return new HTMLRewriter().on('select#category',{element(e){e.setInnerContent(rows.map(r=>`<option value="${r.slug}">${esc(r.name)}</option>`).join(''),{html:true})}}).transform(response);}
