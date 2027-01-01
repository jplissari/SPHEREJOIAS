# Pauta e regras dos artigos semanais

Um artigo por semana, publicado às terças às 9h (Brasília). O arquivo entra no ar sozinho na data do nome
(`AAAA-MM-DD-slug.md`) pelo robô `.github/workflows/artigos.yml`. Para segurar um artigo, ponha `rascunho: sim`
no cabeçalho ou mude a data.

## Formato do arquivo

    ---
    titulo: Título com a palavra que as pessoas buscam
    titulo_busca: Versão de até 45 caracteres para o Google (só quando o título passar disso)
    descricao: Uma frase de até 160 caracteres para o Google
    data: AAAA-MM-DD
    capa: b30            (foto de img/, sem .jpg; de preferência de uma joia citada)
    categoria: Japamala  (Presentes, Japamala, Aromaterapia, Pedras naturais, Símbolos, Cuidados, Estilo)
    tags: palavra, outra palavra
    joias: JP01, JP02    (códigos do catálogo citados no texto)
    ---
    Texto em Markdown: ## e ### para títulos, listas com -, **negrito**, *itálico*.
    Links: [nome](joia:JP01), [coleção](colecao:japamalas), [guia](guia:usar-japamala), [orçamento](/orcamento/).
    Bloco de joias: uma linha só com [[joias: JP01, JP03, JP07]]

## Regras de conteúdo

- Português do Brasil, tom acolhedor e direto, de 700 a 1.200 palavras, frases curtas, sem travessão.
- Responder à pergunta do título logo no primeiro parágrafo (Google e IAs citam esse trecho).
- Citar de 3 a 8 joias reais do catálogo (`_fonte/data.json`) com link, e só descrever o que está nos dados delas.
- Nunca apresentar propriedade de pedra, cor, chakra ou óleo como fato médico ou promessa de cura.
  Usar "tradicionalmente associada a", "na tradição", "muita gente usa para". Terminar com a nota em itálico:
  *Os significados de pedras, símbolos e aromas citados aqui são associações tradicionais e culturais. As joias são acessórios de bem-estar e não substituem cuidados de saúde.*
- Não inventar preço, desconto, prazo, código promocional, depoimento ou estatística.
- Fechar convidando a pedir pelo WhatsApp ou montar o [orçamento](/orcamento/).
- Não repetir tema já publicado (ver os arquivos desta pasta).

## Plano de temas

| Data | Tema | Joias |
|---|---|---|
| 08/12/2026 | Presente de Natal com significado: 8 joias para cada pessoa | CP08, JP01, DF01, CP10, CP04, RL02, PP02, PS13 |
| 15/12/2026 | Como usar o japamala: guia simples para começar | JP01 a JP07 |
| 22/12/2026 | Difusor pessoal: como usar e quais óleos essenciais escolher | DF01 a DF09, PP02, PS16 |
| 29/12/2026 | Cores e pedras para o Ano Novo: a intenção de cada cor | PS01, PS04, PS10, RL02, RL05 |
| 05/01/2027 | Significado das pedras naturais: guia das pedras do catálogo | PS04, DR01, RL02, PS11, PS09, PS10, DR02, JP01 |
| 12/01/2027 | Chamador de anjo: o que é e por que é presente de gestante | CP02, CP03, CP04, CP06, CP07, CP12, CP09 |
| 19/01/2027 | Olho grego: origem, significado e como usar | CP10, PS12, PS14, PS10, CP09 |
| 26/01/2027 | Como cuidar de joias de prata e de pedras naturais | CP08, CP09, PP01, PS10 |
| 02/02/2027 | Os 7 chakras e suas cores, explicados de forma simples | PS01, JP07, PS16, DR06 |
| 09/02/2027 | Mix de pulseiras: como combinar pedras, cores e berloques | PS10, PS11, PS13, PS14, PP01 |
| 16/02/2027 | Relicário de pedras: uma pedra para cada dia | RL01 a RL05 |
| 23/02/2027 | Colar de signo: presente para Câncer, Leão e Escorpião | DR03, DR04, DR05 |

Depois disso: Dia da Mulher (8/3), meditação para iniciantes, aromaterapia no trabalho, Páscoa, Dia das Mães
(maio, publicar 3 semanas antes), Dia dos Namorados (12/6, publicar 3 semanas antes), brincos com pedras naturais.
