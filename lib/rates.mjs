const plain=(s)=>s.replace(/&#(\d+);/g,(_,v)=>String.fromCodePoint(Number(v))).replace(/&#x([a-f0-9]+);/gi,(_,v)=>{const i=parseInt(v,16);return i<=0x10ffff?String.fromCodePoint(i):' ';}).replace(/&nbsp;|&#xa0;/gi,' ').replace(/&oacute;/gi,'ó').replace(/&aacute;/gi,'á').replace(/&amp;/g,'&');
const numeric=(x)=>Number(x.includes(',')?x.replace(/\./g,'').replace(',','.'):x);
export function parseRates(html,expectedDate){
 const clean=plain(html.replace(/<(script|style|noscript)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ');
 const stamp=/Tasas\s+BCV\s+hoy[,\s]+(\d{2})\/(\d{2})\/(\d{4})/iu.exec(clean);
 const date=stamp&&[stamp[3],stamp[2],stamp[1]].join('-');
 if(date!==expectedDate)throw Error('No se encontró una referencia verificada para el día.');
 const extract=(pattern)=>{const raw=pattern.exec(clean)?.[1], n=raw&&numeric(raw);if(!n||!Number.isFinite(n))throw Error('La página cambió de formato.');return n;};
 const bcv=extract(/\bD[óo]lar\s+([\d.,]+)\s*Bs\b/iu);
 const buy=extract(/\bCompra\s+([\d.,]+)\s*Bs\b/iu);
 const sell=extract(/\bVenta\s+([\d.,]+)\s*Bs\b/iu);
 return {bcv,buy,sell,date,source:'https://alcambio.app/tasas'};
}
let cached=null,timestamp=0;
export async function currentReference(){
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Caracas'}).format(new Date());
 if(cached?.date===today&&Date.now()-timestamp<300000)return cached;
 const r=await fetch('https://alcambio.app/tasas',{signal:AbortSignal.timeout(4500),headers:{accept:'text/html'}});
 if(!r.ok)throw Error('Fuente no disponible.');
 const parsed=parseRates(await r.text(),today);
 timestamp=Date.now();cached=parsed;return parsed;
}
