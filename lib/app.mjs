import {createHash,timingSafeEqual} from 'node:crypto';
import {empty,mutate} from './ledger-model.mjs';
import {currentReference} from './rates.mjs';
import page from './page.mjs';
const digest=(s)=>createHash('sha256').update(s).digest();
const headers={'cache-control':'no-store','x-robots-tag':'noindex, nofollow','x-content-type-options':'nosniff'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json;charset=utf-8'}});
export function identify(req,cfg){
 const raw=req.headers.get('authorization')||'';
 if(!raw.startsWith('Basic ')||raw.length>4096)return null;
 const creds=Buffer.from(raw.slice(6),'base64').toString('utf8'),sep=creds.indexOf(':');
 if(sep<0)return null;
 const user=creds.slice(0,sep),password=creds.slice(sep+1),input=digest(password);
 const owner=timingSafeEqual(input,digest(cfg.admin));
 const partner=timingSafeEqual(input,digest(cfg.partner));
 return user==='admin'&&owner?'admin':user==='socio'&&partner?'socio':null;
}
export function makeHandler(store,cfg,lookup=currentReference){
 return async function handle(req){
  const url=new URL(req.url);
  const section=url.pathname.split('/').filter(Boolean).at(-1);
  const issues=[];
  for(const [name,value] of [['ADMIN_CLAVE',cfg.admin],['SOCIO_CLAVE',cfg.partner]]){
   if(typeof value!=='string'||!value)issues.push(name+' no está disponible para la función en este despliegue');
   else if(value.length<16)issues.push(name+' tiene menos de 16 caracteres');
  }
  if(!issues.length&&cfg.admin===cfg.partner)issues.push('ADMIN_CLAVE y SOCIO_CLAVE tienen el mismo valor');
  if(issues.length){
   const guidance='Revisa las variables de entorno del proyecto: deben aplicarse a Functions y a Producción. Después vuelve a desplegar.';
   return new Response('Administración: diagnóstico de acceso.\n\n'+issues.map(x=>'• '+x+'.').join('\n')+'\n\n'+guidance,{status:503,headers:{...headers,'content-type':'text/plain;charset=utf-8'}});
  }
  const actor=identify(req,cfg);
  if(!actor)return new Response('Inicia sesión para abrir Administración.',{status:401,headers:{...headers,'www-authenticate':'Basic realm="Administracion THEAVEN", charset="UTF-8"','content-type':'text/plain;charset=utf-8'}});
  if(section==='referencia'&&req.method==='GET'){
   try{return json(await lookup());}catch{return json({error:'No hay referencia verificada ahora. Usa la tasa manual.'},503);}
  }
  if(section!=='ledger'){
   if(req.method!=='GET'&&req.method!=='HEAD')return json({error:'Método no permitido.'},405);
   return new Response(req.method==='HEAD'?null:page,{headers:{...headers,'content-type':'text/html;charset=utf-8','content-security-policy':"default-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"}});
  }
  try{
   const row=await store.getWithMetadata('registro',{type:'json',consistency:'strong'});
   const current=row?.data??{revision:0,data:empty()};
   const view=(record)=>({revision:record.revision,data:record.data,writable:true,owner:actor==='admin'});
   if(req.method==='GET')return json(view(current));
   if(req.method!=='POST')return json({error:'Método no permitido.'},405);
   const origin=req.headers.get('origin');
   if(!origin||origin!==url.origin||!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'Solicitud no autorizada.'},403);
   const raw=await req.text();if(raw.length>32768)return json({error:'Solicitud demasiado grande.'},413);
   const b=JSON.parse(raw);
   if(b.revision!==current.revision)return json({error:'El registro cambió. Revisa antes de guardar.'},409);
   if(b.action==='editor'||b.action==='editor-disabled')return json({error:'Administra el acceso en Netlify.'},403);
   const dateCopy=b.data?.date;
   const newData=mutate(current.data,b);
   const ref=b.data?.dayRate;
   if(ref!==''&&ref!==null&&ref!==undefined){
    const value=Number(ref), kind=b.data.refKind;
    if(!Number.isFinite(value)||value<=0||!['BCV','USDT compra','USDT venta','Otra referencia'].includes(kind))return json({error:'Selecciona el tipo de referencia y una tasa válida.'},400);
    const created=b.action==='sale'?newData.sales.at(-1):['cost','order'].includes(b.action)?newData.costs.at(-1):null;
    if(created)created.reference={kind,value,date:dateCopy};
   }
   const next={revision:current.revision+1,data:newData};
   if(JSON.stringify(next).length>950000)return json({error:'Registro cerca de su límite. No se guardó el cambio.'},413);
   const result=await store.setJSON('registro',next,row?{onlyIfMatch:row.etag}:{onlyIfNew:true});
   if(!result.modified)return json({error:'El registro cambió. Revisa antes de guardar.'},409);
   return json(view(next));
  }catch(e){
   return json({error:e instanceof Error&&/^(Revisa|No |La |El |Escribe|Indica|Completa|Selecciona|Acción|Para |Solo )/.test(e.message)?e.message:'No pude procesar el movimiento. Intenta de nuevo.'},400);
  }
 };
}
