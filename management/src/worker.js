import {commercialAdmin,commercialPage} from './commercial.js';
import {businessAppAsset,businessAppPage} from './business-app.js';
import {liveSitemap} from './sitemap.js';
import {suite, shellResponse, categoryRows, categoryFilters, categoryPage, categoryOptions} from './suite.js';
import {clubAdmin} from './club-admin.js';
import {automation,runAutomation} from './automation.js';
import {business} from './business.js';
import {crm} from './crm.js';
import storefrontRoutes from "./storefront-routes.json";
import {sliderPublic,sliderAdmin} from "./slider.js";
import {renderSlider} from "./slider-render.js";
import {favoritesAdmin,renderFavorites} from "./favorites.js";
import sliderPanel from "./slider-panel.html";
import {customerRegistry} from "./customers.js";
import celebrations from "./celebraciones.html";
import products from "./catalog.json";
import panel from "./panel.html";
import adminHome from "./admin.html";
import blogPanel from "./blog-panel.html";
import {blogAdministration, blogArticle, blogIndex} from "./blog.js";
const admin = "admin.rossetienda.online";
const store = "https://rossetienda.online";
const categories = {desayunos:"Desayunos",anchetas:"Anchetas",flores:"Flores",cajas:"Cajas",peluches:"Peluches","rosas-eternas":"Rosas eternas","ramos-de-maquillaje":"Ramos de maquillaje"};
const newId = /^regalo-[a-f0-9-]{36}$/;
const originals = new Map(products.map(p => [p.id,p]));
const asset = /^\/media\/[a-f0-9-]{36}\.webp$/;
const esc = value => String(value).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "$"+n.toLocaleString("es-CO");
const reply = (body,status=200) => Response.json(body,{status,headers:{"Cache-Control":"no-store"}});
async function edits(env){
 const {results}=await env.DB.prepare("SELECT content FROM product_edits").all();
 return new Map(results.map(row=>{const p=JSON.parse(row.content);return [p.id,{...originals.get(p.id),...p}]}));
}
async function equal(a,b){
 const digest = s=>crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
 const [x,y]=await Promise.all([digest(a),digest(b)]);
 return crypto.subtle.timingSafeEqual(x,y);
}
async function administration(req,env,path){
 if(!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD || !env.LOGIN_LIMIT) return reply("Panel pendiente de configuración",503);
 const expected="Basic "+btoa(env.ADMIN_EMAIL+":"+env.ADMIN_PASSWORD);
 if(!await equal(req.headers.get("Authorization")||"",expected)){
  const limit=await env.LOGIN_LIMIT.limit({key:req.headers.get("CF-Connecting-IP")||"local"});
  return limit.success ? new Response("Inicia sesión con tu correo y contraseña",{status:401,headers:{"WWW-Authenticate":'Basic realm="Rossé", charset="UTF-8"',"Cache-Control":"no-store"}}) : reply("Intenta de nuevo en un minuto",429);
 }
 if(path==='/club-admin/api/pending-alerts'&&req.method==='GET'){
  try{const {results}=await env.DB.prepare("SELECT id,COUNT(*) OVER() AS total FROM club_requests WHERE status='pending' ORDER BY created_at DESC,id DESC LIMIT 200").all();return reply({count:Number(results[0]?.total||0),ids:results.map(r=>r.id)})}catch(e){console.error('CRM pending alerts unavailable',e.name);return reply({error:'No se pudo consultar solicitudes'},503)}
 }
 if(path==='/commercial'&&req.method==='GET')return commercialAdmin();
 if(path==="/automation" || path.startsWith("/automation/api/")) return automation(req,env,path);
 if(path==="/club-admin" || path.startsWith("/club-admin/api/")) return clubAdmin(req,env,path);
 if(path==="/suite" || path.startsWith("/suite/api/")) return suite(req,env,path);
 if(path==="/business" || path.startsWith("/business/api/")) return business(req,env,path);
 if(path==="/" || path==="/crm" || path.startsWith("/crm/api/")) return crm(req,env,path);
 const page = new Map([["/",adminHome],["/catalogo",panel],["/blog",blogPanel],["/celebraciones",celebrations],["/portada",sliderPanel]]).get(path);
 if(req.method==="GET" && page) return new Response(page,{headers:{"Content-Type":"text/html;charset=utf-8","Cache-Control":"no-store","X-Frame-Options":"DENY","Referrer-Policy":"no-referrer","X-Robots-Tag":"noindex"}});
 if(path==="/celebraciones/agenda" && req.method==="GET"){
  if(!env.REGISTRO) return reply("Falta conectar registro-usuarios al panel.",503);
  try {
   const [customers, moments] = await env.REGISTRO.batch([
    env.REGISTRO.prepare("SELECT count(*) AS total FROM usuarios"),
    env.REGISTRO.prepare(`SELECT u.nombre, u.apellido, f.titulo, f.tipo, f.fecha, f.es_anual
      FROM fechas_especiales f JOIN usuarios u ON u.id = f.usuario_id
      ORDER BY f.fecha, f.id`)
   ]);
   return reply({clientes:customers.results[0].total, momentos:moments.results});
  } catch(error) {console.error("Agenda unavailable",error.name);return reply("No se pudo leer la agenda.",503);}
 }
 if(path==="/celebraciones/clientes"){
  try{return await customerRegistry(req,env.DB)}
  catch(error){console.error("Customer registry unavailable",error.name);return reply("Registro temporalmente no disponible",503)}
 }
 if(path==="/blog/posts" || path.startsWith("/blog/posts/")){
  try{return await blogAdministration(req,env,path)}
  catch(error){console.error("Blog administration failed",error.message);return reply("La revista no está disponible en este momento",503)}
 }
 if(path==="/favorites/settings"){const changes=await edits(env);return favoritesAdmin(req,env,[...new Map([...originals,...changes]).values()]);}
 if(path==="/slider/settings"){const changes=await edits(env);return sliderAdmin(req,env,[...new Map([...originals,...changes]).values()],productPath);}
 if(req.method==="GET" && path==="/products"){const changes=await edits(env);return reply([...new Map([...originals,...changes]).values()].filter(p=>!p.deleted));}
 if(req.headers.get("Origin")!==new URL(req.url).origin)return reply("Origen inválido",403);
 if(req.method==="POST" && path==="/photos"){
  if(req.headers.get("Content-Type")!=="image/webp" || !(Number(req.headers.get("Content-Length"))>0 && Number(req.headers.get("Content-Length"))<=5000000))return reply("Imagen demasiado grande o formato inválido",413);
  const bytes=await req.arrayBuffer(), v=new Uint8Array(bytes), decoder=new TextDecoder();
  if(bytes.byteLength>5000000 || decoder.decode(v.slice(0,4))!=="RIFF" || decoder.decode(v.slice(8,12))!=="WEBP")return reply("Imagen inválida",400);
  const key=crypto.randomUUID()+".webp"; await env.PHOTOS.put(key,bytes);return reply("/media/"+key,201);
 }
 const editing = /^(?:PUT|DELETE)$/.test(req.method) && /^\/products\/[a-z0-9-]+$/.test(path);
 const creating = req.method==="POST" && path==="/products";
 if(!editing && !creating)return reply("Ruta desconocida",404);
 const id=creating?"regalo-"+crypto.randomUUID():path.split("/")[2];
 const original=originals.get(id);
 const current=creating?null:(await edits(env)).get(id)||original;
 if(editing && (!current || current.deleted))return reply("Producto desconocido",404);
 const d=await req.json().catch(()=>null);
 const revision=current?.revision??0;
 if(d?.revision!==revision)return reply("El producto cambió en otra sesión. Vuelve a abrirlo.",409);
 const deleting=req.method==="DELETE";
 let next={...current,id,revision:revision+1};
 if(deleting)next.deleted=true;
 else{
  const name=typeof d.name==="string"?d.name.trim():"";
  const categories=Object.fromEntries((await categoryRows(env)).map(r=>[r.slug,r.name]));
  const category=current?.category??d.category;
  const includes=d.includes??current?.includes??[];
  const offer=d.offer??null;
  const price=d.price;
  const secondary=d.secondaryCategories??current?.secondaryCategories??[];
  const priceMode=d.priceMode??(price===null?"consult":"fixed");
  if(!Array.isArray(secondary)||secondary.length>6||new Set(secondary).size!==secondary.length||!secondary.every(c=>typeof c==="string"&&Object.hasOwn(categories,c)&&c!==category)||!['fixed','base','consult'].includes(priceMode)||(priceMode==='consult')!==(price===null)||(priceMode!=='fixed'&&offer!==null))return reply("Revisa las categorías y el tipo de precio",400);
  const validPrice=price===null || Number.isSafeInteger(price)&&price>0&&price<=999999999;
  if(!name || name.length>120 || !Object.hasOwn(categories,category) || !validPrice ||
     (offer!==null && (!Number.isSafeInteger(offer)||offer<1||offer>=price)) ||
     !Array.isArray(includes)||includes.length>40||!includes.every(x=>typeof x==="string"&&x.trim()&&x.length<=200) ||
     !Array.isArray(d.photos)||!d.photos.length||d.photos.length>60 || new Set(d.photos).size!==d.photos.length ||
     !Array.isArray(d.gallery)||!d.gallery.every(x=>d.photos.includes(x)))return reply("Revisa los datos del producto",400);
  for(const src of d.photos){
   if(original?.photos.includes(src))continue;
   if(typeof src!=="string"||!asset.test(src)||!await env.PHOTOS.head(src.slice(7)))return reply("Foto desconocida",400);
  }
  next={...next,name,category,secondaryCategories:secondary,priceMode,price,offer,includes:includes.map(x=>x.trim()),photos:d.photos,gallery:[...new Set(d.gallery)]};
 }
 const sql=revision===0?"INSERT OR IGNORE INTO product_edits(id,content,revision) VALUES(?,?,1)":"UPDATE product_edits SET content=?,revision=revision+1 WHERE id=? AND revision=?";
 const args=revision===0?[id,JSON.stringify(next)]:[JSON.stringify(next),id,revision];
 const result=await env.DB.prepare(sql).bind(...args).run();
 return result.meta.changes?reply(next):reply("El producto cambió en otra sesión. Vuelve a abrirlo.",409);
}
const salePrice = p => p.offer ?? p.price;
function priceMarkup(p){
 if(p.price===null)return "Consultar precio";
 if(p.priceMode==="base")return "Desde "+money(p.price);
 if(!p.offer)return money(p.price);
 const percent=Math.floor((p.price-p.offer)*100/p.price);
 return `<strong data-current-price>${money(p.offer)}</strong> <del>${money(p.price)}</del> <span class="rosse-offer" style="display:inline-block;background:#8a1f4b;color:white;border-radius:999px;padding:.2em .55em;font-size:.8em">${percent>0?"−"+percent+"%":"Oferta"}</span>`;
}
function contents(p,label){
 if(!p.includes?.length)return "";
 return `<details${label==="Qué incluye"?" open":""}><summary>${label}</summary><ul>${p.includes.map(x=>`<li>${esc(x)}</li>`).join("")}</ul></details>`;
}
function photos(p){
 const all=[...p.photos,...(p.sheet?[p.sheet]:[])];
 return '<div class="thumbs">'+all.map((src,i)=>`<button type="button" aria-label="${src===p.sheet?"Ficha del catálogo":"Foto "+(i+1)}" aria-pressed="${i===0}" ${src===p.sheet?"data-catalog":""}><img src="${esc(imagePath(src))}" alt="${esc(src===p.sheet?"Ficha del catálogo de "+p.name:p.name+", foto "+(i+1))}"></button>`).join("")+'</div>';
}
function whatsapp(p){
 return "https://wa.me/573009798063?text="+encodeURIComponent(`Hola, Rossé. Me interesa ${p.name}${salePrice(p)===null?"":" ("+(p.priceMode==="base"?"desde ":"")+money(salePrice(p))+" COP)"}. ¿Me confirman disponibilidad y el total con entrega?`);
}
const productPath = id => storefrontRoutes["/" + id] ?? "/" + id;
const idsByProductPath = new Map(products.map(p => [productPath(p.id), p.id]));
const pageId = path => {
 const clean = path.replace(/\/index\.html$/, "/").replace(/\.html$/, "").replace(/\/$/, "");
 return idsByProductPath.get(clean) ?? clean.split("/").filter(Boolean).pop();
};
const imagePath = src => src.startsWith("img/") ? "/" + src : src;
function listing(p,labels=categories){
 return `<article class="listing" data-occasion="" data-price="${salePrice(p)??""}"><a class="card" id="${p.id}" href="${productPath(p.id)}"><img loading="lazy" src="${esc(imagePath(p.photos[0]))}" alt="${esc(p.name)}"><small>${esc(labels[p.category]??p.category)}</small><h3>${esc(p.name)}</h3><p class="card-price">${priceMarkup(p)}</p></a>${contents(p,"Qué incluye")}</article>`;
}
function newDetail(p){
 return `<main class="catalog"><a href="/productos/${p.category}">‹ ${esc(categories[p.category]??p.category)}</a><section class="product"><div><img class="portrait" src="${esc(imagePath(p.photos[0]))}" alt="${esc(p.name)}">${photos(p)}</div><div><small>${esc(categories[p.category]??p.category)}</small><h1>${esc(p.name)}</h1><p class="product-price">${priceMarkup(p)}${p.price===null?"":" <span>COP</span>"}</p><a class="btn order-link" href="${esc(whatsapp(p))}">Consultar por WhatsApp</a><details class="order-form" hidden><summary>Preparar consulta por WhatsApp</summary><form><label for="order-date">Fecha de entrega</label><input id="order-date" name="fecha" type="date"><label for="order-preferences">Preferencias o mensaje para la tarjeta</label><textarea id="order-preferences" name="preferencias" maxlength="500"></textarea><button class="btn" type="submit">Abrir WhatsApp</button></form></details><a class="btn rosse-order-request-link" href="/login/mis-pedidos?product=${encodeURIComponent(productPath(p.id))}">Hacer solicitud de pedido</a>${contents(p,"Qué incluye")}</div></section><script src="/js/order-form.js?v=insights1" defer></script><script src="/js/gallery.js"></script></main>`;
}
function render(origin,path,changes){
 const rw=new HTMLRewriter();
 const id=pageId(path), current=changes.get(id);
 const listingPage=id==="productos"||Object.hasOwn(categories,id);
 if(listingPage){
  const additions=[...changes.values()].filter(p=>!p.deleted&&((newId.test(p.id)&&(id==="productos"||p.category===id))||(id!=="productos"&&p.category!==id&&p.secondaryCategories?.includes(id))));
  rw.on("main .grid",{element:e=>{e.prepend(additions.map(p=>listing(p)).join(""),{html:true});if(["rosas-eternas","ramos-de-maquillaje"].includes(id)&&additions.length)e.before("",{html:true});}});
  if(additions.length)rw.on(".collection-empty",{element:e=>e.remove()});
 }
 let editedListing=false;
 if(listingPage){
  rw.on(".listing",{element:()=>{editedListing=false}});
  rw.on(".listing > details",{element:e=>{if(editedListing)e.remove()}});
 }
 for(const p of changes.values()){
  const link='a[href="'+productPath(p.id)+'"]';
  const card='a.card[href="'+productPath(p.id)+'"]';
  if(p.deleted){rw.on(link,{element:e=>{editedListing=true;e.remove()}});continue;}
  rw.on('a.home-cover[href="'+productPath(p.id)+'"] img',{element:e=>e.setAttribute("src",imagePath(p.photos[0])).setAttribute("alt",p.name)});
  rw.on(card+" img",{element:e=>e.setAttribute("src",imagePath(p.photos[0])).setAttribute("alt",p.name)});
  rw.on(card+" h3",{element:e=>e.setInnerContent(p.name)});
  rw.on(card+" .card-price",{element:e=>e.remove()});
  rw.on(card,{element:e=>{
   e.append('<p class="card-price">'+priceMarkup(p)+'</p>',{html:true});
   if(listingPage){editedListing=true;e.after(contents(p,"Qué incluye"),{html:true});}
  }});
 }
 // The inline script runs ahead of the existing search code and uses the payable price.
 const sync='<script>document.querySelectorAll(".listing").forEach(e=>{if(!e.querySelector(".card")){e.remove();return}const p=e.querySelector("[data-current-price], .card-price");e.dataset.price=(p?.querySelector("[data-current-price]")??p)?.textContent.replace(/[^0-9]/g,"")??""})</script>';
 if(listingPage){
  rw.on('script[src="/js/catalog-search.js"]',{element:e=>e.before(sync,{html:true})});
  rw.on("body",{element:e=>e.append(sync,{html:true})});
 }
 if(current){
  const p=current;
  // Rossé product SEO v6
  const seoTitle=p.name+" en Florida, Valle | Rossé";
  const seoDescription=`Descubre ${p.name}, un detalle de Rossé para sorprender en Florida, Valle del Cauca. Consulta personalización, precio y disponibilidad.`;
  rw.on("title",{element:e=>e.setInnerContent(seoTitle)});
  rw.on('meta[name="description"], meta[property="og:description"]',{element:e=>e.setAttribute("content",seoDescription)});
  rw.on('meta[property="og:title"]',{element:e=>e.setAttribute("content",seoTitle)});
  rw.on('meta[property="og:image"]',{element:e=>e.setAttribute("content",store+imagePath(p.photos[0]))});
  if(newId.test(p.id)){
   const url = store + productPath(p.id);
   rw.on("link[rel=canonical]", {element:e=>e.setAttribute("href",url)});
   rw.on("meta[property='og:url']", {element:e=>e.setAttribute("content",url)});
   rw.on('script[type="application/ld+json"]', {element:e=>e.remove()});
   rw.on("main",{element:e=>e.replace(newDetail(p),{html:true})});
  }
  else{
   rw.on('.product .thumbs',{element:e=>e.remove()});
   rw.on('.product .portrait',{element(e){e.setAttribute("src",imagePath(p.photos[0])).setAttribute("alt",p.name);e.after(photos(p),{html:true})}});
   rw.on('.product-price',{element:e=>e.remove()});
   rw.on('.product h1',{element:e=>{e.setInnerContent(p.name);e.after('<p class="product-price">'+priceMarkup(p)+(p.price===null?"":" <span>COP</span>")+'</p>',{html:true})}});
   rw.on('.product .order-link',{element:e=>e.setAttribute("href",whatsapp(p))});
   rw.on('.product details',{element:e=>{if(!e.hasAttribute("class"))e.remove()}});
   rw.on('.product .order-note',{element:e=>e.after(contents(p,"Qué incluye"),{html:true})});
  }
 }
 if(id==="galeria"){
  for(const p of changes.values()){
   if(p.deleted)continue;
   rw.on('.photo-grid a[href="'+productPath(p.id)+'"]',{element:e=>e.remove()});
   rw.on('.photo-grid',{element:e=>e.prepend(p.gallery.map(src=>`<a href="${productPath(p.id)}" data-category="${esc(categories[p.category]??p.category)}"><img src="${esc(imagePath(src))}" alt="${esc(p.name)}" loading="lazy"></a>`).join(""),{html:true})});
  }
 }
 const response=rw.transform(origin);response.headers.set("Cache-Control","no-cache");response.headers.delete("ETag");return response;
}
export default {async scheduled(controller,env,ctx){ctx.waitUntil(runAutomation(env).then(r=>console.log("Rossé automation",JSON.stringify(r))).catch(e=>console.error("Rossé automation failed",e.name)));},async fetch(req,env){
 let catalogPromise,categoryPromise;
 const loadEdits=()=>catalogPromise??=(edits(env)),loadRows=()=>categoryPromise??=(categoryRows(env));
 const response=await routeRequest(req,env,loadEdits,loadRows),url=new URL(req.url);
 if(url.hostname!==new URL(store).hostname||req.method!=='GET'||!response.ok||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 try{const [changes,rows]=await Promise.all([loadEdits(),loadRows()]);const catalog=[...new Map([...originals,...changes]).values()];return commercialPage(response,url,rows,catalog)}catch(e){console.error('Commercial storefront failed',e.name);return response}
}};
async function routeRequest(req,env,loadEdits,loadRows){
 const u=new URL(req.url);
 if(u.hostname===admin){
  const appAsset=businessAppAsset(req,u.pathname);
  if(appAsset)return appAsset;
  let response=await administration(req,env,u.pathname);
  if(req.method==='GET'&&u.pathname==='/catalogo'&&response.ok)response=categoryOptions(response,await loadRows());
  return businessAppPage(shellResponse(response,u.pathname));
 }
 if(u.hostname!==new URL(store).hostname)return reply("Dominio desconocido",404);
 if(u.pathname==='/api/order-catalog'&&req.method==='GET'){
  try{
   const changes=await loadEdits(),rows=await loadRows(),labels=Object.fromEntries(rows.map(r=>[r.slug,r.name]));
   const items=[...new Map([...originals,...changes]).values()].filter(p=>!p.deleted).map(p=>({id:p.id,name:p.name,category:labels[p.category]||p.category,path:productPath(p.id),image:p.photos?.[0]?imagePath(p.photos[0]):''})).sort((a,b)=>a.name.localeCompare(b.name,'es'));
   return reply({products:items});
  }catch(e){console.error('Order catalog failed',e.name);return reply({error:'Catálogo temporalmente no disponible'},503)}
 }
 if(u.pathname==="/api/home-slider" && req.method==="GET"){let catalog=products;try{catalog=[...new Map([...originals,...await loadEdits()]).values()]}catch(e){console.error("Slider catalogue unavailable",e.message)}return sliderPublic(env,catalog,productPath);}
 const legacyPath = storefrontRoutes[u.pathname.replace(/\.html$/, "").replace(/\/$/, "")];
 if (legacyPath && ["GET", "HEAD"].includes(req.method)) {
  u.pathname = legacyPath;
  return Response.redirect(u.href, 301);
 }
 if(asset.test(u.pathname)){
  const obj=await env.PHOTOS.get(u.pathname.slice(7));return obj?new Response(obj.body,{headers:{"Content-Type":"image/webp","Cache-Control":"public,max-age=31536000,immutable","X-Content-Type-Options":"nosniff"}}):reply("Foto desconocida",404);
 }
 if(u.pathname.startsWith("/revista-")){
  try{
   const article=await blogArticle(req,env,u,esc);
   if(article)return article;
  }catch(error){console.error("Blog read failed",error.message);return reply("La revista no está disponible en este momento",503)}
 }
 if(u.pathname==="/sitemap.xml" && ["GET","HEAD"].includes(req.method))return liveSitemap(req,env,originals,edits,categories,productPath);
 if(req.method==="GET" && ["/blog", "/blog/", "/blog/index.html"].includes(u.pathname)){
  const origin=await fetch(req);
  if(!origin.ok)return origin;
  try{return await blogIndex(origin,u.pathname,env,esc);}
  catch(error){console.error("Blog index failed",error.message);return origin}
 }
 const categoryMatch=u.pathname.match(/^\/productos\/([a-z0-9-]+)(?:\.html|\/)?$/);
 if(['GET','HEAD'].includes(req.method)&&categoryMatch&&categoryMatch[1]!=='index'){
  const rows=await loadRows(),row=rows.find(r=>r.slug===categoryMatch[1]);
  if(row&&(row.revision>0||!Object.hasOwn(categories,row.slug))){
   try{
    const changes=await loadEdits(),catalog=[...new Map([...originals,...changes]).values()];
    const labels=Object.fromEntries(rows.map(r=>[r.slug,r.name]));
    const cards=catalog.filter(p=>!p.deleted&&(p.category===row.slug||p.secondaryCategories?.includes(row.slug))).map(p=>listing(p,labels)).join('');
    const template=await fetch(new URL('/productos/',u),{
      method:'GET',
      redirect:'follow'
    });
    if(template.ok){
      const response=categoryPage(template,row,rows,cards);
      if(req.method==='HEAD')return new Response(null,{
        status:response.status,headers:response.headers
      });
      return response;
    }
    console.error('Category template failed',template.status);
    return reply('No se pudo cargar la plantilla de categoría',503);
   }catch(e){console.error('Category render failed',e.name);if(!Object.hasOwn(categories,row.slug))return reply('Categoría temporalmente no disponible',503);}
  }
 }
 const page=pageId(u.pathname);
 const dynamic=newId.test(page) && /^\/[^/]+$/.test(u.pathname);
 const origin=await fetch(dynamic?new Request(new URL("/productos/desayunos/desayuno-mini",u),{method:req.method,redirect:"follow"}):req);
 if(!origin.ok || req.method!=="GET" || !origin.headers.get("Content-Type")?.includes("text/html"))return origin;
 try{
  const changes=await loadEdits(), current=changes.get(page);
  if(current?.deleted || (dynamic&&!current))return new Response("Producto no disponible",{status:404,headers:{"Cache-Control":"no-store","Content-Type":"text/plain; charset=utf-8"}});
  // Render the configured hero in the first HTML response, without a client API round trip.
  if(u.pathname==="/" || u.pathname==="/index.html"){
   const catalog=[...new Map([...originals,...changes]).values()];
   const config=await (await sliderPublic(env,catalog,productPath)).json();
   const base=changes.size?render(origin,u.pathname,changes):origin;
   return renderFavorites(renderSlider(base,config),env,catalog,productPath);
  }
  const rendered=changes.size?render(origin,u.pathname,changes):origin;
  if(page==='productos'||Object.hasOwn(categories,page))return categoryFilters(rendered,await loadRows(),page==='productos'?'':page);
  return rendered;
 }catch(error){
  console.error("Catalog read failed",error.message);
  return dynamic?reply("Catálogo temporalmente no disponible",503):origin;
 }
}
