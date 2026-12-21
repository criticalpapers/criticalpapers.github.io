// Envia a notificação para todos os aparelhos registrados em avisos/aparelhos.json.
// Uso (no GitHub Actions):
//   node scripts/avisar.mjs edicao            -> avisa a edição mais nova e o lote mais novo de indicados, se ainda não avisou
//   node scripts/avisar.mjs teste <id>        -> notificação de teste só para um aparelho
//   node scripts/avisar.mjs mensagem "texto"  -> mensagem livre para todos
// Precisa do segredo VAPID_PRIVADA no repositório.
import fs from 'node:fs';
import webpush from 'web-push';

// Dados do app em config.json (preenchido pela página configurar.html)
const CFG = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const PUBLICA = CFG.vapidPublica;
const PRIVADA = process.env.VAPID_PRIVADA;
const SITE = CFG.site || `https://${CFG.repo.split('/')[0].toLowerCase()}.github.io/${CFG.repo.split('/')[1]}/`;
const NOME = CFG.nome || 'Leitura Científica';
const INDICADOS = (CFG.indicados && CFG.indicados.nome) || 'Indicados';
if (!PRIVADA || !PUBLICA) { console.log('Falta a chave pública em config.json ou o segredo VAPID_PRIVADA. Nenhum aviso enviado.'); process.exit(0); }
webpush.setVapidDetails('mailto:' + (CFG.email || 'avisos@example.com'), PUBLICA, PRIVADA);

const ARQ = 'avisos/aparelhos.json', ULT = 'avisos/ultimo-aviso.txt';
const reg = JSON.parse(fs.readFileSync(ARQ, 'utf8'));
const [modo, arg] = process.argv.slice(2);

const ULT_MENNO = 'avisos/ultimo-aviso-menno.txt';
const lerUlt = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
let alvo = reg.aparelhos; const msgs = [];
if (modo === 'edicao') {
  const idx = JSON.parse(fs.readFileSync('edicoes/index.json', 'utf8'));
  const ed = idx.edicoes[0];
  if (ed && ed.id > lerUlt(ULT)) {
    msgs.push({ title: `📚 ${ed.titulo}: 3 artigos novos${ed.questoes ? ` e ${ed.questoes} questões` : ''}`, body: ed.chamada, url: SITE + '#/', tag: 'edicao-' + ed.id });
    fs.writeFileSync(ULT, ed.id + '\n');
  }
  // Lotes de artigos indicados (lista "menno" do índice) (lista "menno" do índice)
  const lote = (idx.menno || [])[0];
  if (lote && lote.id > lerUlt(ULT_MENNO)) {
    const n = lote.artigos.length;
    msgs.push({ title: `📌 ${INDICADOS}: ${n} artigo${n === 1 ? '' : 's'}${lote.questoes ? ` e ${lote.questoes} questões` : ''} no app`, body: lote.chamada || lote.artigos.map(a => a.titulo).join(' · '), url: SITE + '#/', tag: 'menno-' + lote.id });
    fs.writeFileSync(ULT_MENNO, lote.id + '\n');
  }
  if (!msgs.length) { console.log('Nada novo para avisar.'); process.exit(0); }
} else if (modo === 'teste') {
  alvo = reg.aparelhos.filter(a => a.id === arg);
  msgs.push({ title: '🔔 Avisos ativados', body: 'Pronto! Quando sair uma edição nova, a notificação chega aqui.', url: SITE + '#/ajustes', tag: 'teste' });
} else {
  msgs.push({ title: NOME, body: arg || 'Mensagem de teste', url: SITE, tag: 'mensagem' });
}

let ok = 0; const mortos = new Set();
for (const msg of msgs) for (const a of alvo) {
  if (mortos.has(a.id)) continue;
  try { await webpush.sendNotification(a.inscricao, JSON.stringify(msg), { TTL: 60 * 60 * 24 * 3, urgency: 'normal' }); ok++; console.log('Enviado:', msg.tag, a.nome, a.id); }
  catch (e) {
    console.log('Falhou:', a.nome, a.id, e.statusCode, (e.body || '').slice(0, 120));
    if (e.statusCode === 404 || e.statusCode === 410) mortos.add(a.id);
  }
}
if (mortos.size) {
  reg.aparelhos = reg.aparelhos.filter(a => !mortos.has(a.id));
  fs.writeFileSync(ARQ, JSON.stringify(reg, null, 1) + '\n');
  console.log('Aparelhos removidos (inscrição expirada):', [...mortos].join(', '));
}
console.log(`Notificações enviadas: ${ok} (${msgs.length} mensagem(ns) × ${alvo.length} aparelho(s))`);
