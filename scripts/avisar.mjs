// A inscrição é lida unicamente de GitHub Actions Secret PUSH_IPHONE.
// Nunca registre o endpoint, as chaves da inscrição, o corpo do erro ou a chave VAPID.
import fs from 'node:fs';
import webpush from 'web-push';

const [modo, arg] = process.argv.slice(2);
const CFG = JSON.parse(fs.readFileSync('config.json', 'utf8'));
const PUBLICA = CFG.vapidPublica;
const PRIVADA = process.env.VAPID_PRIVADA;
const INSCRICAO = process.env.PUSH_IPHONE;
const SITE = CFG.site || `https://${CFG.repo.split('/')[0].toLowerCase()}.github.io/${CFG.repo.split('/')[1]}/`;
const NOME = CFG.nome || 'Critical Papers';
const INDICADOS = (CFG.indicados && CFG.indicados.nome) || 'Indicados';
const falhar = msg => { console.error(msg); process.exit(1); };
if (!PUBLICA || !PRIVADA || !INSCRICAO) {
  console.log('Falta a configuração privada de notificações. Nenhuma inscrição foi acessada ou enviada.');
  process.exit(modo === 'edicao' ? 0 : 1);
}
let sub;
try {
  sub = JSON.parse(INSCRICAO);
  const url = new URL(sub.endpoint);
  const host = url.hostname;
  if (url.protocol !== 'https:' || url.username || url.password || url.port || !(host === 'push.apple.com' || host.endsWith('.push.apple.com')) || !sub.keys || !/^[A-Za-z0-9_-]+$/.test(sub.keys.p256dh) || !/^[A-Za-z0-9_-]+$/.test(sub.keys.auth)) throw new Error('invalid');
  if (Buffer.from(sub.keys.p256dh, 'base64url').length !== 65 || Buffer.from(sub.keys.auth, 'base64url').length !== 16) throw new Error('invalid');
  webpush.setVapidDetails('mailto:' + (CFG.email || 'avisos@example.com'), PUBLICA, PRIVADA);
} catch { falhar('Inscrição do iPhone ou configuração VAPID inválida. Confira os segredos sem divulgá-los.'); }

const ULT = 'avisos/ultimo-aviso.txt', ULT_MENNO = 'avisos/ultimo-aviso-menno.txt';
const lerUlt = f => fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : '';
const msgs = [];
if (modo === 'edicao') {
  const idx = JSON.parse(fs.readFileSync('edicoes/index.json', 'utf8'));
  const ed = idx.edicoes[0];
  if (ed && ed.id > lerUlt(ULT)) msgs.push({ marker: ULT, id: ed.id, data: { title: `📚 ${ed.titulo}: ${ed.artigos.length} artigos novos`, body: ed.chamada, url: SITE + '#/', tag: 'edicao-' + ed.id } });
  const lote = (idx.menno || [])[0];
  if (lote && lote.id > lerUlt(ULT_MENNO)) msgs.push({ marker: ULT_MENNO, id: lote.id, data: { title: `📌 ${INDICADOS}: novos artigos`, body: lote.chamada || lote.artigos.map(a => a.titulo).join(' · '), url: SITE + '#/', tag: 'menno-' + lote.id } });
} else if (modo === 'teste') {
  msgs.push({ data: { title: '🔔 Critical Papers', body: 'Notificações configuradas! Você receberá as novas edições neste iPhone.', url: SITE + '#/ajustes', tag: 'teste' } });
} else if (modo === 'mensagem') {
  msgs.push({ data: { title: NOME, body: arg || 'Mensagem de teste', url: SITE, tag: 'mensagem' } });
} else falhar('Modo de aviso desconhecido.');
if (!msgs.length) { console.log('Nada novo para avisar.'); process.exit(0); }
let enviadas = 0;
for (const msg of msgs) {
  try {
    await webpush.sendNotification(sub, JSON.stringify(msg.data), { TTL: 60 * 60 * 24 * 3, urgency: 'normal' });
    if (msg.marker) fs.writeFileSync(msg.marker, msg.id + '\n');
    enviadas++;
  } catch (erro) {
    const status = Number.isInteger(erro?.statusCode) ? erro.statusCode : 'desconhecido';
    falhar(status === 404 || status === 410 ? 'A inscrição expirou. Reative os avisos no iPhone e atualize PUSH_IPHONE.' : `O serviço push recusou a notificação (status ${status}). Nenhum dado privado foi registrado.`);
  }
}
console.log(`Notificações aceitas pelo serviço push: ${enviadas}. A entrega final depende do aparelho.`);
