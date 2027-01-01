# Fonte do site SPHERE Joias

O site é gerado por `build.py` a partir de `data.json` (coleções `C` e guias de uso `U`).

    python3 _fonte/build.py _fonte/data.json . https://spherejoias.com.br/

Para trocar o endereço (ex.: domínio próprio), passe outra URL base no terceiro argumento.

## Pinterest

As imagens verticais dos Pins (1000x1500) ficam em `img/pin/` e são geradas a partir da primeira foto de cada joia:

    python3 _fonte/pins.py _fonte/data.json .

Rode antes do `build.py` quando entrar joia nova. O build gera os feeds RSS em `feed/`: `joias.xml` (todas) e um por coleção (`feed/<coleção>.xml`).
No Pinterest, cada feed é ligado a uma pasta e cada item novo vira um Pin sozinho.
Para reivindicar o site, coloque o código da meta tag em `PINTEREST_VERIFY` no `build.py` e gere de novo.

## Preços e Google Shopping

Os preços e o estoque ficam em `precos.json` (copiados da planilha "Tabela de Preços SPHERE Joias"; estoque `null` = não informado, `0` = esgotado).
Com `PRECOS_PUBLICOS = True` no `build.py`, cada joia mostra o preço, o JSON-LD ganha a oferta e o build gera `feed/google.xml`,
o feed de produtos do Google Merchant Center (https://spherejoias.com.br/feed/google.xml, busca programada no Merchant Center).
Com `False`, o site volta a "sob consulta" e o feed é apagado.

## IndexNow (Bing e outros buscadores)

A chave IndexNow fica no arquivo `609b92fe0d515056751b7da25f6259d6.txt` na raiz (não apague nem renomeie).
A cada push na main que muda páginas, `.github/workflows/indexnow.yml` envia as URLs alteradas para api.indexnow.org.

## Datas do sitemap

`lastmod.json` guarda a data em que o conteúdo de cada página mudou (título, descrição, texto e fotos). O `build.py` atualiza
o arquivo sozinho e usa essas datas no `sitemap.xml`. Não apague nem edite à mão: sem ele, todas as páginas voltam a ter a data do dia.
