# Guia de banca — como criar as questões do app

Este guia é lido pelas tarefas antes de escrever as questões de cada edição e de cada lote de indicados.
O objetivo é que as questões **pensem como as provas das melhores faculdades da área da saúde**, sem
descer o nível, mas **coerentes com o que o leitor já estudou**. As questões são sempre ORIGINAIS: as
provas abaixo servem de referência de estilo e de nível, nunca de fonte para copiar.

## 1. A regra de ouro: nível alto sem cobrar o que ainda não foi estudado

Provas de medicina e de residência fazem perguntas difíceis porque **trazem no enunciado** os dados de
que o candidato precisa (valores de exame, gráfico, tabela, definição de um conceito novo) e cobram o
**raciocínio** sobre eles. Faça igual:

- O conteúdo que o leitor **já estudou** (perfil na própria tarefa) pode ser cobrado sem explicação.
- O conteúdo que ele **ainda não estudou** só entra se o enunciado der o necessário: uma definição curta,
  os valores, a fórmula. A questão continua difícil, porque cobra aplicar e analisar, não decorar.
- Nunca cobre um detalhe de memória que só um especialista saberia (nome de receptor raro, valor de
  referência de cabeça, nome de técnica cirúrgica). Isso não é nível alto, é pegadinha.

## 2. As bancas de referência

Cada questão declara a sua banca no campo `banca`, começando por uma destas categorias.

