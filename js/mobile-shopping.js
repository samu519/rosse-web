// Rossé 4.1.1 — simplify the rendered storefront, including live D1 products.
(()=>{'use strict';
 const product=document.querySelector('main .product');
 for(const card of document.querySelectorAll('main.catalog .grid > .listing > a.card')){
  const host=card.parentElement,details=[...host.querySelectorAll(':scope > details')];
  host.dataset.rosseSearch=details.map(d=>d.textContent).join(' ');
  details.forEach(d=>d.remove());
  if(!card.querySelector('.rosse-card-more')){const more=document.createElement('span');more.className='rosse-card-more';more.textContent='Ver más';card.append(more)}
 }
 if(!product)return;
 const primary=product.querySelector('a.order-link'),secondary=product.querySelector('a.rosse-order-request-link'),h1=product.querySelector('h1');
 const gallery=product.querySelector(':scope > div:first-child'),info=product.querySelector(':scope > div:nth-child(2)');
 if(h1&&info){const row=document.createElement('div');row.className='rosse-product-title';h1.before(row);row.append(h1);const existing=product.querySelector('.rosse-fav-detail');if(existing)row.append(existing)}
 if(gallery&&info){
  const details=[...info.querySelectorAll('details:not(.order-form)')].filter(d=>d.querySelector('ul,ol')&&/incluye|detalles del diseño|contenido/i.test(d.querySelector('summary')?.textContent||''));
  if(details.length){const contents=document.createElement('section');contents.className='rosse-product-contents';const title=document.createElement('h2');title.textContent='Qué incluye';contents.append(title);for(const d of details){for(const child of [...d.children])if(child.tagName!=='SUMMARY')contents.append(child);d.remove()}
   const desktop=matchMedia('(min-width:761px)');const place=()=>{(desktop.matches?gallery:info).append(contents)};place();desktop.addEventListener('change',place);
  }
  // Remove redundant links after server-side product specification rendering.
  product.querySelectorAll('.order-note').forEach(n=>n.remove());
 }
 if(!primary||!secondary)return;
 primary.textContent='Consultar por WhatsApp';secondary.textContent='Solicitar pedido en la web';
 const hint=document.createElement('p');hint.className='rosse-web-order-hint';hint.textContent='Envía tu solicitud desde Mi Rossé y consulta su estado en tu cuenta.';secondary.after(hint);const policies=product.querySelector('.rosse-commercial-note');if(policies)hint.after(policies);
 const bar=document.createElement('nav');bar.className='rosse-mobile-order';bar.setAttribute('aria-label','Acciones de compra');bar.hidden=true;
 const link=(source,text,cls)=>{const a=document.createElement('a');a.href=source.href;a.textContent=text;a.className=cls;return a};
 bar.append(link(secondary,'Pedir en la web','rosse-mobile-secondary'),link(primary,'Consultar por WhatsApp','rosse-mobile-primary'));document.body.append(bar);
 const small=matchMedia('(max-width:760px)');let frame=0;
 function update(){const r=primary.getBoundingClientRect(),visible=r.bottom>0&&r.top<innerHeight;const editing=document.activeElement?.matches('input,textarea,select,[contenteditable=true]');const overlay=document.querySelector('#rosse-consent,dialog[open]');const show=small.matches&&!visible&&!editing&&!overlay;if(bar.hidden===show)bar.hidden=!show;document.body.classList.toggle('rosse-mobile-order-active',show)}
 const schedule=()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;update()})};
 for(const event of ['scroll','resize','focusin','focusout','pageshow'])window.addEventListener(event,schedule,{passive:true});small.addEventListener('change',schedule);
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});update();
})();
