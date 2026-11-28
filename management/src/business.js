import page from './business.html';
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'};
const reply=(x,status=200)=>Response.json(x,{status,headers});
const str=(v,n=200)=>typeof v==='string'&&v.trim().length<=n?v.trim():null;
const int=(v,min=0)=>Number.isSafeInteger(v)&&v>=min&&v<=999999999;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const token64=v=>btoa(String.fromCharCode(...new Uint8Array(v))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const enc=new TextEncoder();
async function analytics(env,days){
 if(!env.GA4_SERVICE_ACCOUNT||!/^\d+$/.test(env.GA4_PROPERTY_ID||''))return reply('Configura GA4 en el servidor.',503);
 const sa=JSON.parse(env.GA4_SERVICE_ACCOUNT),now=Math.floor(Date.now()/1000),aud='https://oauth2.googleapis.com/token';
 const jwt=token64(enc.encode(JSON.stringify({alg:'RS256',typ:'JWT'})))+'.'+token64(enc.encode(JSON.stringify({iss:sa.client_email,scope:'https://www.googleapis.com/auth/analytics.readonly',aud,iat:now,exp:now+300})));
 const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(sa.private_key.replace(/-----[^-]+-----|\s/g,'')),c=>c.charCodeAt(0)),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['sign']);
 const assertion=jwt+'.'+token64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key,enc.encode(jwt)));
 const auth=await fetch(aud,{method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion})});if(!auth.ok)return reply('No se pudo autenticar GA4.',502);const {access_token}=await auth.json();
 const dateRanges=[{startDate:`${days}daysAgo`,endDate:'yesterday'}];
 const report=(dimension,metric)=>({dateRanges,dimensions:[{name:dimension}],metrics:[{name:metric}],orderBys:[{metric:{metricName:metric},desc:true}],limit:25});
 const res=await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${env.GA4_PROPERTY_ID}:batchRunReports`,{method:'POST',headers:{Authorization:'Bearer '+access_token,'Content-Type':'application/json'},body:JSON.stringify({requests:[report('sessionSourceMedium','sessions'),report('pagePath','screenPageViews'),report('eventName','eventCount'),report('sessionCampaignName','sessions'),{...report('date','sessions'),limit:90,orderBys:[{dimension:{dimensionName:'date'}}]}]})});if(!res.ok){
 const failure = await res.json().catch(()=>({}));
 const code = failure.error?.status || 'UNKNOWN';
 const message = failure.error?.message || 'Sin detalles';
 return reply(`GA4 (${res.status} / ${code}): ${message}`,502);
}const {reports}=await res.json();return reply(reports.map(r=>({dimension:r.dimensionHeaders[0].name,metric:r.metricHeaders[0].name,rows:(r.rows||[]).map(x=>[x.dimensionValues[0].value,x.metricValues[0].value])})));
}
export async function business(req,env,path){
 if(req.method==='GET'&&path==='/business')return new Response(page,{headers:{...headers,'Content-Type':'text/html;charset=utf-8'}});
 const db=env.DB;try{
 if(req.method==='GET'&&path==='/business/api/ga4'){const d=Number(new URL(req.url).searchParams.get('days')||7);return analytics(env,[7,30,90].includes(d)?d:7);}
 if(req.method==='GET'&&path==='/business/api/state'){
 const queries={suppliers:'SELECT * FROM biz_suppliers ORDER BY name',stock:'SELECT s.*,COALESCE((SELECT SUM(quantity) FROM biz_movements WHERE item_id=s.id),0) AS available FROM biz_stock s ORDER BY name',movements:'SELECT * FROM biz_movements ORDER BY created_at DESC LIMIT 100',expenses:'SELECT * FROM biz_expenses ORDER BY paid_on DESC LIMIT 200',campaigns:'SELECT * FROM biz_campaigns ORDER BY created_at DESC',orders:`SELECT o.id,o.title,o.amount,o.status,c.source,COALESCE((SELECT SUM(amount) FROM crm_payments WHERE order_id=o.id),0) paid,k.amount cost,k.revision cost_revision,a.campaign_id,a.reference,a.revision attribution_revision FROM crm_orders o JOIN crm_customers c ON c.id=o.customer_id LEFT JOIN biz_costs k ON k.order_id=o.id LEFT JOIN biz_attribution a ON a.order_id=o.id ORDER BY o.due DESC LIMIT 200`,totals:`SELECT (SELECT COALESCE(SUM(amount),0) FROM crm_payments) receipts,(SELECT COALESCE(SUM(amount),0) FROM biz_expenses) expenses,(SELECT COALESCE(SUM(amount),0) FROM crm_orders WHERE status!='cancelled') booked`,sources:`SELECT COALESCE(NULLIF(c.source,''),'Sin registrar') source,COUNT(*) orders,SUM(o.amount) booked FROM crm_orders o JOIN crm_customers c ON c.id=o.customer_id WHERE o.status!='cancelled' GROUP BY 1 ORDER BY booked DESC`};const keys=Object.keys(queries);const rows=await db.batch(keys.map(k=>db.prepare(queries[k])));return reply(Object.fromEntries(keys.map((k,i)=>[k,rows[i].results])));}
 if(req.headers.get('Origin')!==new URL(req.url).origin)return reply('Origen inválido',403);
 if(req.method!=='POST'||!req.headers.get('Content-Type')?.startsWith('application/json'))return reply('Método o formato inválido',405);
 const raw=await req.text();if(raw.length>12000)return reply('Solicitud demasiado grande',413);const d=JSON.parse(raw),id=crypto.randomUUID();let q,args;
 const exists=async(table,id)=>typeof id==='string'&&!!await db.prepare(`SELECT 1 FROM ${table} WHERE id=?`).bind(id).first();
 switch(path){
 case '/business/api/suppliers':if(!str(d.name)||str(d.contact)===null||str(d.notes,1000)===null)return reply('Revisa proveedor',400);q='INSERT INTO biz_suppliers VALUES(?,?,?,?)';args=[id,str(d.name),str(d.contact),str(d.notes,1000)];break;
 case '/business/api/stock':if(!str(d.name)||!str(d.unit,30)||!int(d.minimum)||d.supplier_id&&!await exists('biz_suppliers',d.supplier_id))return reply('Revisa material',400);q='INSERT INTO biz_stock VALUES(?,?,?,?,?)';args=[id,str(d.name),str(d.unit,30),d.minimum,d.supplier_id||null];break;
 case '/business/api/movements':if(!int(Math.abs(d.quantity),1)||!Number.isSafeInteger(d.quantity)||!str(d.reason)||!await exists('biz_stock',d.item_id))return reply('Revisa movimiento',400);q='INSERT INTO biz_movements(id,item_id,quantity,reason) VALUES(?,?,?,?)';args=[id,d.item_id,d.quantity,str(d.reason)];break;
 case '/business/api/expenses':if(!str(d.description)||!int(d.amount,1)||!date(d.paid_on)||!['Materiales','Empaque','Transporte','Servicios','Publicidad','Otros'].includes(d.category)||d.order_id&&!await exists('crm_orders',d.order_id))return reply('Revisa gasto',400);q='INSERT INTO biz_expenses VALUES(?,?,?,?,?,?)';args=[id,str(d.description),d.amount,d.paid_on,d.category,d.order_id||null];break;
 case '/business/api/costs':case '/business/api/attribution':{
 if(!await exists('crm_orders',d.order_id)||!int(d.revision))return reply('Pedido inválido',400);
 const cost=path.endsWith('costs');if(cost?!int(d.amount):((d.campaign_id&&!await exists('biz_campaigns',d.campaign_id))||str(d.reference,80)===null))return reply('Datos inválidos',400);
 const table=cost?'biz_costs':'biz_attribution',fields=cost?['amount']:['campaign_id','reference'],vals=cost?[d.amount]:[d.campaign_id||null,str(d.reference,80)];
 if(d.revision===0){q=`INSERT OR IGNORE INTO ${table}(order_id,${fields.join(',')}) VALUES (${['?',...fields.map(()=>'?')].join(',')})`;args=[d.order_id,...vals]}else{q=`UPDATE ${table} SET ${fields.map(f=>f+'=?').join(',')},revision=revision+1 WHERE order_id=? AND revision=?`;args=[...vals,d.order_id,d.revision]}break;}
 case '/business/api/campaigns':if(![d.name,d.source,d.medium,d.content].every(x=>typeof x==='string'&&/^[a-z0-9_-]{1,80}$/.test(x))||typeof d.path!=='string'||!/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$/.test(d.path))return reply('Campaña inválida',400);q='INSERT INTO biz_campaigns(id,name,source,medium,content,path) VALUES(?,?,?,?,?,?)';args=[id,d.name,d.source,d.medium,d.content,d.path];break;
 default:return reply('Ruta desconocida',404);
 }const result=await db.prepare(q).bind(...args).run();return result.meta.changes?reply('Guardado',201):reply('Registro desactualizado',409);
 }catch(e){console.error('Business operation failed',e.name);return reply('Operación no completada. Revisa datos, saldo de inventario o configuración.',409)}
}