| Categoria (`banca` começa com) | Como essa banca pensa | Use para |
|---|---|---|
| **Faculdade** | Medicina, Faculdade de Medicina da Bahia (FMB–UFBA). A matriz é semestralizada, com componentes curriculares integrados em complexidade crescente e internato nos últimos quatro semestres. O plano de Internato em Clínica Médica prevê aprendizado em serviço, discussão de casos e diagnósticos diferenciais, avaliação de conhecimento, habilidades e atitudes e testes cognitivos sobre situações clínicas; sua bibliografia básica inclui Cecil Medicina Interna, Harrison e Condutas no Paciente Grave (Knobel). Fontes oficiais: [matriz e transição](https://fmb.ufba.br/sites/fmb.ufba.br/files/perguntas_e_respostas_sobre_a_matriz_2021_e_a_transicao.pdf) e [plano de ensino MEDE31](https://fmb.ufba.br/sites/fmb.ufba.br/files/ementas/mede31.pdf). Isso fundamenta o estilo proposto, mas não comprova o formato exato de cada prova da turma do leitor. | Casos clínicos originais em nível de médico formado, com dados de monitorização, gasometria, ventilação, hemodinâmica, investigação e crítica de evidências; priorizar decisões justificadas e segurança em terapia intensiva e emergência. |
| **ENADE** | INEP, Educação Física Bacharelado: situações-problema e estudos de caso; múltipla escolha com afirmativas I–II–III ("é correto o que se afirma em"), asserção-razão e leitura de texto, tabela ou gráfico; discursivas com padrão de resposta (o que a resposta precisa conter). | Interpretação de dados, prescrição, saúde coletiva, leitura crítica de estudo. |
| **EF referência** | Escolas de Educação Física de pesquisa forte (USP, UNICAMP, UFMG, UNIFESP, UFRGS): fisiologia do exercício quantitativa, biomecânica com cálculo (torque, braço de momento, trabalho, potência), metodologia científica e estatística. | Cálculo, gráfico força–comprimento ou força–velocidade, desenho de estudo. |
| **Medicina** | Fisiologia e bioquímica no nível de medicina (Guyton, Silverthorn, Lehninger) e provas de raciocínio clínico (Revalida, residência): caso com sinais vitais e exames, cadeia de causas em 2 ou 3 passos (mecanismo → consequência → achado), alternativas que diferem em um elo da cadeia. | Fisiologia cardiovascular, respiratória, renal, endócrina e metabólica aplicadas ao exercício; interpretar exames. |
| **Biomedicina** | Bioquímica clínica e análises: vias metabólicas e sua regulação, enzimas e marcadores (CK, lactato, glicemia, perfil lipídico, creatinina, ureia, hormônios), interpretação de laudo e de método de medida. | Bioquímica do exercício, suplementos, marcadores de dano e de estado nutricional. |
| **Fisioterapia** | Cinesiologia clínica e reabilitação: função de cada músculo (mono × biarticular, insuficiência ativa e passiva), avaliação musculoesquelética, progressão de carga na reabilitação, marcha e postura. | Escolha e ajuste de exercício, prevenção e retorno após lesão. |
| **Ortopedia** | Anatomia aplicada à lesão: mecanismo de lesão, estruturas em risco, biomecânica de tendão, ligamento, osso e cartilagem, critérios de retorno ao exercício. Sem conduta cirúrgica ou medicamentosa (não é papel do profissional de Educação Física). | Lesões, estiramentos, carga articular, exercícios em populações com dor. |
| **Nutrição** | Nutrição esportiva baseada em evidência: necessidades de proteína, energia, carboidrato, suplementos com evidência, leitura de composição corporal. | Dieta, suplementação, composição corporal. |

### Que bancas usar em cada área de artigo

- **fisiologia** → Faculdade, ENADE, Medicina (fisiologia), Fisioterapia.
- **bioquimica** → Medicina (bioquímica), Biomedicina, Nutrição.
- **biomecanica** → EF referência (cálculo), Fisioterapia, Ortopedia.
- **cinesiologia** → Faculdade, Fisioterapia, Ortopedia, EF referência.
- Em cada edição ou lote: **pelo menos 2 bancas diferentes** e **pelo menos 1 questão de um curso de saúde
  vizinho** (Medicina, Biomedicina, Fisioterapia, Ortopedia ou Nutrição). Prefira variar de uma semana para
  outra.

## 3. Nível cognitivo (campo `nivel`)

Use a taxonomia de Bloom revisada: `lembrar`, `entender`, `aplicar`, `analisar`, `avaliar`, `criar`.

- No máximo 1 questão de `lembrar` ou `entender` por edição ou lote, e só quando o conceito for a base das
  outras.
- Pelo menos 60% das questões em `aplicar` ou acima (o `gerar-indice.py` confere).
- Pelo menos 1 questão em `avaliar` ou `criar` por edição (em geral a discursiva: caso, prescrição, crítica
  de um estudo).

## 4. Técnicas para não descer o nível

1. **Cadeia de raciocínio**: a resposta certa exige 2 ou 3 passos (ex.: menos leucina → menos ativação do
   mTORC1 → menos síntese de proteína → perda de massa com balanço energético negativo). As alternativas
   erradas quebram um elo da cadeia.
2. **Dados novos no enunciado**: valores, tabela pequena ou gráfico descrito em texto para calcular ou
   interpretar. A questão não pode ser respondida só por ter lido o resumo do artigo.
3. **Transferência**: o artigo dá a base, mas a questão pede para aplicar a um caso diferente (outra
   população, outro exercício, outro músculo com a mesma lógica).
4. **Integração**: ligar 2 ou 3 artigos, ou um artigo com a base da graduação (anatomia, histologia,
   fisiologia de sistemas).
5. **Distratores que vêm de erros reais**, por exemplo:
   - ativação na eletromiografia = hipertrofia;
   - músculo biarticular trabalhando "igual" em qualquer posição da outra articulação;
   - massa magra na bioimpedância ou no DXA = músculo (esquecendo glicogênio e água);
   - "sem diferença significativa" = "provado que é igual";
   - efeito principal de grupo lido como efeito do tratamento;
   - mais carga levantada = mais estímulo;
   - inverter a ação de um músculo (flexor × extensor) ou a direção de um eixo de movimento;
   - confundir causa e consequência numa via metabólica ou hormonal.
6. **Alternativas homogêneas**: mesmo tamanho e mesma estrutura; sem "sempre", "nunca", "todas as
   anteriores"; sem pista gramatical. Uma única alternativa claramente correta.
7. **Discursiva com padrão de resposta**: a `resposta` lista o que uma resposta completa precisa conter
   (como o ENADE faz), para o leitor conseguir se corrigir.

## 5. Antes de publicar (checklist)

- [ ] Cada questão tem `banca`, `nivel`, `estilo`, `artigos`, `enunciado`, `resposta` e `releia`.
- [ ] O gabarito confere com o texto do artigo e com os números dele; só uma alternativa está certa.
- [ ] O que o leitor ainda não estudou está explicado no enunciado.
- [ ] Pelo menos 2 questões por artigo, 1 integradora quando houver ligação real, 2 bancas diferentes,
      1 banca de curso de saúde vizinho, 60% em `aplicar` ou acima, 1 em `avaliar` ou `criar`.
- [ ] Nada copiado de provas, livros ou bancas: só o estilo.
- [ ] Rode `python3 scripts/gerar-indice.py`; ele confere os campos e as proporções.
