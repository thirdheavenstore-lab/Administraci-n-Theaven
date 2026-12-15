import test from 'node:test';
import assert from 'node:assert/strict';
import {makeHandler} from './lib/app.mjs';
import {totals} from './lib/ledger-model.mjs';
import {parseRates} from './lib/rates.mjs';
const dt='2026-12-15';
const sample='<h1>Tasas BCV hoy, 15/12/2026</h1><h2>Dólar</h2><p>939.56 Bs</p><h2>Compra</h2><span>1.075,44 Bs</span><h2>Venta</h2><span>1.070,74 Bs</span>';
test('Referencia publicada no se confunde con la divisa real ni con otro día',()=>{
 assert.deepEqual(parseRates(sample,dt),{bcv:939.56,buy:1075.44,sell:1070.74,date:dt,source:'https://alcambio.app/tasas'});
 assert.throws(()=>parseRates(sample,'2026-12-16'));
 assert.throws(()=>parseRates(sample.replace('1.070,74 Bs','Sin tasa'),dt));
});
test('Acceso, precio real, dos editores y diezmos juntos',async()=>{
 let row=null;
 const cfg={admin:'test-privada-admin-22',partner:'test-privada-socio-85'};
 const store={getWithMetadata:async()=>row?structuredClone(row):null,setJSON:async(key,data,options)=>{
  const existing=row?.etag;
  if((options.onlyIfNew&&row)||(options.onlyIfMatch&&existing!==options.onlyIfMatch))return {modified:false};
  row={data:structuredClone(data),etag:'v'+data.revision};return {modified:true};
 }};
 const handler=makeHandler(store,cfg,async()=>parseRates(sample,dt));
 const req=(path,actor,b,origin='https://administracion.example')=>handler(new Request('https://administracion.example'+path,{method:b?'POST':'GET',headers:{...(actor?{authorization:'Basic '+Buffer.from(actor+':'+(cfg[actor==='socio'?'partner':'admin'])).toString('base64')}:{}),...(b?{'content-type':'application/json',origin}:{})},body:b?JSON.stringify(b):undefined}));
 assert.equal((await req('/')).status,401);
 assert.equal((await req('/api/ledger')).status,401);
 assert.equal((await req('/','admin')).status,200);
 assert.equal((await req('/api/referencia','socio')).status,200);
 let rev=0;
 async function save(action,data,actor='admin'){const r=await req('/api/ledger',actor,{action,data,revision:rev});const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));rev=j.revision;return j.data;}
 const d=await save('order',{date:dt,name:'Creatina',qty:20,unit:3,price:20,tithe:'Pagado',currency:'USD',method:'Zelle',refKind:'BCV',dayRate:939.56});
 const o=d.orders[0].id;
 assert.equal(d.costs[0].amount,60);assert.equal(d.costs[0].reference.value,939.56);
 assert.equal((await req('/api/ledger','socio',{action:'close',data:{order:o},revision:rev},'https://otra.example')).status,403);
 await save('cost',{order:o,date:dt,kind:'Envío dentro de China',amount:4,tithe:'Pagado'});
 await save('cost',{order:o,date:dt,kind:'Comisión del pago',amount:1.92,tithe:'Pagado'});
 await save('cost',{order:o,date:dt,kind:'Envío a Venezuela',amount:3900,currency:'Bs',rate:100,tithe:'Pendiente'},'socio');
 assert.equal((await req('/api/ledger','socio',{action:'close',data:{order:o},revision:1})).status,409);
 await save('close',{order:o});
 const d2=await save('sale',{order:o,date:dt,units:20,net:353,currency:'USDT',method:'Binance',fee:1.4},'socio');
 const t=totals(d2);
 assert.equal(t.orders[0].cost,104.92);
 assert.equal(t.orders[0].sales[0].gain,248.08);
 assert.deepEqual(t.debts.map(x=>x.amount),[4.33,24.81]);
 const d3=await save('pay',{date:dt,ids:t.debts.map(x=>x.id)},'socio');
 assert.equal(d3.payments[0].total,29.14);
 assert.equal(totals(d3).debts.length,0);
 const shared=await (await req('/api/ledger','admin')).json();
 assert.equal(shared.data.payments[0].total,29.14);
});
