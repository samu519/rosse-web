/* Rossé Insights v1 — analytics only after explicit opt-in. */
(() => {
 'use strict';
 if(window.rosseInsights)return;
 const cfg=window.rosseInsightsConfig||{}, key='rosse-analytics-consent-v1';
 const path=location.pathname.replace(/\.html$/,'');
 const privatePage=/^\/(?:login(?:\/|$)|mi-(?:cuenta|perfil)(?:\/|$)|mis-momentos(?:\/|$)|admin(?:\/|$)|api(?:\/|$))/.test(path)||location.hostname.startsWith('admin.');
 let allowed=false, started=false, initialized=false;
 const read=()=>{try{return localStorage.getItem(key)}catch{return null}};
 const save=v=>{try{localStorage.setItem(key,v)}catch{}};
 const dl=window.dataLayer=window.dataLayer||[];
 const gtag=window.gtag=function(){dl.push(arguments)};
 const direct=/^G-[A-Z0-9]+$/.test(cfg.ga4||'');
 const fields=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_source_platform'];
 const cleanURL=()=>{const u=new URL(location.origin+location.pathname);for(const k of fields){const v=new URLSearchParams(location.search).get(k);if(v&&/^[a-zA-Z0-9_-]{1,100}$/.test(v))u.searchParams.set(k,v)}return u.href};
 const referrer=()=>{try{return new URL(document.referrer).origin}catch{return ''}};
 const pageType=()=>document.body.classList.contains('shop-product')?'product':document.body.classList.contains('shop-category')?'collection':path.startsWith('/blog/')||path.startsWith('/revista-')?'magazine':path==='/'?'home':'other';
 const product=()=>document.querySelector('.product h1')?.textContent.trim().slice(0,100)||'';
 const load=(src,id)=>{if(document.getElementById(id))return;const s=document.createElement('script');s.id=id;s.async=true;s.src=src;document.head.append(s)};
 function track(event,params={}){if(!allowed||privatePage||!started)return;const data={page_path:location.pathname,page_type:pageType(),...params};if(direct)gtag('event',event,data);else dl.push({event,...data});}
 window.rosseInsights={track};
 window.rosseTrackWhatsApp=placement=>track('whatsapp_click',{placement,product_name:product()});
 function start(){if(started||privatePage||!allowed)return;started=true;
  gtag('consent','default',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  gtag('consent','update',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});
  if(direct){gtag('js',new Date());gtag('config',cfg.ga4,{page_location:cleanURL(),page_referrer:referrer(),allow_google_signals:false,allow_ad_personalization_signals:false});load('https://www.googletagmanager.com/gtag/js?id='+cfg.ga4,'rosse-ga4');}
  else {dl.push({'gtm.start':Date.now(),event:'gtm.js'});load('https://www.googletagmanager.com/gtm.js?id=GTM-T5Z5DGN7','rosse-gtm');}
  // Do not record URLs containing non-campaign parameters (e.g. search input).
  const safeQuery=[...new URLSearchParams(location.search)].every(([k,v])=>fields.includes(k)&&/^[a-zA-Z0-9_-]{1,100}$/.test(v));
  if(/^[a-z0-9]{5,32}$/i.test(cfg.clarity||'')&&safeQuery&&!location.hash){
   document.querySelectorAll('form,input,textarea,select,#medios-de-pago,[data-copy]').forEach(e=>e.setAttribute('data-clarity-mask','true'));
   window.clarity=window.clarity||function(){(window.clarity.q=window.clarity.q||[]).push(arguments)};
   window.clarity('consentv2',{analytics_Storage:'granted',ad_Storage:'denied'});
   load('https://www.clarity.ms/tag/'+cfg.clarity,'rosse-clarity');
  }
  if(!initialized){initialized=true;observe();}
 }
 function observe(){
  const type=pageType(), name=product();
  if(type==='product')track('view_item',{items:[{item_id:path,item_name:name}]});
  if(type==='collection'){const items=[...document.querySelectorAll('.listing a.card')].slice(0,100).map(a=>({item_id:new URL(a.href).pathname,item_name:(a.querySelector('h3')?.textContent.trim()||a.querySelector('img')?.alt||'Producto').slice(0,100)}));if(items.length)track('view_item_list',{item_list_name:document.querySelector('main h1')?.textContent.trim().slice(0,100)||'Productos',items});}
  if(document.querySelector('.editorial-article'))track('view_article',{article_path:path});
  const seen=new Set();let scrollQueued=false;
  function once(k,event,params){if(seen.has(k))return;seen.add(k);track(event,params)}
  function scroll(){if(scrollQueued)return;scrollQueued=true;requestAnimationFrame(()=>{scrollQueued=false;const total=document.documentElement.scrollHeight-innerHeight;if(total<=100)return;const pct=Math.max(0,Math.min(100,scrollY/total*100));for(const n of [25,50,75,90])if(pct>=n)once('scroll'+n,'scroll_depth',{percent_scrolled:n});});}
  addEventListener('scroll',scroll,{passive:true});
  if('IntersectionObserver'in window){const pay=document.querySelector('#medios-de-pago');if(pay){const ob=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)){once('payments','view_payment_methods',{});ob.disconnect()}},{threshold:0.1});ob.observe(pay)}}
  document.addEventListener('click',e=>{const el=e.target.closest?.('a,button');if(!el)return;
   if(el.matches('.thumbs button')||el.closest('.photo-grid'))track('view_gallery',{placement:el.closest('.thumbs')?'product':'gallery',product_name:name});
   if(el.matches('.slider-prev,.slider-next,.slider-dots button,.slider-toggle'))track('carousel_interaction',{placement:el.matches('.slider-prev')?'previous':el.matches('.slider-next')?'next':el.matches('.slider-toggle')?'toggle':'dot'});
   
   if(el.matches('a[href]')){let u;try{u=new URL(el.href)}catch{return}
    if(['wa.me','api.whatsapp.com','web.whatsapp.com'].includes(u.hostname)){window.rosseTrackWhatsApp(el.closest('.rosse-whatsapp-float')?'floating_button':el.closest('#medios-de-pago')?'payment_confirmation':el.closest('.product')?'product_link':el.closest('footer')?'footer':el.closest('header')?'navigation':'content');return}
    if(u.origin===location.origin&&/^\/productos\/[^/]+\/[^/]+/.test(u.pathname)&&!el.closest('.photo-grid')){const placement=el.closest('.favorite-grid')?'favorites':el.closest('.home-slider')?'carousel':el.closest('.listing')?'catalogue':'content';track('select_item',{placement,item_list_name:placement,items:[{item_id:u.pathname,item_name:(el.querySelector('h3,img')?.textContent.trim()||el.querySelector('img')?.alt||u.pathname).slice(0,100)}]});}
   }
  },true);
  document.addEventListener('focusin',e=>{if(e.target.closest?.('.order-form form,.contact-form'))once('order','begin_order',{placement:e.target.closest('.contact-form')?'contact_form':'product_form',product_name:name})});
  document.addEventListener('change',e=>{if(e.target.matches('#ocasion,#presupuesto'))track('filter_products',{filter_type:e.target.id,filter_value:e.target.value.slice(0,50)})});
  let timer;document.addEventListener('input',e=>{if(e.target.id!=='buscar')return;clearTimeout(timer);timer=setTimeout(()=>{if(e.target.value.trim())track('catalog_search',{search_length_bucket:e.target.value.trim().length<=10?'short':'long'});},800)});
 }
 function preferences(){
  if(document.getElementById('rosse-consent'))return;
  const panel=document.createElement('section');panel.id='rosse-consent';panel.setAttribute('aria-label','Preferencias de privacidad');panel.innerHTML='<strong>Tu privacidad importa</strong><p>Con tu permiso usamos Google Analytics y Microsoft Clarity para conocer cómo se usa Rossé. No son necesarios para comprar. Puedes cambiar tu decisión en cualquier momento.</p><div><button type="button" data-choice="denied">Rechazar</button><button type="button" data-choice="granted">Aceptar analítica</button></div>';
  panel.addEventListener('click',e=>{const choice=e.target.dataset.choice;if(!choice)return;save(choice);if(choice==='denied'&&started){allowed=false;gtag('consent','update',{analytics_storage:'denied',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});window.clarity?.('consentv2',{analytics_Storage:'denied',ad_Storage:'denied'});for(const c of document.cookie.split(';')){const n=c.split('=')[0].trim();if(/^(_ga(?:_|$)|_gid$|_gat|_clck$|_clsk$)/.test(n))for(const domain of ['', ';domain='+location.hostname,';domain=.rossetienda.online'])document.cookie=n+'=;Max-Age=0;path=/'+domain;}location.reload();return;}allowed=choice==='granted';panel.remove();if(allowed)start()});document.body.append(panel);
 }
 function init(){const b=document.createElement('button');b.type='button';b.className='rosse-privacy-settings';b.textContent='Preferencias de privacidad';b.onclick=preferences;(document.querySelector('footer')||document.body).append(b);if(privatePage)return;allowed=read()==='granted';if(allowed)start();else if(read()!=='denied')preferences()}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
