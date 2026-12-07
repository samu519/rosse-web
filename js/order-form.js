// Single optional consultation dialog. Direct WhatsApp links remain usable without JS.
(()=>{'use strict';
 const product=document.querySelector('main .product'),link=product?.querySelector('a.order-link'),details=product?.querySelector('.order-form'),form=details?.querySelector('form');
 if(!link||!details||!form||typeof HTMLDialogElement==='undefined'||typeof HTMLDialogElement.prototype.showModal!=='function')return;
 const dialog=document.createElement('dialog');dialog.className='rosse-shop-dialog';dialog.setAttribute('aria-labelledby','rosse-wa-title');
 const title=document.createElement('h2');title.id='rosse-wa-title';title.textContent='Consulta por WhatsApp';
 const close=document.createElement('button');close.type='button';close.className='rosse-dialog-close';close.setAttribute('aria-label','Cerrar consulta');close.textContent='×';close.onclick=()=>dialog.close();
 const intro=document.createElement('p');intro.textContent='Cuéntanos un poco más si quieres. Todos los campos son opcionales.';
 // Keep actual existing inputs and their validation, but remove duplicated explanatory copy.
 form.querySelectorAll('p').forEach(p=>p.remove());const submit=form.querySelector('button[type=submit]');if(submit)submit.textContent='Continuar a WhatsApp';
 dialog.append(close,title,intro,form);details.remove();document.body.append(dialog);
 let opener=null;dialog.addEventListener('close',()=>{if(opener?.isConnected&&!opener.closest('[hidden]'))opener.focus();else link.focus()});
 document.addEventListener('click',e=>{const a=e.target.closest?.('a.order-link,a.rosse-mobile-primary');if(!a||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;e.preventDefault();e.stopPropagation();opener=a;if(!dialog.open)dialog.showModal()},true);
 form.addEventListener('submit',e=>{e.preventDefault();const url=new URL(link.href),data=new FormData(form);const greeting=(url.searchParams.get('text')||'Hola, Rossé. Quisiera consultar sobre un regalo.').split('\n\n')[0];const date=String(data.get('fecha')||'').split('-').reverse().join('/'),preferences=String(data.get('preferencias')||'').trim();const message=[greeting];if(date)message.push('Fecha de entrega: '+date);if(preferences)message.push('Preferencias o mensaje para la tarjeta: '+preferences);url.searchParams.set('text',message.join('\n'));window.rosseTrackWhatsApp?.('product_form');dialog.close();window.location.assign(url.href)});
})();
