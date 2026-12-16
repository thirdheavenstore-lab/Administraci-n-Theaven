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
const $=s=>document.querySelector(s);
let dayReference=null;
let state=null, tab='inicio', busy=false, period='', refreshing=false, dirty=false;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Caracas'}).format(new Date());
const fmt=(x,p=2)=>Number(x).toLocaleString('es-VE',{minimumFractionDigits:p,maximumFractionDigits:p});
const usd=x=>'$'+fmt(x), usdt=x=>fmt(x)+' USDT';
const el=(x)=>esc(x);
const money=(name,label,extra='')=>'<label>'+label+'<input name="'+name+'" type="number" min="0" step="any" '+extra+'></label>';
const text=(name,label,extra='')=>'<label>'+label+'<input name="'+name+'" '+extra+'></label>';
const dt=()=>'<label>Fecha<input name="date" type="date" required value="'+today()+'"></label>';
const statuses='<label>Diezmo de este pago<select name="tithe" required><option value="">Elige una opción</option><option>Pagado</option><option>Pendiente</option><option>No aplica</option></select></label>';
const statusHelp='<small>«No aplica» si este pago salió de plata que ya pasó por el diezmo.</small>';
const sum=(a)=>round(a.reduce((p,c)=>p+c,0));
const b=(label)=>'<button class="primary" type="submit">'+label+'</button>';
const ordersSelect=(list)=>'<label>Pedido<select name="order" required><option value="">Selecciona el producto</option>'+list.map(o=>'<option value="'+el(o.id)+'">'+el(o.name)+' · '+el(o.date)+'</option>').join('')+'</select></label>';
const box=(title,body)=>'<section class="panel"><h2>'+title+'</h2>'+body+'</section>';
const form=(action,fields,label,foot='')=>'<form data-action="'+action+'"><div class="grid">'+fields+'</div>'+foot+'<div class="row">'+b(label)+'</div></form>';
const hidden=(key,value)=>'<input type="hidden" name="'+key+'" value="'+el(value)+'">';
const editDate=(value)=>'<label>Fecha<input name="date" type="date" required value="'+el(value)+'"></label>';
const selectedStatus=(value)=>statuses.replace('<option>'+value+'</option>','<option selected>'+value+'</option>');
const editCost=(o,c)=>'<details><summary>Corregir este pago</summary>'+form('editCost',hidden('order',o.id)+hidden('record',c.id)+editDate(c.date)+money('amount','Monto real','required value="'+el(c.original??c.amount)+'"')+currency(c.currency||'USD')+method(c.method)+money('rate','Tasa aplicada (Bs por dólar)','value="'+el(c.rate)+'"')+selectedStatus(c.tithe),'Guardar corrección')+'</details>';
const editSale=(s)=>'<details><summary>Corregir venta</summary>'+form('editSale',hidden('order',s.order)+hidden('record',s.id)+editDate(s.date)+money('units','Unidades','required value="'+el(s.units)+'"')+money('net','Monto neto que recibiste','required value="'+el(s.original??s.net)+'"')+currency(s.currency||'USDT')+method(s.method)+fee(s.fee)+money('bs','Bolívares cobrados','value="'+el(s.bs)+'"')+money('bcv','Tasa BCV','value="'+el(s.bcv)+'"')+money('exchange','Tasa aplicada / Binance (Bs por dólar)','value="'+el(s.exchange)+'"'),'Guardar corrección')+'</details>';
const currency=(v='USDT')=>'<label>Moneda del movimiento<select name="currency"><option value="USDT" '+(v==='USDT'?'selected':'')+'>Binance (USDT)</option><option value="USD" '+(v==='USD'?'selected':'')+'>Dólares en divisa (USD)</option><option value="Bs" '+(v==='Bs'?'selected':'')+'>Bolívares (Bs)</option></select></label>';
const originalMoney=(x,key)=>{const amount=x.original??x[key];return x.currency==='Bs'?fmt(amount)+' Bs':x.currency==='USD'?usd(amount)+' en divisa':usdt(amount);};
const method=(v='Binance')=>'<label>Forma de pago<select name="method">'+['Binance','Zelle','Zinli','Tarjeta de crédito','Efectivo','Transferencia','Otro'].map(k=>'<option '+(k===v?'selected':'')+'>'+k+'</option>').join('')+'</select></label>';
const fee=(v)=>money('fee','Comisión ya descontada del neto (USD), opcional','value="'+el(v)+'"');
const refInputs=()=>'<label>Tipo de referencia (opcional)<select name="refKind"><option value="">Sin referencia</option><option>BCV</option><option>USDT compra</option><option>USDT venta</option><option>Otra referencia</option></select></label>'+money('dayRate','Referencia del día (Bs, opcional)');
const refLine=(x)=>x.reference?' · Ref. '+el(x.reference.kind)+': '+fmt(x.reference.value)+' Bs ('+el(x.reference.date)+')':'';
const amountTag=(o)=>o.closed?'Costos completos':'Costos abiertos';
function capitalCard(g,w){
 const target=g?.target??5000;
 const title='Meta de capital: '+usd(target);
 const change=w?'<details><summary>Cambiar meta</summary>'+form('capital_target',money('target','Nueva meta (USD)','required value="'+el(target)+'"') ,'Guardar meta','<p><small>Se conserva el capital que ya llevan. Este cambio se comparte con tu socio.</small></p>')+'</details>':'';
 if(!g?.initialized)return box(title,'<p>Aún falta fijar cuánto capital tiene THEAVEN hoy. El avance no empieza en cero a menos que ese sea su saldo.</p>'+(w?form('capital_start',money('amount','Capital de trabajo actual (USD)','required'),'Guardar punto de partida','<p><small>Usa el dinero disponible más la mercancía al costo, menos las deudas. Reserva los diezmos pendientes al calcular ese monto.</small></p>'):'')+change);
 const pct=Math.max(0,g.total/g.target*100);
 const label=fmt(pct,1)+' %';
 const prefix='<div class="row"><p><b>'+usd(g.total)+'</b> de '+usd(g.target)+'</p><b>'+label+'</b></div><progress class="capital-progress" max="'+g.target+'" value="'+Math.max(0,Math.min(g.total,g.target))+'" aria-label="Avance hacia la meta de capital">'+label+'</progress>';
 const summary='<p><strong>'+(g.total>=g.target?'¡Meta alcanzada! Puedes poner una nueva.':'Faltan '+usd(g.target-g.total))+'</strong></p><small>Capital estimado: punto de partida '+usd(g.initial)+' · aportes y ajustes '+usd(g.contributions)+' · ganancias netas retenidas '+usd(g.retained)+'. No vuelve a contar capital recuperado ni ventas brutas.</small>';
 const edits=w?'<details><summary>Agregar aporte o ajuste</summary>'+form('capital_add','<label>Movimiento<select name="kind"><option>Aporte neto</option><option>Ajuste o retiro</option></select></label><label>Monto (USD)<input type="number" name="amount" step="0.01" required></label><label>Nota (obligatoria al ajustar)<input name="note" maxlength="100"></label>','Guardar movimiento','<p><small>Para un aporte, escribe lo nuevo después del diezmo. Para descontar un retiro o un gasto fuera de pedidos, usa un monto negativo. Reinvertir plata que ya era de THEAVEN no es otro aporte.</small></p>')+'</details>':'';
 const history=g.entries?.length?'<details><summary>Ver movimientos de capital</summary><ul class="history">'+g.entries.slice().reverse().map(x=>'<li><b>'+el(x.kind)+' · '+usd(x.amount)+'</b><br><small>'+el(x.at.slice(0,10))+' · '+el(x.actor)+(x.note?' · '+el(x.note):'')+'</small></li>').join('')+'</ul></details>':'';
 return box(title,prefix+summary+change+edits+history);
}
function render(){
 if(!state)return;
 const {data:d,writable:w,owner}=state;
 const {orders,debts}=totals(d);
 const recoverable=round(sum(orders.flatMap(o=>o.sales.filter(s=>s.gain!==null).map(s=>s.net-s.tithe)))-sum(debts.filter(x=>x.name!=='Diezmo sobre ganancia').map(x=>x.amount)));
 const nav=document.querySelectorAll('nav button');nav.forEach(x=>x.dataset.tab===tab?x.setAttribute('aria-current','page'):x.removeAttribute('aria-current'));
 $('#access').textContent=owner?'Privado · Administrador':w?'Privado · Editor':'Privado · Solo lectura';
 let html='';
 if(tab==='inicio'){
  const sales=orders.flatMap(o=>o.sales).filter(x=>!period||x.date.startsWith(period));
  const expenses=d.costs.filter(x=>!period||x.date.startsWith(period));
  const tile=(k,v,extra='')=>'<article class="tile '+extra+'">'+k+'<strong>'+v+'</strong></article>';
  html=capitalCard(state.capitalGoal,w)+'<label class="period">Mes del resumen<input type="month" id="period" value="'+el(period)+'"></label><div class="tiles">'+[tile('Cobrado neto equivalente',usd(sum(sales.map(x=>x.net)))),tile('Costos pagados',usd(sum(expenses.map(x=>x.amount)))),tile('Capital recuperado',usd(sum(sales.map(x=>x.capital??0)))),tile('Ganancia después de su diezmo',usd(sum(sales.map(x=>x.gain===null?0:round(x.gain-x.tithe))))),tile('Diezmo pendiente · todos los meses',usd(sum(debts.map(x=>x.amount))),'accent')].join('')+'</div>';
  html+=box('Para reinvertir','<p><b>'+usd(Math.max(0,recoverable))+'</b> de cobros de pedidos con costos completos, después de reservar diezmos de ventas y compras pendientes.</p><small>No es un saldo bancario: no descuenta retiros ni nuevas reinversiones.</small>');
  html+=box('Referencia del día',dayReference?'<p><b>BCV '+fmt(dayReference.bcv)+' Bs/USD</b> · '+el(dayReference.date)+'<br>USDT P2P: compra '+fmt(dayReference.buy)+' y venta '+fmt(dayReference.sell)+' Bs/USDT.</p><small>Fuente: <a href="https://alcambio.app/tasas" target="_blank" rel="noreferrer">Al Cambio</a>. Referencia, no cotización de tu operación.</small>':'<p>No hay una referencia del día verificada ahora. Puedes <a href="https://alcambio.app/tasas" target="_blank" rel="noreferrer">consultar Al Cambio</a> o seguir registrando la tasa real a mano.</p>');
  html+=box('Cómo usarla','<p><b>1.</b> Crea un pedido y agrega sus pagos conforme ocurran. <b>2.</b> Marca sus costos completos cuando no falte ningún gasto. <b>3.</b> Registra el neto que recibiste y elige su moneda. <b>4.</b> Revisa juntos los diezmos de compras y ganancias.</p><small>Los pedidos con costos abiertos no aportan ganancia definitiva al resumen. Las tasas se anotan al registrar cada movimiento. Puedes consultar <a href="https://alcambio.app/tasas" target="_blank" rel="noreferrer">las fuentes de Al Cambio</a> como referencia. El resumen usa dólares equivalentes. Conservamos la moneda original de cada movimiento; para bolívares se usa la tasa registrada. USDT se contabiliza como equivalente nominal a un dólar para este control.</small>');

 }
 if(tab==='pedidos'){
  if(w)html+=box('Nuevo pedido',form('order',dt()+text('name','Producto','required maxlength="100" placeholder="Ej. Creatina"')+money('qty','Cantidad de unidades','required')+money('unit','Costo por unidad','required')+currency()+method()+money('price','Precio previsto por unidad a BCV (USD)','required')+money('rate','Tasa aplicada en Bs por dólar (necesaria si pagaste en Bs)')+text('person','Quién pagó (opcional)')+statuses+refInputs(),'Crear pedido',statusHelp));
  const active=orders.filter(o=>!o.closed);
  if(w&&active.length)html+=box('Agregar un pago',form('cost',ordersSelect(active)+dt()+'<label>Concepto<select name="kind"><option>Envío dentro de China</option><option>Comisión del pago</option><option>Seguro</option><option>Envío a Venezuela</option><option>Otro</option></select></label>'+money('amount','Monto pagado','required')+currency()+method()+money('rate','Tasa aplicada en Bs por dólar (necesaria si pagaste en Bs)')+text('person','Quién pagó (opcional)')+statuses+refInputs(),'Guardar pago',statusHelp));
  html+=orders.length?orders.slice().reverse().map(o=>'<details class="record"><summary>'+el(o.name)+' · '+el(o.date)+' · '+amountTag(o)+'</summary><p><b>'+usd(o.cost)+' de costo total</b> · '+usd(o.unit)+' por unidad · '+(o.qty-o.units)+' de '+o.qty+' unidades disponibles. Precio previsto: '+usd(o.price)+' a BCV.</p><ul class="history">'+o.costs.map(c=>'<li><div class="row"><b>'+el(c.kind)+'</b><span>'+usd(c.amount)+'</span></div><small>'+el(c.date)+(c.person?' · '+el(c.person):'')+(c.method?' · '+el(c.method):'')+' · Diezmo: '+el(c.tithe)+refLine(c)+(c.tithe==='Pendiente'?' ('+usd(round(c.amount/9))+')':'')+'</small>'+(w&&!o.closed&&!d.payments.some(p=>p.items.some(y=>y.id===c.id))?editCost(o,c):'')+'</li>').join('')+'</ul>'+(w?'<details><summary>Editar producto y precio</summary>'+form('editOrder',hidden('order',o.id)+text('name','Producto','required value="'+el(o.name)+'"')+money('price','Precio previsto a BCV','required value="'+el(o.price)+'"'),'Guardar cambios')+'</details>':'')+(w&&!o.closed?form('close','<input type="hidden" name="order" value="'+el(o.id)+'">','Marcar costos completos','<small>Hazlo solo cuando sepas que no falta ningún gasto. Esto cierra los costos del pedido.</small>'):'')+'</details>').join(''):'<p class="empty">Todavía no hay pedidos registrados.</p>';
 }
 if(tab==='ventas'){
  const sellable=orders.filter(x=>x.units<x.qty);
  if(w&&sellable.length)html+=box('Registrar una venta cobrada',form('sale',ordersSelect(sellable)+dt()+money('units','Unidades vendidas','required')+money('bs','Bolívares cobrados (opcional)')+money('bcv','Tasa BCV (Bs por dólar), opcional')+money('exchange','Tasa aplicada o Binance (Bs por dólar; necesaria si recibiste Bs)')+money('net','Monto neto que recibiste','required')+currency()+method()+fee()+refInputs(),'Guardar venta','<small>Escribe lo que realmente recibiste, después de comisiones. Si anotas la comisión, la guardamos como referencia y no la restamos otra vez.</small>'));
  const sales=orders.flatMap(o=>o.sales.map(s=>({...s,name:o.name}))).sort((a,b)=>b.date.localeCompare(a.date)||b.seq-a.seq);
  html+=sales.length?sales.map(s=>box(el(s.name)+' · '+el(s.date),'<p><b>'+originalMoney(s,'net')+' netos</b> · '+s.units+' unidades'+(s.method?' · '+el(s.method):'')+(s.fee?' · Comisión ya descontada: '+usd(s.fee):'')+refLine(s)+(s.bs===null?'':' · '+fmt(s.bs)+' Bs cobrados')+'</p>'+(s.gain===null?'<small>Ganancia provisional: faltan cerrar los costos del pedido.</small>':'<small>Capital '+usd(s.capital)+' · Ganancia '+usd(s.gain)+' · Diezmo '+usd(s.tithe)+' · Después del diezmo '+usd(round(s.gain-s.tithe))+'</small>')+(w&&!d.sales.some(y=>y.order===s.order&&y.paid)?editSale(s):''))).join(''):'<p class="empty">Todavía no hay ventas cobradas.</p>';
 }
 if(tab==='diezmos'){
  const prop=(x)=>x.name==='Diezmo sobre ganancia';
  html='<div class="tiles"><article class="tile accent">Total por cubrir<strong>'+usd(sum(debts.map(x=>x.amount)))+'</strong></article><article class="tile">Pendiente de compras<strong>'+usd(sum(debts.filter(x=>!prop(x)).map(x=>x.amount)))+'</strong></article><article class="tile">Pendiente de ganancias<strong>'+usd(sum(debts.filter(prop).map(x=>x.amount)))+'</strong></article></div>';
  if(debts.length)html+=box('Qué falta cubrir','<form data-action="pay">'+debts.map(x=>'<label class="debt">'+(w?'<input type="checkbox" name="ids" value="'+el(x.id)+'" checked>':'')+'<span>'+el(x.name)+'<br><small>'+el(orders.find(o=>o.id===x.order)?.name)+' · '+el(x.date)+'</small></span><b>'+usd(x.amount)+'</b></label>').join('')+(w?'<div class="grid">'+dt()+'</div><div class="row"><strong id="selected">Seleccionado: '+usd(sum(debts.map(x=>x.amount)))+'</strong>'+b('Marcar seleccionados como pagados')+'</div><small>Esto solo registra un pago que ya hiciste. La app no mueve dinero.</small>':'')+'</form>');
  else html+='<p class="empty">No hay diezmos pendientes registrados.</p>';
  if(d.payments.length)html+=box('Historial de pagos','<ul class="history">'+d.payments.slice().reverse().map(p=>'<li><details><summary>'+el(p.date)+' · '+usd(p.total)+'</summary>'+p.items.map(x=>'<div>'+el(x.name)+' · '+el(orders.find(o=>o.id===x.order)?.name)+' · '+usd(x.amount)+'</div>').join('')+'</details></li>').join('')+'</ul>');
 }
 $('#view').innerHTML=html;
}
async function refresh(initial=false){
 if(refreshing||busy||(!initial&&(dirty&&tab!=='inicio')))return;
 refreshing=true;
 try{
  const res=await fetch('/api/ledger',{cache:'no-store'}), payload=await res.json();
  if(!res.ok)throw Error(payload.error);
  if(!state||payload.revision!==state.revision||payload.writable!==state.writable){if(!busy&&!dirty){state=payload;render();}}
  if(initial)msg('Registro compartido al día.');
 }catch(e){if(initial)msg(e.message||'No pude cargar el registro.',true);}
 finally{refreshing=false;}
}
function msg(s,e=false){$('#notice').textContent=s;$('#notice').classList.toggle('error',e);}
document.addEventListener('click',e=>{const target=e.target.closest('button[data-tab]');if(target&&state){if(busy)return;tab=target.dataset.tab;dirty=false;render();refresh();}});
document.addEventListener('input',e=>{
 if(e.target.id==='period'){period=e.target.value;render();return;}
 if(e.target.closest('form'))dirty=true;
 if(e.target.name==='refKind'||e.target.name==='date'){
  const f=e.target.closest('form'), k=f?.elements.refKind?.value, day=f?.elements.date?.value, ref=f?.elements.dayRate;
  if(ref&&dayReference?.date===day){const v={'BCV':dayReference.bcv,'USDT compra':dayReference.buy,'USDT venta':dayReference.sell}[k];if(v)ref.value=v;}
  if(ref&&dayReference?.date!==day&&e.target.name==='date')ref.value='';
 }
 if(e.target.name==='ids'){
  const ids=Array.from(document.querySelectorAll('input[name=ids]:checked')).map(i=>i.value);
  $('#selected').textContent='Seleccionado: '+usd(sum(totals(state.data).debts.filter(x=>ids.includes(x.id)).map(x=>x.amount)));
 }
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(!f.dataset.action)return;e.preventDefault();if(!state?.writable||busy)return;
 const action=f.dataset.action, entries=new FormData(f), data=Object.fromEntries(entries);
 if(action==='pay'){data.ids=entries.getAll('ids');if(!data.ids.length){msg('Selecciona qué diezmos pagaste.',true);return;}}
 if(action==='close'&&!confirm('¿Confirmas que registraste todos los pagos de este pedido?'))return;
 busy=true;const btn=f.querySelector('button[type=submit]');btn.disabled=true;msg('Guardando…');
 try{
  const res=await fetch('/api/ledger',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action,data,revision:state.revision})});
  const p=await res.json();
  if(res.status===409){
   const fresh=await fetch('/api/ledger',{cache:'no-store'});if(fresh.ok)state=await fresh.json();
   msg('Tu socio guardó un cambio. Verifica los datos antes de pulsar Guardar otra vez.',true);return;
  }
  if(!res.ok)throw Error(p.error);
  state=p;dirty=false;render();msg('Guardado en el registro compartido.');
 }catch(e){msg(e.message||'No se pudo guardar.',true);}
 finally{busy=false;btn.disabled=false;}
});
async function loadReference(){
 try{const r=await fetch('/api/referencia',{cache:'no-store'});if(r.ok){dayReference=await r.json();if(tab==='inicio'&&!dirty)render();}}
 catch{}
}
refresh(true);loadReference();setInterval(loadReference,300000);setInterval(()=>{if(!document.hidden)refresh();},5000);
