// Shared, UTC-independent Colombian calendar calculations.
function bogotaDay(ms=Date.now()){return new Date(ms-5*3600000).toISOString().slice(0,10)}
function shiftDay(day,n){const d=new Date(day+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)}
function momentOccurrence(m,day){
 const valid=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
 if(!valid(m.fecha))return null;
 if(!m.es_anual)return m.fecha>=day?m.fecha:null;
 const year=Number(day.slice(0,4));
 for(let y=year;y<=year+8;y++){const x=String(y)+m.fecha.slice(4);if(valid(x)&&x>=day)return x}return null;
}
function momentNotices(rows,day){return rows.flatMap(m=>{const occurrence=momentOccurrence(m,day),lead=Number(m.dias_aviso);if(!occurrence||!Number.isInteger(lead)||lead<0||lead>30||occurrence>shiftDay(day,lead))return [];return [{key:`moment:${m.id}:${occurrence}`,title:'Una fecha especial se acerca',text:`${m.titulo} · ${occurrence}`,href:'/login/mis-momentos',date:occurrence,kind:'moment'}]})}
export {bogotaDay,shiftDay,momentNotices};
