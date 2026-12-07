// Public shopping only. Never stores contact or order details.
(()=>{'use strict';
 const product=document.querySelector('main .product'),primary=product?.querySelector('a.order-link'),secondary=product?.querySelector('a.rosse-order-request-link');
 if(!product||!primary||!secondary)return;
 const bar=document.createElement('nav');bar.className='rosse-mobile-order';bar.setAttribute('aria-label','Acciones de compra');bar.hidden=true;
 const link=(source,text,cls)=>{const a=document.createElement('a');a.href=source.href;a.textContent=text;a.className=cls;return a};
 bar.append(link(secondary,'Solicitar pedido','rosse-mobile-secondary'),link(primary,'Pedir por WhatsApp','rosse-mobile-primary'));document.body.append(bar);
 const small=matchMedia('(max-width:760px)');let visible=true,frame=0;
 function update(){const r=primary.getBoundingClientRect();visible=r.bottom>0&&r.top<innerHeight;const editing=document.activeElement?.matches('input,textarea,select,[contenteditable=true]');const overlay=document.querySelector('#rosse-consent,dialog[open]');const show=small.matches&&!visible&&!editing&&!overlay;bar.hidden=!show;document.body.classList.toggle('rosse-mobile-order-active',show)}
 const schedule=()=>{if(frame)return;frame=requestAnimationFrame(()=>{frame=0;update()})};
 for(const event of ['scroll','resize','focusin','focusout','pageshow'])window.addEventListener(event,schedule,{passive:true});small.addEventListener('change',schedule);
 // Consent and photo viewer dialogs may appear after the page has loaded.
 new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open']});update();
})();
