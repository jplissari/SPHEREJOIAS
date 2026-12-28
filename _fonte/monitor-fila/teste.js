// Teste isolado da lógica do monitor (Node, sem Google): node _fonte/monitor-fila/teste.js
const assert = require('assert');
require.extensions['.gs'] = require.extensions['.js']; // .gs é JavaScript do Apps Script
const { avaliar, parseData, horasNaJanela, idsDaCelula, ultimosAvancos, textoAlertas, assuntoAlertas } = require('./monitor.gs');
const T = (id, resp, status, atual, prazo, evid) =>
  ({ id, responsavel: resp, descricao: id, status, atualizacao: parseData(atual), prazo: parseData(prazo), evidencia: evid || '' });

// Retrato da FILA em 13/12/2026 22:16 (IDs, status, datas; textos omitidos)
const fila = [
  T('SPH-001', 'MUSE', 'Concluída', '12/12/2026 15:10', '12/12/2026', 'doc'),
  T('SPH-002', 'CLAUDE', 'Aguardando CLAUDE', '12/12/2026 15:20', '—', 'doc'),
  T('SPH-003', 'JARVIS', 'Em andamento', '12/12/2026 15:58', '—', 'tabela'),
  T('TESTE-001', 'JARVIS', 'Concluída', '12/12/2026 15:58', '', 'FILA!A5:Q5'),
  T('TESTE-002', 'MUSE', 'Concluída', '12/12/2026 15:22', '', 'FILA'),
  T('SPH-004', 'MUSE', 'Concluída', '12/12/2026 15:36', '12/12/2026', 'prévia'),
  T('SPH-005', 'MUSE', 'Concluída', '12/12/2026 20:30', '12/12/2026', 'catálogo'),
  T('SPH-006', 'MUSE', 'Concluída', '12/12/2026 20:35', '12/12/2026', 'Cérebro'),
  T('SPH-007', 'MUSE', 'Bloqueado — acesso Chatfuel', '13/12/2026 20:30', '—', 'HISTÓRICO 24'),
];
const monit = [
  { ia: 'MUSE', consulta: parseData('13/12/2026 20:30') },
  { ia: 'CLAUDE', consulta: parseData('13/12/2026 21:05') },
  { ia: 'JARVIS', consulta: parseData('13/12/2026 22:04') },
  { ia: 'MONITOR (Apps Script)', consulta: null },
];
const agora = parseData('13/12/2026 22:16');
const tipos = a => a.map(x => x.tipo + ':' + x.id).sort();

// 1) Situação real: SPH-003 parada desde 12/12 15:58 -> PARALISADA; SPH-007 atualizada às 20:30 -> ok
let r = avaliar(fila, monit, agora, fila.map(t => t.id));
assert.deepStrictEqual(tipos(r), ['PARALISADA:SPH-003']);

// 2) Nova tarefa com status "Aguardando X" é detectada (a v1 só via status "Nova")
r = avaliar(fila.concat([T('SPH-008', 'CLAUDE', 'Aguardando CLAUDE', '13/12/2026 22:10', '—')]), monit, agora, fila.map(t => t.id));
assert(tipos(r).includes('NOVA_TAREFA:SPH-008'));

// 3) Primeira execução sem IDs memorizados não alerta tudo como novo
r = avaliar(fila, monit, agora, null);
assert(!tipos(r).some(t => t.startsWith('NOVA_TAREFA')));

// 4) Concluída sem evidência é detectada (na v1 o teste ficava depois do "return" e nunca rodava)
r = avaliar([T('X-1', 'MUSE', 'Concluída', '13/12/2026 10:00', '', '')], [], agora, ['X-1']);
assert.deepStrictEqual(tipos(r), ['SEM_EVIDENCIA:X-1']);

// 5) Duplicidade de ID
r = avaliar([fila[1], fila[1]], [], agora, ['SPH-002']);
assert(tipos(r).includes('DUPLICIDADE:SPH-002'));

// 6) Prazo vencido em tarefa aberta
r = avaliar([T('X-2', 'CLAUDE', 'Aguardando CLAUDE', '13/12/2026 21:00', '13/12/2026 12:00')], [], agora, ['X-2']);
assert.deepStrictEqual(tipos(r), ['ATRASADA:X-2']);

// 7) IA sem consulta há mais de 6h dentro da janela (3 consultas/dia: intervalo normal de 5h não alerta); madrugada não alerta
const monit2 = [{ ia: 'JARVIS', consulta: parseData('13/12/2026 10:00') }];
assert.deepStrictEqual(tipos(avaliar([], monit2, parseData('13/12/2026 15:00'), [])), []);
assert.deepStrictEqual(tipos(avaliar([], monit2, parseData('13/12/2026 16:30'), [])), ['SEM_CONSULTA:JARVIS']);
// caso real 14/12 13:05: MUSE consultou 10:05 e estava na rodada das 13h -> não deve alertar
assert.deepStrictEqual(tipos(avaliar([], [{ ia: 'MUSE', consulta: parseData('14/12/2026 10:05') }], parseData('14/12/2026 13:05'), [])), []);
// manhã: consulta das 18h da véspera; antes das 14h não alerta (janela começa em 8h + 6h)
assert.deepStrictEqual(tipos(avaliar([], [{ ia: 'CLAUDE', consulta: parseData('13/12/2026 18:05') }], parseData('14/12/2026 09:00'), [])), []);
assert.deepStrictEqual(tipos(avaliar([], monit2, parseData('14/12/2026 03:00'), [])), []);

