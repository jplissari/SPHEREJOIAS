# Área de vendedores (/vendedores/)

- Página gerada por `build.py` (preencha `FIREBASE` com a configuração do app web do projeto Firebase). Não entra no menu nem no sitemap (noindex).
- Login: Firebase Authentication (e-mail e senha, cadastro público desligado). Dados: Firestore, documentos `privado/catalogo` (tabela) e `privado/acesso` (e-mails liberados).
- `firestore.rules`: regras de segurança (só e-mails da lista leem; ninguém grava pelo site).
- `sync.gs` + `appsscript.json`: script da planilha "Tabela de Preços" (Extensões > Apps Script). Envia a tabela ao Firestore a cada 10 min e quando a planilha muda; a aba "Vendedores" libera acessos e manda o convite para criar a senha.
- `assets/fb.js`: SDK do Firebase empacotado (npm firebase@13.4.0 + esbuild), para não depender de CDN.
- AGÊNCIA (15/12): coluna F "Agência (Sim/Não)" da aba Vendedores libera o ícone AGÊNCIA em /vendedores/. O que ele abre vem da linha "Agência: material" da aba CONFIG SITE (pasta ou .html do Drive = conteúdo copiado para `privado/agencia` e mostrado num iframe isolado; outro link = abre o endereço). `privado/agencia` só é lido pelos e-mails com Agência = Sim (regra no `firestore.rules`). O script precisa do escopo `drive.readonly`.
- AGÊNCIA · Tarefas (SPH-022): a janela da Agência tem duas abas. "Rede neural" = página do JARVIS no iframe isolado (o botão Tarefas e qualquer link para chatgpt.site dentro dela abrem a aba do site; o mapa é recalculado quando a janela aparece). "Tarefas" = painel nativo que lê e grava a FILA pelo app da Web `_fonte/monitor-fila/agencia.gs`, com o token do login. O endereço do app vem da linha "Agência: tarefas (API)" da aba CONFIG SITE e só chega ao site pelo Firestore (`privado/agencia.api`).
- AGÊNCIA · Rede neural nativa (SPH-026, 16/12): a aba "Rede neural" deixou de mostrar a página do JARVIS num iframe e passou a ser o mapa do próprio site (`assets/agencia-rede.js`), com a estrutura aprovada pelo JANDREY em 16/12: JANDREY → CAMILA; diretores JARVIS, CLAUDE, GEMINI e MUSE com três gerências cada; fluxo SPHERE → CLAUDE → GEMINI → MUSE → SPHERE. Estado de cada agente vem da FILA (CONFIGURAÇÕES › ESTADO_<AGENTE> + tarefas). No computador o mapa cabe na tela; no celular vira colunas com rolagem, sem sobreposição. A linha "Agência: material" segue necessária só para liberar o ícone.

# Loja do site (carrinho, pagamento e Meu pedido)

- `loja.gs`: mesmo projeto Apps Script e mesmo app da Web do `CLIENTES_URL` (rotas `?loja=...`, ligadas em `clientes.gs`).
- Aba **VENDAS**: cada compra vira uma linha (Pedido, Status, OK pagamento, Código de rastreio, cliente, endereço, itens, valores...).
  - Pagamento pelo PagBank marca sozinho: Status "Aguardando postagem", OK marcado, e-mail ao cliente e à loja.
  - Pagamento combinado por fora (Pix direto): marque a caixa **OK pagamento**.
  - Postou: cole o **Código de rastreio**. Status vira "Postado" e o cliente recebe o link.
  - Entregou: mude o Status para **Entregue**. O cliente recebe o e-mail final.
- Aba **FRETE E ENTREGA** (linhas do carrinho, coluna B): frete fixo provisório, CEP de origem, medidas da caixa, frete grátis, e-mail que recebe aviso de venda.
- Propriedades do script: `PAGBANK_TOKEN` (PagBank, produção; meio de pagamento escolhido pela SPHERE em 15/12), `MP_ACCESS_TOKEN` (Mercado Pago, opcional e não usado; com os dois, o cliente escolheria no carrinho), `ME_TOKEN` (Melhor Envio), `WEBAPP_URL` (endereço /exec).
- Instalação: colar `loja.gs` no projeto, atualizar `clientes.gs`, `sync.gs` e o manifesto (`appsscript.json`, escopo de e-mail),
  rodar `instalarLoja()` uma vez, e publicar nova versão do app da Web (Gerenciar implantações > editar > Nova versão).
- Site: `CARRINHO = True` em `build.py` (exige `PRECOS_PUBLICOS = True`). Prévia local: `SPHERE_PREVIA_LOJA=1`.
