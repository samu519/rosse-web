import page from './commercial.html';
const SITE='https://rossetienda.online';
const safeSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function commercialAdmin(){return new Response(page,{headers:{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'}})}
export function publicCategories(rows,catalog){
 return rows.filter(r=>safeSlug.test(r.slug)&&Number(r.visible)===1&&catalog.some(p=>!p.deleted&&(p.category===r.slug||p.secondaryCategories?.includes(r.slug))));
}
const note='<div class="rosse-commercial-note"><strong>Antes de confirmar tu pedido</strong><p>Entregamos únicamente en Florida, Valle del Cauca. Confirma con Rossé la disponibilidad, el plazo de preparación, el valor del domicilio y el total de tu regalo personalizado. La entrega se agenda al verificar el pago total.</p><a class="rosse-policy-link" href="/como-pedir">Cómo pedir y medios de pago</a></div>';
const style='<style>.rosse-commercial-note{margin:1rem 0;padding:1rem;border:1px solid var(--petal,#d9b0c1);border-radius:16px;line-height:1.55}.rosse-commercial-note p{margin:.5rem 0}.product .rosse-order-request-link{background:transparent!important;color:inherit!important;border:1px solid currentColor!important}.product .order-link{display:flex;align-items:center;justify-content:center;min-height:44px;text-align:center}.rosse-seasonal{margin:1.5rem auto;padding:1.25rem;border:1px solid var(--petal,#d9b0c1);border-radius:18px}.rosse-seasonal h2{margin-top:0}.rosse-seasonal .btn{display:inline-flex;margin-top:.5rem}</style>';
export function commercialPage(response,url,rows,catalog){
 if(!response.ok||!response.headers.get('Content-Type')?.includes('text/html'))return response;
 const visible=publicCategories(rows,catalog),allowed=new Set(visible.map(r=>r.slug));
 const known=new Set(rows.map(r=>r.slug));
 const current=url.pathname.match(/^\/productos\/([a-z0-9-]+)(?:\.html|\/)?$/)?.[1];
 const rw=new HTMLRewriter();
 const metadata=JSON.stringify(visible.map(r=>[r.slug,r.name]));
 rw.on('head',{element(e){e.append('<meta name="rosse-commercial-categories" content="'+esc(metadata)+'">'+style+'<link rel="stylesheet" href="/css/mobile-shopping.css?v=411"><script src="/js/mobile-shopping.js?v=411" defer></script>',{html:true})}});
 rw.on('script[src]',{element(e){const src=e.getAttribute('src');if(src&&/^\/js\/navigation\.js(?:\?.*)?$/.test(src))e.setAttribute('src','/js/navigation.js?v=shopping411');if(src&&/^\/js\/order-form\.js(?:\?.*)?$/.test(src))e.setAttribute('src','/js/order-form.js?v=shopping411');if(src&&/^\/js\/catalog-search\.js(?:\?.*)?$/.test(src))e.setAttribute('src','/js/catalog-search.js?v=shopping411')}});
 rw.on('script#rosse-theme-init',{element(e){e.setInnerContent('(()=>{let p="light";try{if(localStorage.getItem("rosse-theme")==="dark")p="dark"}catch{}document.documentElement.dataset.rosseTheme=p})()',{html:true})}});
 rw.on('main .product .thumbs img',{element(e){e.setAttribute('loading','lazy');e.setAttribute('decoding','async')}});
 rw.on('a[href]',{element(e){let target;try{target=new URL(e.getAttribute('href'),url)}catch{return}if(target.origin!==SITE)return;const slug=target.pathname.match(/^\/productos\/([a-z0-9-]+)(?:\.html|\/)?$/)?.[1];if(slug&&known.has(slug)&&!allowed.has(slug)&&slug!==current)e.remove()}});
 // Existing ordering form remains accessible. WhatsApp stays the primary action.
 rw.on('main .product .order-link',{element(e){e.setInnerContent('Consultar por WhatsApp');e.before(note,{html:true})}});
 rw.on('main .product .order-form summary',{element(e){e.setInnerContent('Preparar consulta por WhatsApp (opcional)')}});
 // Seasonal content is shown only for a real, visible, populated Christmas collection.
 const christmas=visible.find(r=>r.slug==='navidad');
 if(christmas&&/^\/(?:index\.html)?$/.test(url.pathname))rw.on('.home-opening',{element(e){e.after('<section class="rosse-seasonal"><h2>Navidad en Rossé</h2><p>Encuentra detalles para compartir y sorprender en estas fiestas. Consulta disponibilidad, personalización y entrega antes de confirmar.</p><a class="btn" href="/productos/navidad">Ver colección de Navidad</a></section>',{html:true})}});
 if(christmas&&/^\/blog(?:\/|\/index\.html)?$/.test(url.pathname))rw.on('.editorial-feature',{element(e){e.after('<section class="rosse-seasonal"><h2>De la inspiración al regalo</h2><p>Explora los regalos de nuestra colección navideña.</p><a class="btn" href="/productos/navidad">Ver regalos de Navidad</a></section>',{html:true})}});
 const row=rows.find(r=>r.slug===current);
 if(row&&(row.revision>0||!['desayunos','anchetas','flores','cajas','peluches','rosas-eternas','ramos-de-maquillaje'].includes(row.slug))){
  const first=catalog.find(p=>!p.deleted&&(p.category===row.slug||p.secondaryCategories?.includes(row.slug)));
  const source=row.cover||first?.photos?.[0]||'';
  const cover=source.startsWith('img/')?'/'+source:source;
  if(/^\/(img|media)\/[a-zA-Z0-9._/-]+$/.test(cover)&&!cover.includes('..')){
   rw.on('main .category-banner img',{element(e){e.setAttribute('src',cover);e.setAttribute('alt','Selección de regalos: '+row.name);for(const a of ['srcset','sizes','width','height'])e.removeAttribute(a)}});
   rw.on('meta[property="og:image"]',{element(e){e.setAttribute('content',SITE+cover)}});
  }else rw.on('main .category-banner img',{element(e){e.remove()}});
 }
 const out=rw.transform(response);const h=new Headers(out.headers);h.delete('ETag');h.delete('Content-Length');h.delete('Last-Modified');h.set('Cache-Control','no-cache');
 if(current&&known.has(current)&&!allowed.has(current))h.set('X-Robots-Tag','noindex, follow');
 return new Response(out.body,{status:out.status,headers:h});
}
