# Área de vendedores (/vendedores/)

- Página gerada por `build.py` (preencha `FIREBASE` com a configuração do app web do projeto Firebase). Não entra no menu nem no sitemap (noindex).
- Login: Firebase Authentication (e-mail e senha, cadastro público desligado). Dados: Firestore, documentos `privado/catalogo` (tabela) e `privado/acesso` (e-mails liberados).
- `firestore.rules`: regras de segurança (só e-mails da lista leem; ninguém grava pelo site).
- `sync.gs` + `appsscript.json`: script da planilha "Tabela de Preços" (Extensões > Apps Script). Envia a tabela ao Firestore a cada 10 min e quando a planilha muda; a aba "Vendedores" libera acessos e manda o convite para criar a senha.
- `assets/fb.js`: SDK do Firebase empacotado (npm firebase@13.4.0 + esbuild), para não depender de CDN.
- AGÊNCIA (15/12): coluna F "Agência (Sim/Não)" da aba Vendedores libera o ícone AGÊNCIA em /vendedores/. O que ele abre vem da linha "Agência: material" da aba CONFIG SITE (pasta ou .html do Drive = conteúdo copiado para `privado/agencia` e mostrado num iframe isolado; outro link = abre o endereço). `privado/agencia` só é lido pelos e-mails com Agência = Sim (regra no `firestore.rules`). O script precisa do escopo `drive.readonly`.
- AGÊNCIA · Tarefas (SPH-022): a janela da Agência tem duas abas. "Rede neural" = página do JARVIS no iframe isolado (o botão Tarefas e qualquer link para chatgpt.site dentro dela abrem a aba do site; o mapa é recalculado quando a janela aparece). "Tarefas" = painel nativo que lê e grava a FILA pelo app da Web `_fonte/monitor-fila/agencia.gs`, com o token do login. O endereço do app vem da linha "Agência: tarefas (API)" da aba CONFIG SITE e só chega ao site pelo Firestore (`privado/agencia.api`).
