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
