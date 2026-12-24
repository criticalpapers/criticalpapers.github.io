// Envio multiaparelho. Nunca imprime endpoints, chaves, tokens ou corpos de erro.
import fs from 'node:fs';
import {createECDH} from 'node:crypto';
const cfg=JSON.parse(fs.readFileSync('config.json','utf8'));
const auth=JSON.parse(fs.readFileSync('auth-config.json','utf8'));
const mode=process.argv[2]||'edicao';
if (!auth.pushEnabled && mode!=='teste') { console.log('Avisos ainda não habilitados.'); process.exit(0); }
const fail=msg=>{console.error(msg);process.exit(1);};
const token=process.env.PUSH_DISPATCH_TOKEN||'';
const privateKey=process.env.VAPID_PRIVADA||'';
if (!/^[A-Za-z0-9_-]{43}$/.test(token)||!privateKey||!cfg.vapidPublica||
    !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(auth.url)||!auth.publishableKey) fail('Configuração dos avisos incompleta.');
const {default:webpush}=await import('web-push');
try {
  if (!/^[A-Za-z0-9_-]{43}$/.test(privateKey)) throw Error('key');
  const pair=createECDH('prime256v1');pair.setPrivateKey(Buffer.from(privateKey,'base64url'));
  if(pair.getPublicKey().toString('base64url')!==cfg.vapidPublica)throw Error('mismatch');
  webpush.setVapidDetails('mailto:'+cfg.email,cfg.vapidPublica,privateKey);
}
catch {fail('Chaves VAPID inválidas.');}
const index=JSON.parse(fs.readFileSync('edicoes/index.json','utf8'));
const ed=index.edicoes[0], menno=(index.menno||[])[0];
const dateId=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'');
const msgs=[];
if(mode==='edicao'){
  if(dateId(ed?.id))msgs.push({kind:'edicao',id:ed.id,data:{title:'Critical Papers · Edição nova',body:'Três artigos, questões e análise crítica. Confira a nova edição.',url:cfg.site+'#/',tag:'edicao-'+ed.id}});
  if(dateId(menno?.id))msgs.push({kind:'menno',id:menno.id,data:{title:'Critical Papers · Indicados',body:'Novas indicações de leitura disponíveis.',url:cfg.site+'#/',tag:'menno-'+menno.id}});
}
if(['edicao','teste'].includes(mode))msgs.push({kind:'teste',id:new Date().toISOString().slice(0,10),data:{title:'Critical Papers',body:'Teste de notificações recebido neste aparelho.',url:cfg.site+'#/ajustes',tag:'teste'}});
else fail('Modo inválido.');
async function rpc(name,body){
  const res=await fetch(auth.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:auth.publishableKey,'Content-Type':'application/json'},body:JSON.stringify({...body,p_token:token}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('RPC '+res.status);
  return res.json();
}
if (!auth.pushEnabled && mode==='teste') {
  try {const data=await rpc('cp_push_fetch',{p_kind:'teste',p_edition:new Date().toISOString().slice(0,10),p_after:null,p_limit:1});if(!Array.isArray(data))throw Error('invalid');}
  catch {fail('Falha na validação da credencial do despachante.');}
  console.log('Par VAPID e autenticação privada do serviço validados. Nenhuma notificação enviada.');process.exit(0);
}
function safeSub(s){
  const u=new URL(s.endpoint), host=u.hostname;
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||s.endpoint.length>2048||
     !(host==='push.apple.com'||host.endsWith('.push.apple.com')||host==='fcm.googleapis.com'||host==='updates.push.services.mozilla.com')||
     !/^[A-Za-z0-9_-]{87}$/.test(s.p256dh)||! /^[A-Za-z0-9_-]{22}$/.test(s.auth_key))throw Error('invalid');
  return {endpoint:s.endpoint,keys:{p256dh:s.p256dh,auth:s.auth_key}};
}
let sent=0,expired=0,errors=0;
for(const m of msgs){
  let after=null;
  for(let page=0;page<200;page++){
    let batch;
    try {batch=await rpc('cp_push_fetch',{p_kind:m.kind,p_edition:m.id,p_after:after,p_limit:50});}
    catch {fail('Falha na consulta privada para envio.');}
    if(!Array.isArray(batch)||batch.length>50)fail('Resposta inesperada do serviço de avisos.');
    if(!batch.length)break;
    for(let i=0;i<batch.length;i+=5)await Promise.all(batch.slice(i,i+5).map(async s=>{
      let result;
      try {const sub=safeSub(s);await webpush.sendNotification(sub,JSON.stringify(m.data),{TTL:m.kind==='teste'?3600:259200,urgency:'normal',timeout:10000});result='sent';}
      catch(e){if([404,410].includes(e?.statusCode))result='expired';else{errors++;return;}}
      try {await rpc('cp_push_ack',{p_kind:m.kind,p_edition:m.id,p_id:s.id,p_result:result});if(result==='sent')sent++;else expired++;}
      catch {errors++;}
    }));
    after=batch.at(-1).id;
    if(batch.length<50)break;
    if(page===199){errors++;console.log('Limite de lotes atingido; nova execução necessária.');}
  }
}
console.log('Aceitas pelo serviço push: '+sent+'; inscrições expiradas removidas: '+expired+'; falhas: '+errors+'. Entrega depende do dispositivo.');
if(errors)process.exitCode=1;
