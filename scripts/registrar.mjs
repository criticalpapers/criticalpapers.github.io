// Lê o corpo de uma issue "Aparelho: …" e guarda a inscrição em avisos/aparelhos.json.
// Escreve o id do aparelho em $GITHUB_OUTPUT para o passo de teste.
import fs from 'node:fs';

const corpo = process.env.CORPO || '';
const m = corpo.match(/```json\s*([\s\S]*?)```/);
if (!m) { console.log('Issue sem bloco JSON.'); process.exit(1); }
const d = JSON.parse(m[1]);
const s = d.inscricao || {};
const valido = /^[a-f0-9]{16}$/.test(d.id) && /^https:\/\//.test(s.endpoint || '') && s.keys && s.keys.p256dh && s.keys.auth;
if (!valido) { console.log('Inscrição inválida.'); process.exit(1); }

const ARQ = 'avisos/aparelhos.json';
const reg = fs.existsSync(ARQ) ? JSON.parse(fs.readFileSync(ARQ, 'utf8')) : { aparelhos: [] };
reg.aparelhos = reg.aparelhos.filter(a => a.id !== d.id);
reg.aparelhos.push({ id: d.id, nome: String(d.nome || 'Aparelho').slice(0, 40), em: new Date().toISOString(), inscricao: { endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth } } });
fs.writeFileSync(ARQ, JSON.stringify(reg, null, 1) + '\n');
fs.appendFileSync(process.env.GITHUB_OUTPUT || '/dev/null', `id=${d.id}\nnome=${String(d.nome || 'Aparelho').replace(/\n/g, ' ')}\n`);
console.log('Registrado:', d.nome, d.id, '— total', reg.aparelhos.length);
