import home from './crm.html';
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'};
const reply=(x,status=200)=>Response.json(x,{status,headers});
const schemas={customers:['name','phone','email','source','notes','account_id'],opportunities:['customer_id','title','amount','status','due','notes'],quotes:['customer_id','title','amount','status','due','notes'],orders:['customer_id','title','amount','status','due','notes','quote_id'],moments:['customer_id','title','due','annual','notes']};
const states={opportunities:['new','quoted','waiting','won','lost'],quotes:['draft','sent','accepted','declined'],orders:['confirmed','preparing','ready','delivered','cancelled']};
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=999999999;
const clean=(v,max=3000)=>typeof v==='string'&&v.trim().length<=max?v.trim():null;
export async function crm(req,env,path){
 if(req.method==='GET'&&(path==='/'||path==='/crm'))return new Response(home,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
 const db=env.DB;
 try{
 if(req.method==='GET'&&path==='/crm/api/accounts'){
  if(!env.REGISTRO)return reply('Registro no disponible',503);
  const {results}=await env.REGISTRO.prepare('SELECT id,nombre,apellido FROM usuarios ORDER BY nombre LIMIT 500').all();return reply(results);
 }
 if(req.method==='GET'&&path==='/crm/api/state'){
  const tables=Object.keys(schemas);const rows=await db.batch([...tables.map(t=>db.prepare('SELECT * FROM crm_'+t+' ORDER BY '+(t==='customers'?'name':'due')+' LIMIT 1000')),db.prepare('SELECT * FROM crm_payments ORDER BY paid_on DESC LIMIT 5000')]);
  return reply(Object.fromEntries([...tables,'payments'].map((t,i)=>[t,rows[i].results])));
 }
 if(req.headers.get('Origin')!==new URL(req.url).origin)return reply('Origen inválido',403);
 if(!['POST','PUT'].includes(req.method))return reply('Método no permitido',405);
 if(!req.headers.get('Content-Type')?.startsWith('application/json'))return reply('Formato inválido',415);
 const raw=await req.text();if(raw.length>20000)return reply('Solicitud demasiado grande',413);const d=JSON.parse(raw);
 if(path==='/crm/api/payments'&&req.method==='POST'){
  if(!money(d.amount)||!d.amount||!date(d.paid_on)||!['Bancolombia','Nequi','Bre-B','Efectivo','Giro','Otro'].includes(d.method))return reply('Revisa el pago',400);
  const r=await db.prepare(`INSERT INTO crm_payments(id,order_id,amount,method,paid_on) SELECT ?,id,?,?,? FROM crm_orders WHERE id=? AND status!='cancelled' AND amount>=?+COALESCE((SELECT SUM(amount) FROM crm_payments WHERE order_id=crm_orders.id),0)`).bind(crypto.randomUUID(),d.amount,d.method,d.paid_on,d.order_id,d.amount).run();return r.meta.changes?reply('Pago registrado',201):reply('Pedido inválido o pago superior al saldo',409);
 }
 const m=path.match(/^\/crm\/api\/([a-z]+)(?:\/([a-f0-9-]{36}))?$/);if(!m||!Object.hasOwn(schemas,m[1]))return reply('Ruta desconocida',404);
 const [,type,id]=m, fields=schemas[type],creating=req.method==='POST'&&!id;if(!creating&&!(req.method==='PUT'&&id))return reply('Ruta inválida',405);
 const vals={};for(const field of fields){let v=d[field];if(field==='amount'){if(!money(v))return reply('Monto inválido',400)}else if(field==='annual'){if(![0,1].includes(v))return reply('Frecuencia inválida',400)}else if(['account_id','quote_id'].includes(field)){v=v==null||v===''?null:clean(v,100);if(v===null&&d[field])return reply('Referencia inválida',400)}else {v=clean(v??'',field==='notes'?3000:200);if(v===null)return reply('Campo inválido',400)}vals[field]=v;}
 if(type==='customers'){
  if(!vals.name|| (vals.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(vals.email))||(vals.phone&&!/^\+?[0-9 ()-]{5,25}$/.test(vals.phone)))return reply('Revisa el cliente',400);
  if(vals.account_id&&(!env.REGISTRO||!await env.REGISTRO.prepare('SELECT id FROM usuarios WHERE CAST(id AS TEXT)=?').bind(vals.account_id).first()))return reply('Cuenta no encontrada',400);
 }else{
  if(!vals.title||!await db.prepare('SELECT id FROM crm_customers WHERE id=?').bind(vals.customer_id).first())return reply('Cliente o título inválido',400);
  if((vals.due&&!date(vals.due))||(type==='moments'&&!date(vals.due))||(states[type]&&!states[type].includes(vals.status)))return reply('Fecha o estado inválido',400);
 }
 if(type==='orders'&&vals.quote_id){const q=await db.prepare('SELECT customer_id,status FROM crm_quotes WHERE id=?').bind(vals.quote_id).first();if(!q||q.customer_id!==vals.customer_id||q.status!=='accepted')return reply('Cotización no aceptada o cliente distinto',400);}
 const table='crm_'+type,values=fields.map(f=>vals[f]);
 if(creating){const next=crypto.randomUUID();await db.prepare(`INSERT INTO ${table}(id,${fields.join(',')}) VALUES (${['id',...fields].map(()=>'?').join(',')})`).bind(next,...values).run();return reply({id:next},201)}
 if(!Number.isSafeInteger(d.revision))return reply('Revisión inválida',400);
 let guard='',args=[];if(type==='orders'){guard=" AND amount>=0 AND ? >= COALESCE((SELECT SUM(amount) FROM crm_payments WHERE order_id=crm_orders.id),0) AND (? != 'cancelled' OR NOT EXISTS(SELECT 1 FROM crm_payments WHERE order_id=crm_orders.id)) AND (customer_id=? OR NOT EXISTS(SELECT 1 FROM crm_payments WHERE order_id=crm_orders.id))";args=[vals.amount,vals.status,vals.customer_id];}
 const r=await db.prepare(`UPDATE ${table} SET ${fields.map(f=>f+'=?').join(',')},revision=revision+1 WHERE id=? AND revision=?${guard}`).bind(...values,id,d.revision,...args).run();return r.meta.changes?reply('Guardado'):reply('Cambio incompatible o registro desactualizado',409);
 }catch(e){console.error('CRM error',e.name);return reply('No se pudo completar la operación. Revisa la migración o los datos duplicados.',503)}
}
