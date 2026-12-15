const round=(x)=>Math.round((Number(x)+Number.EPSILON)*100)/100;
const n=(x)=>Number(x)||0;
function totals(d){
 const orders=d.orders.map(o=>{
  const costs=d.costs.filter(x=>x.order===o.id);
  const cost=round(costs.reduce((a,x)=>a+x.amount,0));
  let cash=0,units=0;
  const sales=d.sales.filter(x=>x.order===o.id).sort((a,b)=>a.date.localeCompare(b.date)||a.seq-b.seq).map(s=>{
   const net=s.net;
   const capital=o.closed?round(Math.min(Math.max(0,cost-cash),net)):null;
   const gain=o.closed?round(net-capital):null;
   cash=round(cash+net);units+=s.units;
   return {...s,capital,gain,tithe:o.closed?round(gain*.1):null};
  });
  return {...o,costs,cost,sales,units,cash,unit:cost/o.qty};
 });
 const debts=[];
 for(const x of d.costs)if(x.tithe==='Pendiente')debts.push({id:x.id,order:x.order,date:x.date,name:x.kind,amount:round(x.amount/9)});
 for(const o of orders)for(const x of o.sales)if(x.tithe>0&&!x.paid)debts.push({id:x.id,order:o.id,date:x.date,name:'Diezmo sobre ganancia',amount:x.tithe});
 return {orders,debts};
}
const empty=()=>({orders:[],costs:[],sales:[],payments:[],editor:''});
const json=(x,status=200)=>new Response(JSON.stringify(x),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const sum=(a)=>round(a.reduce((p,c)=>p+c,0));
const id=()=>crypto.randomUUID();
const number=(a,max=1e8)=>{if(a===null||a===''||!Number.isFinite(Number(a))||Number(a)<0||Number(a)>max)throw Error('Revisa los importes.');return Number(a);};
const string=(v,len=100)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>len)throw Error('Completa los campos.');return v.trim();};
const date=(v)=>{if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||!Number.isFinite(Date.parse(v))||new Date(v).toISOString().slice(0,10)!==v)throw Error('Escribe una fecha válida.');return v;};
const rate=(v)=>v===null||v===''||v===undefined?null:number(v);
const methods=['Binance','Zelle','Zinli','Tarjeta de crédito','Efectivo','Transferencia','Otro'];
const method=(v)=>methods.includes(v)?v:'';
const informationalFee=(v)=>v===''||v===null||v===undefined?null:round(number(v));
const currencies=['USDT','USD','Bs'];
function converted(value,currency,rateUsed){
 const original=number(value), cur=currency||'USD';
 if(!currencies.includes(cur))throw Error('Elige la moneda del movimiento.');
 const fx=cur==='Bs'?number(rateUsed):null;
 if(cur==='Bs'&&fx<=0)throw Error('Para bolívares, indica la tasa usada en Bs por dólar.');
 return {original,currency:cur,fx,usd:cur==='Bs'?original/fx:original};
}
const kinds=['Productos','Envío dentro de China','Comisión del pago','Seguro','Envío a Venezuela','Otro'];
function mutate(d,b){
 const f=b.data||{};
 const o=d.orders.find(o=>o.id===f.order);
 if(b.action==='editor-disabled'){
  const email=String(f.email||'').trim().toLowerCase();
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error('Escribe el correo con el que inicia sesión tu socio.');
  d.editor=email;
 }else if(b.action==='order'){
  const qty=number(f.qty), conversion=converted(f.unit,f.currency,f.rate), unit=conversion.usd, name=string(f.name), day=date(f.date), price=number(f.price);
  if(!Number.isInteger(qty)||qty<1||unit<=0)throw Error('La cantidad debe ser entera y el costo mayor que cero.');
  const order=id();d.orders.push({id:order,name,date:day,qty,price,closed:false});
  if(!['Pagado','Pendiente','No aplica'].includes(f.tithe))throw Error('Selecciona el estado del diezmo.');
  d.costs.push({id:id(),order,date:day,kind:'Productos',amount:round(qty*unit),currency:conversion.currency,method:method(f.method),original:round(qty*conversion.original),tithe:f.tithe,rate:rate(f.rate),person:String(f.person||'').trim().slice(0,80)});
 }else if(b.action==='cost'){
  if(!o||o.closed)throw Error('Selecciona un pedido con costos abiertos.');
  if(!kinds.includes(f.kind)||f.kind==='Productos'||!['Pagado','Pendiente','No aplica'].includes(f.tithe))throw Error('Selecciona el tipo de gasto y su diezmo.');
  const conversion=converted(f.amount,f.currency,f.rate),amount=round(conversion.usd);if(!amount)throw Error('El pago debe ser mayor que cero.');
  d.costs.push({id:id(),order:o.id,date:date(f.date),kind:f.kind,amount,currency:conversion.currency,method:method(f.method),original:conversion.original,tithe:f.tithe,rate:rate(f.rate),person:String(f.person||'').trim().slice(0,80)});
 }else if(b.action==='editOrder'){
  if(!o)throw Error('No encontré ese pedido.');
  o.name=string(f.name);o.price=number(f.price);
 }else if(b.action==='editCost'){
  const x=d.costs.find(x=>x.id===f.record);
  if(!x||!o||o.closed||x.order!==o.id)throw Error('Solo se pueden corregir pagos de pedidos abiertos.');
  if(d.payments.some(p=>p.items.some(k=>k.id===x.id)))throw Error('Ese pago ya figura en el historial de diezmos.');
  const conversion=converted(f.amount,f.currency,f.rate),amount=round(conversion.usd);
  if(!amount||!['Pagado','Pendiente','No aplica'].includes(f.tithe))throw Error('Revisa monto y estado.');
  Object.assign(x,{amount,original:conversion.original,currency:conversion.currency,method:method(f.method),rate:rate(f.rate),tithe:f.tithe,date:date(f.date)});
 }else if(b.action==='editSale'){
  const x=d.sales.find(x=>x.id===f.record);
  if(!x||!o||x.order!==o.id||d.sales.some(y=>y.order===o.id&&y.paid))throw Error('No se puede cambiar una venta si ese pedido tiene diezmos de ganancia ya pagados.');
  const left=o.qty-d.sales.filter(y=>y.order===o.id&&y.id!==x.id).reduce((a,y)=>a+y.units,0);
  const units=number(f.units), conversion=converted(f.net,f.currency||'USDT',f.exchange),net=round(conversion.usd), day=date(f.date);
  if(!units||!Number.isInteger(units)||units>left||!net||day<o.date)throw Error('Revisa cantidad, fecha y monto neto.');
  Object.assign(x,{units,net,currency:conversion.currency,method:method(f.method),fee:informationalFee(f.fee),original:conversion.original,date:day,bs:f.bs===''?null:round(number(f.bs)),bcv:rate(f.bcv),exchange:rate(f.exchange)});
 }else if(b.action==='close'){
  if(!o||o.closed)throw Error('El pedido ya está cerrado.');
  o.closed=true;
 }else if(b.action==='sale'){
  if(!o)throw Error('Selecciona un pedido.');
  const units=number(f.units), conversion=converted(f.net,f.currency||'USDT',f.exchange),net=round(conversion.usd), day=date(f.date);
  if(!Number.isInteger(units)||units<1||units>o.qty-d.sales.filter(x=>x.order===o.id).reduce((a,x)=>a+x.units,0))throw Error('La cantidad supera las unidades disponibles o no es válida.');
  if(day<o.date)throw Error('La fecha de venta no puede ser anterior al pedido.');
  const settledDates=d.sales.filter(x=>x.order===o.id&&x.paid).map(x=>x.date);
  if(settledDates.some(x=>x>day))throw Error('Esa fecha es anterior a un diezmo de venta ya pagado en este pedido.');
  if(!net)throw Error('Indica el monto neto que realmente recibiste.');
  d.sales.push({id:id(),order:o.id,date:day,units,net,currency:conversion.currency,method:method(f.method),fee:informationalFee(f.fee),original:conversion.original,bs:f.bs===''||f.bs===undefined?null:round(number(f.bs)),bcv:rate(f.bcv),exchange:rate(f.exchange),seq:d.sales.length+1,paid:false});
 }else if(b.action==='pay'){
  const list=totals(d).debts;
  const selected=list.filter(x=>Array.isArray(f.ids)&&f.ids.includes(x.id));
  if(!selected.length||selected.length!==new Set(f.ids).size)throw Error('La lista de diezmos cambió. Revisa el resumen antes de marcar.');
  const ids=selected.map(x=>x.id), day=date(f.date);
  d.costs.filter(x=>ids.includes(x.id)).forEach(x=>x.tithe='Pagado');
  d.sales.filter(x=>ids.includes(x.id)).forEach(x=>x.paid=true);
  d.payments.push({id:id(),date:day,total:sum(selected.map(x=>x.amount)),items:selected});
 }else throw Error('Acción desconocida.');
 return d;
}

export {empty,mutate,totals};
