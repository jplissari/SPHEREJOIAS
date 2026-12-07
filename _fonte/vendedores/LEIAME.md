# Área de vendedores (/vendedores/)

- Página gerada por `build.py` (preencha `FIREBASE` com a configuração do app web do projeto Firebase). Não entra no menu nem no sitemap (noindex).
- Login: Firebase Authentication (e-mail e senha, cadastro público desligado). Dados: Firestore, documentos `privado/catalogo` (tabela) e `privado/acesso` (e-mails liberados).
- `firestore.rules`: regras de segurança (só e-mails da lista leem; ninguém grava pelo site).
- `sync.gs` + `appsscript.json`: script da planilha "Tabela de Preços" (Extensões > Apps Script). Envia a tabela ao Firestore a cada 10 min e quando a planilha muda; a aba "Vendedores" libera acessos e manda o convite para criar a senha.
- `assets/fb.js`: SDK do Firebase empacotado (npm firebase@13.4.0 + esbuild), para não depender de CDN.