// 8) Fuso: "13/12/2026 22:16" em Brasília = 14/12 01:16 UTC
assert.strictEqual(parseData('13/12/2026 22:16').toISOString(), '2026-12-14T01:16:00.000Z');

// ---- v3 (14/12/2026, pedido do JARVIS HISTÓRICO 38): avanço por ID no HISTÓRICO, excluindo consultas ----
const H = (data, ia, id, evento) => ({ data: parseData(data), ia, id, evento });
// Trecho real do HISTÓRICO (linhas 2, 26–38), textos de detalhe omitidos
const historico = [
  H('12/12/2026 15:06', 'JARVIS', 'SPH-001/002/003', 'Tarefas criadas'),
  H('13/12/2026 10:30', 'MUSE', 'SPH-007', 'Sem novidades; execução novamente bloqueada no login'),
  H('13/12/2026 12:30', 'MUSE', 'SPH-007', 'Sem novidades; execução novamente bloqueada no login'),
  H('13/12/2026 21:05', 'CLAUDE', '—', 'Rotina configurada'),
  H('13/12/2026 21:05', 'CLAUDE', 'SPH-002', 'Concluída'),
  H('13/12/2026 22:04', 'JARVIS', 'SPH-003', 'Diagnóstico SPH-002 confirmado. Status divergente'),
  H('13/12/2026 22:25', 'CLAUDE', 'SPH-008', 'IDs conciliados; monitor revisado e testado'),
  H('14/12/2026 07:57', 'JARVIS', 'SPH-003', 'SPH-002 conciliada e monitor separado em SPH-008. Risco de alerta indevido'),
];

// 9) "SPH-001/002/003" vale para os três IDs; "—" não vale para nenhum
assert.deepStrictEqual(idsDaCelula('SPH-001/002/003'), ['SPH-001', 'SPH-002', 'SPH-003']);
assert.deepStrictEqual(idsDaCelula('—'), []);

// 10) Caso apontado pelo JARVIS: FILA L4 parada em 12/12 15:58, mas avanço no HISTÓRICO às 22:04 -> sem alerta indevido
r = avaliar(fila, monit, agora, fila.map(t => t.id), historico.filter(h => h.data <= agora));
assert.deepStrictEqual(tipos(r), []);

// 11) Consultas "Sem novidades" e registros do próprio MONITOR não contam como avanço
const fila7 = [T('SPH-007', 'MUSE', 'Bloqueado — acesso Chatfuel', '13/12/2026 08:30', '—', 'x')];
const h7 = [H('13/12/2026 12:30', 'MUSE', 'SPH-007', 'Sem novidades; execução novamente bloqueada no login'),
  H('13/12/2026 13:00', 'MONITOR', 'SPH-007', 'Alerta PARALISADA')];
assert.deepStrictEqual(tipos(avaliar(fila7, [], parseData('13/12/2026 14:00'), ['SPH-007'], h7)), ['PARALISADA:SPH-007']);
assert.deepStrictEqual(ultimosAvancos(h7), {});

// 12) Avanço real no HISTÓRICO há mais de 4h e FILA também velha -> continua alertando
assert.deepStrictEqual(tipos(avaliar(fila, monit, parseData('14/12/2026 12:30'), fila.map(t => t.id), historico)
  .filter(a => a.tipo === 'PARALISADA')), ['PARALISADA:SPH-003', 'PARALISADA:SPH-007']);
assert.deepStrictEqual(tipos(avaliar(fila, monit, parseData('14/12/2026 11:00'), fila.map(t => t.id), historico)
  .filter(a => a.tipo === 'PARALISADA')), ['PARALISADA:SPH-007']);
// 13) E-mail de alertas (aprovado 14/12 15:22): um e-mail por execução, todos os alertas novos no corpo
const novos = [{ tipo: 'PARALISADA', id: 'SPH-012', mensagem: 'Sem atualização há mais de 4h.' },
  { tipo: 'SEM_CONSULTA', id: 'MUSE', mensagem: 'MUSE sem consulta há mais de 6h.' }];
assert.strictEqual(assuntoAlertas(novos), '[SPHERE] Alertas da FILA (2)');
assert.strictEqual(textoAlertas(novos),
  '[PARALISADA] SPH-012 — Sem atualização há mais de 4h.\n[SEM_CONSULTA] MUSE — MUSE sem consulta há mais de 6h.');

