import test from 'node:test';
import assert from 'node:assert/strict';
import {mensagens} from './mensagens-avisos.mjs';
const now=new Date('2026-12-30T22:17:00Z'),site='https://criticalpapers.github.io/';
const index={edicoes:[{id:'2026-12-26',artigos:[{}, {}, {}]}],menno:[{id:'2026-12-27'}]};
const comentarios=[{id:'2026-12-26',titulo:'A pressão normalizou. Mas o choque acabou?'}];
const get=mode=>mensagens({mode,site,index,comentarios,now});
test('publicação envia avisos distintos com IDs e rotas válidos',()=>{
 const m=get('edicao');assert.deepEqual(m.map(x=>x.kind),['edicao','comentario','menno','teste']);
 assert.match(m[0].data.body,/3 artigos novos/);
 assert.equal(m[1].data.body,comentarios[0].titulo);
 assert.equal(m[1].data.url,site+'#/comentario/2026-12-26');
 assert.equal(m[0].data.url,site+'#/');
 assert.ok(m.every(x=>x.data.body.length<170));
});
test('modo teste nunca dispara publicações ou lembrete',()=>assert.deepEqual(get('teste').map(x=>x.kind),['teste']));
test('lembrete semanal é exclusivo e tem ID local, prazo de um dia, rota biblioteca',()=>{
 const [m]=get('lembrete');assert.equal(get('lembrete').length,1);assert.equal(m.id,'2026-12-30');assert.equal(m.ttl,86400);assert.equal(m.data.url,site+'#/biblioteca');
 const late=mensagens({mode:'lembrete',site,now:new Date('2026-12-31T01:00:00Z')});assert.equal(late[0].id,'2026-12-30');
 const retry=mensagens({mode:'lembrete',site,now:new Date('2026-12-31T14:00:00Z')});assert.equal(retry[0].id,'2026-12-30');
});
test('editorial pode sair independentemente, e entradas inválidas não disparam',()=>{
 const m=mensagens({mode:'edicao',site,index:{},comentarios,now});assert.deepEqual(m.map(x=>x.kind),['comentario','teste']);
 const n=mensagens({mode:'edicao',site,index:{edicoes:[{id:'errado'}]},comentarios:[{id:'../a',titulo:'bad'}],now});assert.deepEqual(n.map(x=>x.kind),['teste']);
});
test('chamada muito longa é truncada e não inclui HTML',()=>{
 const [m]=mensagens({mode:'edicao',site,comentarios:[{id:'2026-12-26',titulo:'<b>'+('O que a fisiologia nos ensina? ').repeat(20)+'</b>'}],now});
 assert.ok([...m.data.body].length<=155);assert.ok(!m.data.body.includes('<'));assert.ok(m.data.body.endsWith('…'));
});
test('modo inválido falha sem disparo',()=>assert.throws(()=>get('inesperado')));
