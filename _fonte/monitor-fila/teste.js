// Teste isolado da lógica do monitor (Node, sem Google): node _fonte/monitor-fila/teste.js
const assert = require('assert');
require.extensions['.gs'] = require.extensions['.js']; // .gs é JavaScript do Apps Script
const { avaliar, parseData } = require('./monitor.gs');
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

// 7) IA sem consulta há mais de 3h dentro da janela; fora da janela (madrugada) não alerta
const monit2 = [{ ia: 'JARVIS', consulta: parseData('13/12/2026 10:00') }];
assert.deepStrictEqual(tipos(avaliar([], monit2, parseData('13/12/2026 15:00'), [])), ['SEM_CONSULTA:JARVIS']);
assert.deepStrictEqual(tipos(avaliar([], monit2, parseData('14/12/2026 03:00'), [])), []);

// 8) Fuso: "13/12/2026 22:16" em Brasília = 14/12 01:16 UTC
assert.strictEqual(parseData('13/12/2026 22:16').toISOString(), '2026-12-14T01:16:00.000Z');
console.log('OK: 8 cenários aprovados');
