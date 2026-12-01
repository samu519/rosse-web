// Shared navigation and session helpers. API remains authoritative.
const $ = id => document.getElementById(id);
const accountRoutes = new Set(['/login/mi-cuenta','/login/mis-momentos','/login/mi-perfil','/login/club','/login/mis-pedidos','/login/mis-favoritos','/login/notificaciones']);
function safeNext(value) {
  if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//'))return '/login/mi-cuenta';
  try {
    const u=new URL(value,location.origin);
    if(u.origin!==location.origin||!accountRoutes.has(u.pathname))return '/login/mi-cuenta';
    const product=u.searchParams.get('product');
    if(u.pathname==='/login/mis-pedidos'&&product&&(/^\/productos\/[a-z0-9-]+\/[a-z0-9-]+$/.test(product)||/^\/regalo-[a-f0-9-]{36}$/.test(product)))return u.pathname+'?product='+encodeURIComponent(product);
    return u.pathname;
  }catch{return '/login/mi-cuenta';}
}
function currentRoute() { return safeNext(location.pathname.replace(/\.html$/, '').replace(/\/$/, '')+location.search); }
function goLogin() { const next=currentRoute(); location.replace('/login/login?next='+encodeURIComponent(next)+(next.startsWith('/login/mis-pedidos?product=')?'&register=1':'')); }
function setStatus(text='') { $('status').textContent = text; }
function isUnauth(error) { return error.message === 'Inicia sesión'; }
async function protect() {
  try {
    const {usuario} = await Rossé.session();
    $('content').hidden = false; $('logout').hidden = false; setStatus();
    $('logout').onclick = async () => {
      $('logout').disabled = true;
      try { await Rossé.logout(); goLogin(); }
      catch(e) { setStatus(e.message); $('logout').disabled = false; }
    };
    return usuario;
  } catch(e) {
    if(isUnauth(e)) goLogin(); else setStatus(e.message + ' · Recarga para reintentar.');
    return null;
  }
}
async function action(button, fn) {
  if(button.disabled) return;
  button.disabled = true; setStatus();
  try { await fn(); } catch(e) { if(isUnauth(e)) goLogin(); else setStatus(e.message); }
  finally { button.disabled = false; }
}
function el(tag, cls, text) { const n=document.createElement(tag); if(cls)n.className=cls; if(text!==undefined)n.textContent=text; return n; }
// Revalidate protected pages restored from browser history.
window.addEventListener('pageshow', e => { if(e.persisted && $('logout')) { $('content').hidden=true; location.reload(); } });
