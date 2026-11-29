(()=>{
'use strict';
const client='496087010444-pvllvedel65ei6fcfcbg82ps8b6e23ij.apps.googleusercontent.com';
const path=location.pathname.replace(/\.html$/,'');
const login=path==='/login/login', profile=path==='/login/mi-perfil';
if(!login&&!profile)return;
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n};
async function setup(){
 const host=document.getElementById('content');if(!host)return;
 if(profile){try{await Rossé.session()}catch{return}}
 const section=node('section');section.style.cssText='margin:20px 0;padding:16px;border:1px solid #98758966;border-radius:16px';
 const title=node('h2',login?'Continúa con Google':'Conecta tu cuenta de Google');section.append(title);
 const note=node('p',login?'Si ya tienes cuenta, inicia sesión con tu contraseña y vincula Google desde Mi perfil.':'Vincula Google usando el mismo correo de tu cuenta.');section.append(note);
 const start=node('button',login?'Mostrar acceso con Google':'Vincular Google');start.type='button';start.className='primary';section.append(start);
 const target=node('div'),status=node('p');status.setAttribute('role','status');section.append(target,status);
 if(login){const form=document.getElementById('loginForm');if(!form)return;form.before(section)}else host.append(section);
 start.onclick=async()=>{start.disabled=true;target.replaceChildren();status.textContent='Preparando acceso…';try{
  const {nonce}=await rosseRequest('/auth/google/nonce','POST',{});
  if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{const s=node('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=()=>{s.remove();reject(Error('No se pudo cargar Google.'))};document.head.append(s)});
  google.accounts.id.initialize({client_id:client,nonce,ux_mode:'popup',auto_select:false,callback:async r=>{try{status.textContent='Verificando…';await rosseRequest(profile?'/auth/google/link':'/auth/google','POST',{credential:r.credential});if(login){const next=new URLSearchParams(location.search).get('next');location.replace(['/login/mi-cuenta','/login/mi-perfil','/login/mis-momentos','/login/club','/login/mis-pedidos','/login/mis-favoritos','/login/notificaciones'].includes(next)?next:'/login/mi-cuenta')}else{status.textContent='Cuenta de Google vinculada.';target.replaceChildren()}}catch(e){status.textContent=e.message;target.replaceChildren();start.disabled=false}}});
  google.accounts.id.renderButton(target,{theme:'outline',size:'large',text:'continue_with',locale:'es',shape:'rectangular',width:Math.min(400,Math.floor(target.clientWidth || 320))});status.textContent='';
 }catch(e){status.textContent=e.message}finally{start.disabled=false}};

 if(login){
   title.remove();
   note.remove();
   start.hidden=true;
   section.style.cssText='width:100%;margin:18px 0;padding:0;border:0';
   target.style.width='100%';

   const observer=new ResizeObserver(()=>{
     if(target.clientWidth>0){
       observer.disconnect();
       start.click();
     }
   });
   observer.observe(target);
 }

}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup);else setup();
})();