// ---- v5 (15/12/2026, pedido do JARVIS HISTÓRICO 15/12 08:00) ----
// 14) Prazo como data NATIVA: o Sheets entrega meia-noite no fuso da planilha (America/Los_Angeles).
//     15/12/2026 00:00 em Los Angeles = 15/12 08:00 UTC = 05:00 de Brasília (era o alerta ATRASADA das 05:02 da SPH-009).
const nativaLA = new Date('2026-12-15T08:00:00Z');
assert.strictEqual(parseData(nativaLA, 'America/Los_Angeles').toISOString(), parseData('15/12/2026').toISOString());
assert.strictEqual(parseData('15/12/2026').toISOString(), '2026-12-16T02:59:00.000Z'); // 15/12 23:59 de Brasília
const sph009 = [{ id: 'SPH-009', responsavel: 'CLAUDE', descricao: 'x', status: 'Base registrada — aguardando JANDREY',
  atualizacao: parseData('14/12/2026 13:20'), prazo: parseData(nativaLA, 'America/Los_Angeles'), evidencia: 'x' }];
assert.deepStrictEqual(tipos(avaliar(sph009, [], parseData('15/12/2026 05:02'), ['SPH-009'])), []);
assert.deepStrictEqual(tipos(avaliar(sph009, [], parseData('15/12/2026 23:30'), ['SPH-009'])), []);
// v6: vencido à meia-noite, o aviso só sai quando abre a janela (08:00)
assert.deepStrictEqual(tipos(avaliar(sph009, [], parseData('16/12/2026 00:05'), ['SPH-009'])), []);
assert.deepStrictEqual(tipos(avaliar(sph009, [], parseData('16/12/2026 08:00'), ['SPH-009'])), ['ATRASADA:SPH-009']);
// 15) Prazo em TEXTO sem hora (ex.: "13/01/2027") também vence no fim do dia de Brasília
assert.strictEqual(parseData('13/01/2027').toISOString(), '2027-01-14T02:59:00.000Z');
// 16) Data+hora nativa no fuso da planilha é lida como aparece na célula (hora de Brasília)
assert.strictEqual(parseData(new Date('2026-12-15T04:40:00Z'), 'America/Los_Angeles').toISOString(),
  parseData('14/12/2026 20:40').toISOString());
// 17) Paralisação conta só a janela 08:00–23:00: SPH-003/SPH-011 com avanço 14/12 22:06 não alertam às 02:07 nem 04:02
const H4 = 3600000;
assert.strictEqual(horasNaJanela(parseData('14/12/2026 22:06'), parseData('15/12/2026 04:02')), 54 * 60000);
const jarvis = [{ id: 'SPH-003', responsavel: 'JARVIS', descricao: 'x', status: 'Em andamento',
  atualizacao: parseData('14/12/2026 22:06'), prazo: null, evidencia: 'x' }];
assert.deepStrictEqual(tipos(avaliar(jarvis, [], parseData('15/12/2026 02:07'), ['SPH-003'])), []);
assert.deepStrictEqual(tipos(avaliar(jarvis, [], parseData('15/12/2026 04:02'), ['SPH-003'])), []);
// 54 min na véspera + 3h06 de manhã = 4h00 (ainda não); às 11:10 passa de 4h
assert.deepStrictEqual(tipos(avaliar(jarvis, [], parseData('15/12/2026 11:06'), ['SPH-003'])), []);
assert.deepStrictEqual(tipos(avaliar(jarvis, [], parseData('15/12/2026 11:10'), ['SPH-003'])), ['PARALISADA:SPH-003']);
// dentro do mesmo dia continua igual à v4: 4h corridas na janela
assert.strictEqual(horasNaJanela(parseData('15/12/2026 09:00'), parseData('15/12/2026 13:00')), 4 * H4);
assert.strictEqual(horasNaJanela(parseData('15/12/2026 23:30'), parseData('16/12/2026 07:59')), 0);
// 18) v6: lembretes diários (ATRASADA, PARALISADA) não saem de madrugada (HISTÓRICO 16/12 02:07, 04:02, 05:03)
const velha = [{ id: 'SPH-003', responsavel: 'JARVIS', descricao: 'x', status: 'Em andamento',
  atualizacao: parseData('12/12/2026 15:58'), prazo: null, evidencia: 'x' },
  { id: 'SPH-009', responsavel: 'CLAUDE', descricao: 'x', status: 'Aguardando', atualizacao: parseData('15/12/2026 16:04'),
  prazo: parseData('15/12/2026'), evidencia: 'x' }];
['16/12/2026 02:07', '16/12/2026 05:03', '16/12/2026 07:59', '16/12/2026 23:00'].forEach(h =>
  assert.deepStrictEqual(tipos(avaliar(velha, [], parseData(h), ['SPH-003', 'SPH-009'])), [], h));
assert.deepStrictEqual(tipos(avaliar(velha, [], parseData('16/12/2026 08:00'), ['SPH-003', 'SPH-009'])),
  ['ATRASADA:SPH-009', 'PARALISADA:SPH-003']);
console.log('OK: 18 cenários aprovados');
