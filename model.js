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
