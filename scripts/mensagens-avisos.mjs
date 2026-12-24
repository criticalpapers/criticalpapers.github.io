// Texto dos avisos. Função pura: pode ser testada sem credenciais ou rede.
const DATE_ID=/^\d{4}-\d{2}-\d{2}$/;
const editions=[
  'Plantão acaba. O PubMed não. 🔬 {n} artigos novos e questões para afiar seu raciocínio.',
  'Seu cérebro também merece treino. 🧠 {n} artigos novos: bora atualizar a prática?',
  'A evidência não tira folga. {n} artigos novos chegaram. Leia, questione e leve a ciência para o plantão.',
  'Menos piloto automático, mais raciocínio clínico. {n} artigos novos para colocar suas certezas à prova.',
  'Alta para as velhas certezas? 🧐 {n} artigos novos, questões e uma boa dose de senso crítico.',
  'Café ajuda. Evidência também. ☕ {n} artigos novos para aprender algo que vale levar para o plantão.',
  'Mais uma edição para deixar o “sempre fiz assim” um pouco mais desconfortável. {n} artigos novos!',
  'A semana muda. A ciência também. {n} artigos novos para treinar o músculo do pensamento crítico.'
];
const reminders=[
  'A academia não é o único lugar onde se treina. 🧠 Reserve 10 minutos para desenvolver seu raciocínio clínico.',
  'Experiência é valiosa. Experiência + reflexão é melhor ainda. Escolha um artigo e questione uma certeza hoje.',
  'O próximo plantão merece uma versão um pouco mais preparada de você. Que tal 10 minutos de leitura?',
  'Seu raciocínio é um dos seus melhores recursos. Cuide dele: leia, pergunte e aprenda um pouco hoje.',
  'Não deixe a curiosidade de alta da UTI. 🔬 Abra um artigo hoje; desenvolvimento intelectual é exercício contínuo.',
  'Não é sobre ler tudo. É sobre compreender melhor. Dedique alguns minutos a uma ideia que desafie a rotina.',
  'O “sempre foi assim” não é uma referência bibliográfica. 📚 Que tal revisar um conceito hoje?',
  'O cérebro também precisa de manutenção preventiva. ☕ Um artigo, uma pergunta, uma nova perspectiva.',
  'Um bom plantão não começa na passagem de caso. Começa antes, quando você decide estudar.',
  'Seu melhor investimento profissional não cabe no bolso do jaleco: saber mais, raciocinar melhor e continuar curioso.'
];
function choose(list,id,offset=0){
  // Distribui de modo determinístico, alternando com o ID de cada edição/semana.
  let hash=0;for(const ch of String(id))hash=(Math.imul(hash,31)+ch.codePointAt(0))>>>0;
  return list[(hash+offset)%list.length];
}
const clean=(s)=>String(s||'').replace(/<[^>]*>/g,'').replace(/\s+/g,' ').trim();
function short(s,max=155){
  const chars=Array.from(clean(s));if(chars.length<=max)return chars.join('');
  const x=chars.slice(0,max-1).join('').replace(/\s+\S*$/,'').trim();
  return (x||chars.slice(0,max-1).join(''))+'…';
}
function localId(now){
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Bahia',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
  return p.year+'-'+p.month+'-'+p.day;
}
function studyWeekId(now){
  const day=new Date(localId(now)+'T00:00:00Z');
  day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+4)%7);
  return day.toISOString().slice(0,10);
}
function dateId(x){return typeof x==='string'&&DATE_ID.test(x);}
export function mensagens({mode,site,index={},comentarios=[],now=new Date()}){
  if(!['edicao','teste','lembrete'].includes(mode))throw new Error('Modo inválido');
  const root=String(site).replace(/\/?$/,'/'), list=[];
  const add=(kind,id,title,body,route,tag=kind+'-'+id,ttl=259200)=>list.push({kind,id,ttl,data:{title,body:short(body),url:root+'#/'+route,tag}});
  const ed=index?.edicoes?.[0], indicado=index?.menno?.[0];
  if(mode==='edicao'){
    if(dateId(ed?.id)){
      const n=Array.isArray(ed.artigos)&&ed.artigos.length?ed.artigos.length:3;
      const phrase=choose(editions,ed.id).replace('{n}',String(n));
      add('edicao',ed.id,'Critical Papers · Edição nova',phrase,'');
    }
    const comment=Array.isArray(comentarios)?comentarios.find(c=>dateId(c?.id)&&clean(c.titulo)):null;
    if(comment){add('comentario',comment.id,'🧠 Fora da curva',clean(comment.titulo),'comentario/'+comment.id);}
    if(dateId(indicado?.id))add('menno',indicado.id,'Critical Papers · Leitura extra','A ciência não esperou o próximo sábado. Temos novas indicações para sua lista de leitura.','');
  }
  if(mode==='lembrete'){
    const id=studyWeekId(now);
    add('lembrete',id,'Critical Papers · Hora de pensar',choose(reminders,id),'biblioteca',undefined,86400);
  }
  if(mode==='edicao'||mode==='teste'){
    add('teste',localId(now),'Critical Papers · Check!','Tudo certo! 🔔 Seu aparelho está pronto para receber ciência e boas provocações.','ajustes','teste',3600);
  }
  return list;
}
