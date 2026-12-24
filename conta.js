/* Critical Papers: user accounts. Only a public key is used by the browser. */
window.CPConta=(()=>{
  'use strict';
  const kinds=['lidos','notas','estrelas','questoes'], meta=['vistoAte','vistoMenno'];
  const empty=()=>({lidos:{},notas:{},estrelas:{},questoes:{},vistoAte:'',vistoMenno:'',backupEm:0});
  const clone=x=>JSON.parse(JSON.stringify(x));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const key=(kind,id)=>kind+'|'+id;
  const validId=id=>typeof id==='string'&&id.length>0&&id.length<=180&&!['__proto__','constructor','prototype'].includes(id);
  const flatten=state=>{
    const map=new Map();
    for(const kind of kinds) for(const [id,value] of Object.entries(state[kind]||{})) if(validId(id)) map.set(key(kind,id),{kind,item_id:id,value,deleted:false});
    for(const id of meta) if(state[id]) map.set(key('meta',id),{kind:'meta',item_id:id,value:state[id],deleted:false});
    return map;
  };
  const validRow=r=>r&&validId(r.item_id)&&(kinds.includes(r.kind)||(r.kind==='meta'&&meta.includes(r.item_id)));
  const setRow=(state,r)=>{
    if(!validRow(r))return;
    if(r.kind==='meta'){state[r.item_id]=r.deleted?'':(typeof r.value==='string'?r.value:'');return;}
    if(r.deleted){delete state[r.kind][r.item_id];return;}
    if(r.kind==='lidos'&&typeof r.value!=='number')return;
    if(r.kind==='estrelas'&&(!Number.isInteger(r.value)||r.value<0||r.value>5))return;
    if((r.kind==='notas'||r.kind==='questoes')&&(!r.value||typeof r.value!=='object'||Array.isArray(r.value)))return;
    state[r.kind][r.item_id]=r.value;
  };
  let mutation=0; let cfg, client, hooks, user=null, last=new Map(), pending=new Map(), syncTimer, inFlight=null, ready=false, busy=false, lastError='', syncText='', mode='login', stats=null, recovery=false, stopped=false, generation=0;
  const cacheKey=id=>'critical-papers.account.v1.'+id;
  const readGuest=()=>hooks?.guest()||empty();
  function cache(){
    if(!user)return;
    try{localStorage.setItem(cacheKey(user.id),JSON.stringify({state:hooks.current(),pending:[...pending.values()]}));}catch{syncText='Armazenamento local indisponível.';}
  }
  function setStatus(t){syncText=t;const e=document.querySelector('#cp-sync-status');if(e)e.textContent=t;}
  function refresh(){hooks?.render();}
  function clearRecoveryURL(){const u=new URL(location.href);u.searchParams.delete('recover');u.searchParams.delete('code');u.searchParams.delete('error');u.searchParams.delete('error_description');u.searchParams.delete('error_code');history.replaceState(null,'',u.pathname+u.search+(location.hash.startsWith('#/')?location.hash:''));}
  const root=()=>location.origin+'/';
  async function boot(h){
    hooks=h;
    try{
      cfg=await (await fetch('auth-config.json',{cache:'no-store'})).json();
      if(!cfg.url?.startsWith('https://')||!cfg.publishableKey?.startsWith('sb_publishable_'))throw Error();
      // Load a version-pinned official client; guest reading remains available if unavailable.
      if(!window.supabase?.createClient) await new Promise((resolve,reject)=>{
        const e=document.createElement('script');e.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';e.crossOrigin='anonymous';e.onload=resolve;e.onerror=reject;document.head.appendChild(e);
      });
      client=window.supabase.createClient(cfg.url,cfg.publishableKey,{auth:{flowType:'pkce',persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'critical-papers.auth.v1'}});
      client.auth.onAuthStateChange((event,session)=>{
        if(event==='PASSWORD_RECOVERY'){recovery=true;mode='recover-set';setTimeout(()=>{location.hash='#/conta';refresh();},0);}
        if(['SIGNED_IN','SIGNED_OUT','USER_UPDATED','INITIAL_SESSION'].includes(event))setTimeout(()=>applySession(session),0);
      });
      const {data,error}=await client.auth.getSession();if(error)throw error;
      recovery=recovery||new URL(location.href).searchParams.has('recover');
      if(recovery){mode='recover-set';location.hash='#/conta';}
      await applySession(data.session);ready=true;refresh();
    }catch{lastError='A conexão com as contas está indisponível. A leitura como visitante continua funcionando.';ready=false;refresh();}
    addEventListener('online',()=>{if(user)sync().then(()=>pull(false));});
    document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&user){sync().then(()=>pull(false));recordActivity();}});
  }
  async function applySession(session){
    const next=session?.user;
    if(next?.id===user?.id){if(next)user=next;return;}
    const stamp=++generation;
    clearTimeout(syncTimer); inFlight=null; pending=new Map();last=new Map();stats=null;
    if(user){try{const c=JSON.parse(localStorage.getItem(cacheKey(user.id))||'null');if(!c?.pending?.length)localStorage.removeItem(cacheKey(user.id));}catch{}}
    user=next||null;stopped=false;
    if(!user){hooks.update(readGuest());setStatus('');refresh();return;}
    let cached;try{cached=JSON.parse(localStorage.getItem(cacheKey(user.id))||'null');}catch{}
    const initial=empty();
    if(cached?.state)for(const r of flatten(cached.state).values())setRow(initial,r);
    for(const r of cached?.pending||[])if(validRow(r))pending.set(key(r.kind,r.item_id),r);
    hooks.update(initial);last=flatten(initial);
    setStatus('Carregando sua biblioteca…');refresh();
    await pull(true,stamp);
    if(stamp!==generation)return;
    if(pending.size)waitSync();
    recordActivity();getStats();
  }
  async function pull(redraw=true,stamp=generation){
    if(!user||!client||stopped||inFlight)return;
    const id=user.id, initialMutation=mutation;
    try{
      let offset=0, all=[];
      for(;;){
        const {data,error}=await client.from('reader_items').select('kind,item_id,value,deleted').eq('user_id',id).order('kind').order('item_id').range(offset,offset+499);
        if(error)throw error;all.push(...data);if(data.length<500)break;offset+=500;
      }
      if(generation!==stamp||user?.id!==id||mutation!==initialMutation)return;
      // Never overwrite unsent edits; only pending keys may override the remote state.
      const remote=empty();for(const r of all)setRow(remote,r);
      for(const r of pending.values())setRow(remote,r);
      const cur=hooks.current();remote.backupEm=cur.backupEm||0;remote.pushConfirmado=cur.pushConfirmado;
      const differs=JSON.stringify([...flatten(remote)])!==JSON.stringify([...flatten(cur)]);
      hooks.update(remote);last=flatten(remote);cache();
      if(!pending.size)setStatus('Sincronizado com sua conta');
      if(redraw||(differs&&!document.activeElement?.matches('textarea,input')))refresh();
    }catch{setStatus('Sem conexão. Dados desta conta permanecem neste aparelho.');}
  }
  function save(state){
    if(!user||stopped)return false;
    const next=flatten(state);mutation++;
    for(const [k,r] of next)if(JSON.stringify(last.get(k)?.value)!==JSON.stringify(r.value))pending.set(k,r);
    for(const [k,r] of last)if(!next.has(k))pending.set(k,{kind:r.kind,item_id:r.item_id,value:null,deleted:true});
    last=next;cache();
    if(pending.size){setStatus('Alterações aguardando sincronização');waitSync();}
    return true;
  }
  function waitSync(){clearTimeout(syncTimer);syncTimer=setTimeout(()=>sync(),650);}
  async function sync(){
    if(inFlight)return inFlight;
    if(!user||!client||stopped||!pending.size)return true;
    clearTimeout(syncTimer);
    const stamp=generation,id=user.id;
    const task=(async()=>{
      try{
        while(pending.size&&stamp===generation){
          const batch=[...pending.entries()].slice(0,100), rows=batch.map(([,r])=>({...r,user_id:id}));
          const {error}=await client.from('reader_items').upsert(rows,{onConflict:'user_id,kind,item_id'});
          if(error)throw error;
          if(stamp!==generation)return false;
          for(const [k,r] of batch)if(pending.get(k)===r)pending.delete(k);
          cache();
        }
        if(stamp===generation)setStatus('Sincronizado com sua conta');return true;
      }catch{if(stamp===generation){setStatus('Não sincronizado; alterações guardadas neste aparelho.');cache();}return false;}
    })();
    inFlight=task;try{return await task;}finally{if(inFlight===task)inFlight=null;}
  }
  const pushEnabled=()=>!!cfg?.pushEnabled;
  async function pushRpc(name,params){
    if(!user||!client||!pushEnabled())throw Error('unavailable');
    const uid=user.id;
    const {data,error}=await client.rpc(name,params);
    if(error||user?.id!==uid)throw Error('unavailable');
    return data===true;
  }
  const pushStatus=endpoint=>pushRpc('cp_push_status',{p_endpoint:endpoint});
  const pushRegister=(j,ed,menno,comentario)=>pushRpc('cp_push_register_v2',{p_endpoint:j.endpoint,p_p256dh:j.keys?.p256dh,p_auth:j.keys?.auth,p_edition:ed,p_menno:menno,p_commentary:comentario});
  const pushStudyStatus=endpoint=>pushRpc('cp_push_study_status',{p_endpoint:endpoint});
  const pushStudySet=(endpoint,enabled)=>pushRpc('cp_push_set_study',{p_endpoint:endpoint,p_enabled:enabled});
  const pushUnregister=endpoint=>pushRpc('cp_push_unregister',{p_endpoint:endpoint});
  const pushTest=endpoint=>pushRpc('cp_push_request_test',{p_endpoint:endpoint});
  async function stopDevice(){
    if(!navigator.serviceWorker)return true;
    try{
      const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager?.getSubscription();
      if(sub){try{await pushUnregister(sub.endpoint);}catch{}await sub.unsubscribe();}
      return true;
    }catch{return false;}
  }
  let activityDay='',activityUser='';
  async function recordActivity(){
    if(!user||!client||!cfg?.adminMetricsEnabled)return;
    const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()),id=user.id;
    if(day===activityDay&&id===activityUser)return;
    try{const {error}=await client.rpc('cp_reader_activity_today');if(!error&&user?.id===id){activityDay=day;activityUser=id;}}catch{}
  }
  async function getStats(){
    if(!user||!client)return;
    const id=user.id;const {data,error}=await client.rpc(cfg?.adminMetricsEnabled?'reader_statistics_v2':'reader_statistics');
    if(user?.id===id&&!error){stats=data;if(location.hash==='#/conta')refresh();}
  }
  const count=n=>Number.isFinite(Number(n))?Number(n).toLocaleString('pt-BR'):'—';
  const metric=(n,label)=>'<div><strong>'+esc(count(n))+'</strong><small>'+esc(label)+'</small></div>';
  function adminPanel(){
    const titles=new Map((hooks.catalog?.()||[]).map(a=>[a.id,a.titulo]));
    const list=(label,rows,desc)=>'<h3 style="margin:20px 0 8px;font-size:16px">'+esc(label)+'</h3>'+(rows?.length?'<ul class="passos">'+rows.map(r=>'<li>'+esc(desc(r))+'</li>').join('')+'</ul>':'<p style="font-size:13px">Ainda não há dados agregados suficientes.</p>');
    let out='<section class="box cp-auth"><h2>Painel administrativo</h2><p>Totais agregados, sem acesso a notas ou respostas individuais.</p><div class="cp-metrics">'+metric(stats.leitores,'Contas')+metric(stats.leituras,'Leituras')+metric(stats.questoes,'Questões')+'</div>';
    if(cfg?.adminMetricsEnabled){
      out+='<div class="cp-metrics">'+metric(stats.ativos7,'Ativos / 7 dias')+metric(stats.ativos30,'Ativos / 30 dias')+metric(stats.aparelhos,'Aparelhos inscritos')+'</div>';
      out+=list('Artigos mais lidos',stats.artigos_top,r=>(titles.get(r.id)||r.id)+' · '+count(r.leitores)+' leitores');
      out+=list('Questões mais praticadas',stats.questoes_top,r=>r.id+' · '+count(r.leitores)+' leitores · '+count(r.erraram)+' com erro registrado');
      out+=list('Engajamento por edição',stats.edicoes,r=>r.id+' · '+count(r.leitores)+' leitores · '+count(r.leituras)+' leituras · '+count(r.questoes)+' questões');
      out+='<small>Detalhamento só quando pelo menos três leitores participaram. Atividade registrada por dia, sem rastrear navegação individual.</small>';
    }
    return out+'<button class="btn line full" data-cp="stats">Atualizar estatísticas</button></section>';
  }
  function bar(){
    const label=user?'Minha conta':'Entrar / criar conta';
    return '<div class="cp-account-strip"><a href="#/conta" class="cp-account-link" aria-label="'+esc(label)+'"><span class="cp-dot '+(user?'connected':'')+'"></span>'+esc(label)+' <span aria-hidden="true">›</span></a></div>';
  }
  const alertHtml=()=>lastError?'<p class="cp-feedback" role="status">'+esc(lastError)+'</p>':'';
  function form(){
    if(recovery||mode==='recover-set'){
      return '<section class="box cp-auth"><h2>Redefinir senha</h2><p>Escolha uma nova senha com pelo menos 10 caracteres.</p><form id="cp-auth-form"><label>Nova senha<input name="password" type="password" autocomplete="new-password" minlength="10" required></label><button class="btn ink full" type="submit">Salvar nova senha</button></form>'+alertHtml()+'</section>';
    }
    if(user){
      const gd=readGuest(), hasGuest=kinds.some(k=>Object.keys(gd[k]||{}).length);
      let out='<section class="box cp-auth"><h2>Minha conta</h2><p class="cp-user-email">'+esc(user.email||'Leitor conectado')+'</p><p id="cp-sync-status" role="status">'+esc(syncText||'Conectado')+'</p><div class="cp-metrics"><div><strong>'+Object.keys(hooks.current().lidos||{}).length+'</strong><small>Leituras</small></div><div><strong>'+Object.keys(hooks.current().questoes||{}).length+'</strong><small>Questões</small></div><div><strong>'+Object.keys(hooks.current().notas||{}).length+'</strong><small>Anotações</small></div></div><button class="btn line full" data-cp="sync">Sincronizar agora</button>';
      if(hasGuest)out+='<button class="btn line full" data-cp="import-guest">Importar dados de visitante deste aparelho</button><small>Faça isso somente se os registros de visitante forem seus.</small>';
      out+='<button class="btn ink full" data-cp="logout">Sair da conta</button><a href="#/" class="cp-skip">Voltar à leitura</a>'+alertHtml()+'</section>';
      if(stats&&Object.hasOwn(stats,'leitores'))out+=adminPanel();
      return out+'<section class="box cp-auth"><h2>Privacidade</h2><p>Seus dados de leitura, respostas e notas são vinculados à sua conta. Não inclua dados identificáveis de pacientes. Exporte uma cópia na aba Avisos antes de excluir sua conta.</p><button class="btn line full cp-danger" data-cp="delete">Excluir minha conta</button></section>';
    }
    const signup=mode==='signup',forgot=mode==='forgot';
    const title=signup?'Criar conta':forgot?'Recuperar senha':'Entrar';
    let out='<section class="box cp-auth"><h2>'+title+'</h2><p>Sincronize leituras, questões e anotações entre seus aparelhos.</p>';
    if(!ready)out+='<p class="cp-feedback">Conectando ao serviço de autenticação… Se estiver sem internet, continue como visitante.</p>';
    if(!forgot)out+='<button data-cp="google" class="cp-google" '+(cfg?.googleEnabled&&ready?'':'disabled')+'><span class="cp-google-g" aria-hidden="true">G</span> Entrar com Google</button>'+(!cfg?.googleEnabled?'<small>Login Google em configuração.</small>':'')+'<div class="cp-or">ou</div>';
    if(signup&&!cfg?.emailPublicSignup)out+='<p class="cp-feedback">Cadastro externo em configuração. Por enquanto, e-mails de confirmação são restritos aos endereços autorizados pelo administrador.</p>';
    if(forgot&&!cfg?.emailPublicSignup)out+='<p class="cp-feedback">Recuperação por e-mail em fase de teste.</p>';
    out+='<form id="cp-auth-form"><label>E-mail<input name="email" type="email" autocomplete="email" inputmode="email" required></label>';
    if(!forgot)out+='<label>Senha<input name="password" type="password" autocomplete="'+(signup?'new-password':'current-password')+'" '+(signup?'minlength="10"':'')+' required></label>';
    if(signup)out+='<small>Use pelo menos 10 caracteres. Ao criar sua conta, você concorda com o armazenamento dos seus dados de leitura. Não registre dados identificáveis de pacientes.</small>';
    out+='<button class="btn ink full" type="submit" '+(!ready||busy?'disabled':'')+'>'+ (forgot?'Enviar link de recuperação':signup?'Criar conta':'Entrar com e-mail')+'</button></form>'+alertHtml();
    if(!forgot&&!signup)out+='<button class="cp-text-btn" data-cp="forgot">Esqueci minha senha</button><button class="btn line full" data-cp="signup">Criar conta com e-mail</button>';
    if(forgot||signup)out+='<button class="cp-text-btn" data-cp="login">Já tenho conta / voltar ao login</button>';
    return out+'<a href="#/" class="cp-skip">Continuar como visitante</a></section><section class="box cp-auth"><h2>Privacidade</h2><p>O conteúdo científico é público. Seu progresso e anotações são privados por conta; como visitante, ficam apenas neste aparelho. O serviço de autenticação é operado pelo Supabase. Você pode excluir a conta e exportar seus dados.</p></section>';
  }
  const genericError='Não foi possível concluir. Confira os dados e tente novamente.';
  function errorText(e){
    if(e?.code==='email_address_not_authorized')return 'Este endereço ainda não está autorizado no ambiente de teste.';
    if(e?.code==='email_not_confirmed')return 'Confirme seu e-mail antes de entrar.';
    if(e?.status===429||e?.code==='over_email_send_rate_limit')return 'Limite temporário de envio. Tente mais tarde.';
    if(e?.code==='invalid_credentials')return 'E-mail ou senha inválidos.';
    if(e?.code==='weak_password')return 'A senha não atende aos requisitos de segurança.';
    return genericError;
  }
  async function submit(e){
    e.preventDefault();if(busy||!client||!ready)return;
    const data=new FormData(e.target), email=String(data.get('email')||'').trim(), pw=String(data.get('password')||'');
    busy=true;lastError='';const b=e.target.querySelector('button[type=submit]');if(b)b.disabled=true;
    try{
      if(recovery||mode==='recover-set'){
        const {error}=await client.auth.updateUser({password:pw});if(error)throw error;
        recovery=false;mode='login';clearRecoveryURL();lastError='Senha alterada.';
      }else if(mode==='signup'){
        const {error}=await client.auth.signUp({email,password:pw,options:{emailRedirectTo:root()}});if(error)throw error;
        lastError='Se o endereço puder ser cadastrado, verifique sua caixa de entrada e confirme o e-mail antes de entrar.';mode='login';
      }else if(mode==='forgot'){
        const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:root()+'?recover=1'});if(error)throw error;
        lastError='Se existir uma conta autorizada, você receberá o link de recuperação.';mode='login';
      }else{
        const {data:res,error}=await client.auth.signInWithPassword({email,password:pw});if(error)throw error;
        await applySession(res.session);lastError='';
      }
    }catch(e){lastError=errorText(e);}finally{busy=false;refresh();}
  }
  async function actions(action){
    if(['login','signup','forgot'].includes(action)){mode=action;lastError='';refresh();return;}
    if(action==='google'&&client&&cfg?.googleEnabled){
      const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:root(),scopes:'openid email profile'}});if(error){lastError=genericError;refresh();}return;
    }
    if(action==='sync'){if(await sync())await pull(true);return;}
    if(action==='stats'){await getStats();return;}
    if(action==='import-guest'&&user){
      if(!confirm('Importar para esta conta os dados de visitante deste aparelho? Esta ação deve ser feita apenas se os registros forem seus.'))return;
      const guest=readGuest(),dest=hooks.current(),old=flatten(dest);
      for(const r of flatten(guest).values())if(!old.has(key(r.kind,r.item_id)))setRow(dest,r);
      save(dest);lastError='Dados importados; registros já presentes nesta conta foram preservados.';refresh();return;
    }
    if(action==='logout'&&user){
      if(!(await sync())){lastError='Há alterações ainda não sincronizadas. Conecte-se à internet antes de sair para não perder dados.';refresh();return;}
      if(!await stopDevice()){lastError='Não foi possível desativar os avisos deste aparelho. Desative-os nas configurações do aparelho antes de sair.';refresh();return;}
      await client.auth.signOut({scope:'local'});await applySession(null);mode='login';location.hash='#/';refresh();return;
    }
    if(action==='delete'&&user){
      if(!confirm('Excluir definitivamente sua conta e todos os registros na nuvem? Exporte um backup antes.'))return;
      if(prompt('Digite EXCLUIR para confirmar a exclusão permanente:')!=='EXCLUIR')return;
      await stopDevice();
      stopped=true;clearTimeout(syncTimer);if(inFlight)await inFlight;
      const {error}=await client.rpc('delete_my_reader_account');
      if(error){stopped=false;lastError='Não foi possível excluir a conta.';refresh();return;}
      await client.auth.signOut({scope:'local'});await applySession(null);mode='login';location.hash='#/';refresh();
    }
  }
  document.addEventListener('submit',e=>{if(e.target.id==='cp-auth-form')submit(e);});
  document.addEventListener('click',e=>{const b=e.target.closest('[data-cp]');if(!b||b.disabled)return;e.preventDefault();actions(b.dataset.cp);});
  return {boot,form,bar,save,active:()=>!!user,pushEnabled,pushStatus,pushRegister,pushUnregister,pushTest,pushStudyStatus,pushStudySet};
})();
