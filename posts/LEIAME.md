# Posts automáticos do Instagram

- `calendario.json`: os 18 posts (data, hora de Brasília, tipo, legenda).
- `midia/`: imagens (1080x1350) e Reels (1080x1920, ~12 s) de cada post.
- `publicar.py`: publica o post da vez pela API oficial do Instagram.
- `publicados.json`: registro do que já saiu (o robô atualiza sozinho).
- `.github/workflows/instagram.yml`: roda todo dia perto das 12h e 19h.

O robô só publica se o segredo `IG_TOKEN` estiver configurado em
Settings > Secrets and variables > Actions. Para testar a chave sem publicar:
Actions > "Posts do Instagram" > Run workflow (com "Só testar a chave" marcado).
Para pausar tudo: Actions > "Posts do Instagram" > ... > Disable workflow.
