// Teste isolado da API de tarefas da Agência (Node, sem Google): node _fonte/monitor-fila/teste-agencia.js
// Usa uma cópia em memória da FILA (dados de teste), nunca a planilha real.
const assert = require('assert'), fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = { console, Utilities: { formatDate: (d) => {
  const p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).forEach((x) => { p[x.type] = x.value; });
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; } } };
vm.createContext(ctx);
for (const f of ['monitor.gs', 'agencia.gs']) vm.runInContext(fs.readFileSync(path.join(__dirname, f), 'utf8').replace(/^if \(typeof module.*$/m, ''), ctx);

function aba(linhas) {
  return { v: linhas,
    getDataRange() { const s = this; return { getValues: () => s.v.map((r) => r.slice()), getDisplayValues: () => s.v.map((r) => r.map(String)) }; },
    getLastColumn() { return this.v[0].length; }, getLastRow() { return this.v.length; },
    appendRow(r) { this.v.push(r.slice()); },
    getRange(l, c, nl, nc) { const s = this; return {
      getValues: () => s.v.slice(l - 1, l - 1 + (nl || 1)).map((r) => r.slice(c - 1, c - 1 + (nc || 1))),
      setValue: (x) => { s.v[l - 1][c - 1] = x; } }; } };
}
const CAB = ['ID', 'Data e hora de criação', 'IA solicitante', 'IA responsável', 'Prioridade', 'Categoria', 'Descrição da tarefa', 'Dependências', 'Status', 'Prazo', 'Data e hora de início', 'Última atualização', 'Resultado', 'Evidência', 'Próxima ação', 'Aprovação humana', 'Data de conclusão'];
const linha = (id, resp, status) => CAB.map((c) => ({ 'ID': id, 'IA responsável': resp, 'Status': status, 'Descrição da tarefa': 'Teste ' + id }[c] || ''));
const abas = {
  'FILA': aba([CAB, linha('SPH-020', 'CLAUDE', 'Aguardando PagBank'), linha('SPH-012', 'MUSE', 'Bloqueado — aguardando Jandrey'), linha('SPH-022', 'CLAUDE', 'Novo'), linha('TESTE-001', 'JARVIS', 'Concluída')]),
  'HISTÓRICO': aba([['Data e hora', 'IA', 'ID da tarefa', 'Evento', 'Detalhe']]),
  'INSTRUÇÕES': aba([['Data e hora (Brasília)', 'Tarefa', 'Agente', 'Instrução', 'ID do registro']]),
  'APROVAÇÕES': aba([['Data e hora', 'Solicitante', 'Ação que requer aprovação', 'Justificativa', 'Decisão', 'Aprovado por', 'Data da decisão']]),
  'CONFIGURAÇÕES': aba([['Chave', 'Valor', 'Observação']]),
};
const ss = { getSheetByName: (n) => abas[n] || null };
const mem = {}, store = { get: (k) => mem[k], set: (k, v) => { mem[k] = v; } };
const agora = new Date(Date.UTC(2026, 11, 15, 12, 30)); // 15/12/2026 09:30 de Brasília
const run = (quem, req) => ctx.agExecutar(ss, quem, req, agora, store);
const vendedor = { email: 'teste@exemplo.com', titular: false }, titular = { email: 'dono@exemplo.com', titular: true };

// 1) Listar: tarefas com todos os campos, quem sou
let r = run(vendedor, { acao: 'listar' });
assert(r.ok && r.tarefas.length === 4 && r.tarefas[0]['ID'] === 'SPH-020' && r.eu.titular === false);

// 2) Nova tarefa: próximo ID numérico, status Novo, JARVIS encaminha quando não há IA escolhida, prazo convertido
r = run(vendedor, { acao: 'nova', rid: 'r1', descricao: 'Revisar banner de Natal', prioridade: 'Alta', prazo: '2026-12-18' });
assert.deepStrictEqual([r.ok, r.id], [true, 'SPH-023']);
let nova = abas.FILA.v[abas.FILA.v.length - 1];
assert.strictEqual(nova[0], 'SPH-023'); assert.strictEqual(nova[3], 'JARVIS'); assert.strictEqual(nova[8], 'Novo');
assert.strictEqual(nova[9], '18/12/2026'); assert.strictEqual(nova[1], '15/12/2026 09:30'); assert.strictEqual(nova[2], 'AGÊNCIA (teste@exemplo.com)');
assert(/JARVIS encaminhar/.test(nova[14]));
assert.strictEqual(abas['HISTÓRICO'].v.length, 2);

// 3) Reenvio do mesmo pedido (mesmo rid) não duplica
r = run(vendedor, { acao: 'nova', rid: 'r1', descricao: 'Revisar banner de Natal' });
assert(r.ok && r.repetido && r.id === 'SPH-023'); assert.strictEqual(abas.FILA.v.length, 6);

// 4) Fórmula injetada vira texto
run(vendedor, { acao: 'nova', rid: 'r2', descricao: '=IMPORTXML("x")', responsavel: 'muse' });
nova = abas.FILA.v[abas.FILA.v.length - 1];
assert.strictEqual(nova[6], "'=IMPORTXML(\"x\")"); assert.strictEqual(nova[3], 'MUSE'); assert.strictEqual(nova[0], 'SPH-024');

// 5) Instrução: vai para INSTRUÇÕES com o rid e para o HISTÓRICO; reenvio não duplica
r = run(vendedor, { acao: 'instrucao', rid: 'i1', tarefa: 'sph-020', agente: 'CLAUDE', texto: 'Testar de novo às 14h' });
assert(r.ok); run(vendedor, { acao: 'instrucao', rid: 'i1', tarefa: 'SPH-020', texto: 'Testar de novo às 14h' });
assert.strictEqual(abas['INSTRUÇÕES'].v.length, 2);
assert.strictEqual(JSON.stringify(abas['INSTRUÇÕES'].v[1]), JSON.stringify(['15/12/2026 09:30', 'SPH-020', 'CLAUDE', 'Testar de novo às 14h', 'i1']));
assert.strictEqual(run(vendedor, { acao: 'instrucao', rid: 'i2', tarefa: 'SPH-999', texto: 'x x x' }).ok, false);

// 6) Decisão: vendedor não pode; titular só em tarefa aguardando decisão; nunca conclui
r = run(vendedor, { acao: 'decidir', rid: 'd1', tarefa: 'SPH-012', texto: 'Pode tirar o RL02' });
assert(!r.ok && r.negado);
r = run(titular, { acao: 'decidir', rid: 'd2', tarefa: 'SPH-020', texto: 'ok' });
assert(!r.ok && /não está aguardando/.test(r.erro));
r = run(titular, { acao: 'decidir', rid: 'd3', tarefa: 'SPH-012', texto: 'Pode tirar o RL02 da roda.' });
assert(r.ok && r.status === 'Orientação Adicionada / aguardando execução');
const l12 = abas.FILA.v[2];
assert.strictEqual(l12[8], 'Orientação Adicionada / aguardando execução'); assert.strictEqual(l12[16], '');
assert.strictEqual(JSON.stringify(abas['APROVAÇÕES'].v[1].slice(4, 6)), JSON.stringify(['Pode tirar o RL02 da roda.', 'JANDREY']));
assert(abas['HISTÓRICO'].v.some((h) => h[2] === 'SPH-012' && h[4] === 'Pode tirar o RL02 da roda.'));
assert.strictEqual(run(titular, { acao: 'decidir', rid: 'd3', tarefa: 'SPH-012', texto: 'Pode tirar o RL02 da roda.' }).repetido, true);
assert.strictEqual(abas['APROVAÇÕES'].v.length, 2);

// 6b) Segunda titular (SPH-024): mesmo poder; os registros levam o nome dela
const camila = { email: 'camila@exemplo.com', titular: true, nome: 'CAMILA TESTE' };
abas.FILA.v[3][8] = 'Aguardando decisão';
r = run(camila, { acao: 'decidir', rid: 'd4', tarefa: 'SPH-022', texto: 'Manter o login Apple.' });
assert(r.ok && r.status === 'Orientação Adicionada / aguardando execução');
assert.strictEqual(abas.FILA.v[3][8], 'Orientação Adicionada / aguardando execução');
assert(/^CAMILA TESTE /.test(abas.FILA.v[3][15]));
assert.strictEqual(abas['APROVAÇÕES'].v[2][5], 'CAMILA TESTE');
assert(abas['HISTÓRICO'].v.some((h) => h[1] === 'CAMILA TESTE' && h[2] === 'SPH-022'));
// 6c) Instrução de titular numa tarefa que aguarda decisão vale como decisão
abas.FILA.v[1][8] = 'Base registrada — aguardando JANDREY';
r = run(camila, { acao: 'instrucao', rid: 'i9', tarefa: 'SPH-020', texto: 'Manter decisão' });
assert(r.ok && r.status === 'Orientação Adicionada / aguardando execução');
assert.strictEqual(abas.FILA.v[1][8], 'Orientação Adicionada / aguardando execução');
assert.strictEqual(abas['APROVAÇÕES'].v[3][4], 'Manter decisão');
// instrução de não titular não muda o status
abas.FILA.v[1][8] = 'Aguardando decisão';
run(vendedor, { acao: 'instrucao', rid: 'i10', tarefa: 'SPH-020', texto: 'Sugestão' });
assert.strictEqual(abas.FILA.v[1][8], 'Aguardando decisão');
// lista de titulares em CONFIGURAÇÕES: "Nome <email>; email"
assert.strictEqual(JSON.stringify(ctx.agLerTitulares_('Camila Kleemann <CK@exemplo.com>; Camila Spinicci <cs@exemplo.com>\nso@exemplo.com')),
  JSON.stringify([{ email: 'ck@exemplo.com', nome: 'CAMILA KLEEMANN' }, { email: 'cs@exemplo.com', nome: 'CAMILA SPINICCI' }, { email: 'so@exemplo.com', nome: 'SO@EXEMPLO.COM' }]));

// 7) Pedido sem rid ou ação estranha
assert.strictEqual(run(vendedor, { acao: 'nova', descricao: 'abcdef' }).ok, false);
assert.strictEqual(run(vendedor, { acao: 'apagar', rid: 'z' }).ok, false);
assert(ctx.agAguardaDecisao('Bloqueado — aguardando Jandrey') && !ctx.agAguardaDecisao('Aguardando PagBank'));

// 8) SPH-026: GEMINI como responsável, roteamento automático e estados dos agentes
r = run(vendedor, { acao: 'nova', rid: 'g1', descricao: 'Tratar a foto do DF01', responsavel: 'gemini' });
nova = abas.FILA.v[abas.FILA.v.length - 1];
assert(r.ok && nova[3] === 'GEMINI' && nova[8] === 'Novo');
assert.deepStrictEqual(Array.from(ctx.agRotear('Editar vídeo do Reel de Natal')), ['GEMINI']);
assert.deepStrictEqual(Array.from(ctx.agRotear('Corrigir a página de cuidados com uma foto melhor do saquinho')), ['GEMINI', 'CLAUDE']);
assert.deepStrictEqual(Array.from(ctx.agRotear('Revisar texto do roteiro de Natal')), ['JARVIS']);
assert.deepStrictEqual(Array.from(ctx.agRotear('Apostar em capacitação')), ['JARVIS']); // "capa"/"post" só como palavra inteira
const antes = abas.FILA.v.length;
r = run(titular, { acao: 'nova', rid: 'g2', descricao: 'Criar arte 3D do difusor e publicar nos stories', responsavel: 'AUTO', prioridade: 'Alta' });
assert(r.ok && r.ids.length === 2 && r.responsaveis.join() === 'GEMINI,MUSE');
const [e1, e2] = abas.FILA.v.slice(antes);
assert.deepStrictEqual([e1[3], e1[8], e1[7]], ['GEMINI', 'Novo', '—']);
assert.deepStrictEqual([e2[3], e2[8], e2[7]], ['MUSE', 'Aguardando dependência', e1[0]]);
assert(/^\[Etapa 2\/2 · GEMINI → MUSE\] /.test(e2[6]) && /quando SPH-\d+ for concluída/.test(e2[14]));
r = run(vendedor, { acao: 'nova', rid: 'g3', descricao: 'Revisar a estratégia de janeiro', responsavel: 'AUTO' });
assert(r.ok && abas.FILA.v[abas.FILA.v.length - 1][3] === 'JARVIS');
abas['CONFIGURAÇÕES'].v.push(['ESTADO_GEMINI', 'configuração PENDENTE', ''], ['ESTADO_CLAUDE', 'Conectado', ''], ['ESTADO_MUSE', 'Online!', ''], ['NOTEBOOK_GEMINI', 'javascript:alert(1)', '']);
r = run(vendedor, { acao: 'listar' });
assert.strictEqual(r.agentes.GEMINI.base, 'Configuração pendente'); assert.strictEqual(r.agentes.GEMINI.notebook, '');
assert.strictEqual(r.agentes.CLAUDE.base, 'Conectado'); assert.strictEqual(r.agentes.MUSE.base, 'Aguardando conexão');
assert.strictEqual(r.agentes.JARVIS.base, 'Aguardando conexão');
abas['CONFIGURAÇÕES'].v[abas['CONFIGURAÇÕES'].v.length - 1][1] = 'https://gemini.google.com/notebook/x';
assert.strictEqual(run(vendedor, { acao: 'listar' }).agentes.GEMINI.notebook, 'https://gemini.google.com/notebook/x');

console.log('OK: 8 cenários da API da Agência passaram');
