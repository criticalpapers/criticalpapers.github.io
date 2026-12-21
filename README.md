# Critical Papers

App (PWA) com 3 artigos científicos por semana, prioritariamente sobre terapia intensiva e medicina de emergência, incluindo clínica médica e fisiopatologia e medicina baseada em evidências, explicados em português, com questões avançadas de raciocínio clínico e notificação no celular.

Categorias aceitas no campo `area` de cada artigo: `terapia-intensiva`, `medicina-emergencia`, `clinica-medica` e `fisiopatologia-mbe`.

Os dados de quem usa o app (nome, repositório, chave pública dos avisos) ficam em **`config.json`**. Preencha pela página **`configurar.html`** do próprio app.

## O que o app faz
- Mostra a edição da semana e todas as anteriores (Biblioteca, com busca e filtros por área).
- Cada artigo tem: ficha de qualidade, números principais, o artigo explicado em português seção por seção, limitações, aplicação prática, glossário e perguntas para refletir.
- Marcar como lido, dar estrelas e escrever anotações próprias. Tudo fica guardado no aparelho de cada pessoa, com backup em arquivo (aba Avisos → Backup). Amigos que usam o mesmo app não veem as marcações uns dos outros.
- Aba **Questões**: questões no estilo de prova de faculdade, com gabarito comentado.
- Seção **Fora da curva**: comentário original por edição, em medicina intensiva, com provocação clínica, fisiopatologia, evidência, aplicação, limites e referências.
- Notificação privada no iPhone quando sai uma edição nova.

## Como as edições entram
Uma tarefa agendada de IA roda todo sábado de manhã (prompt em `PROMPT-2-EDICAO-SEMANAL.md`, no kit):
1. escolhe 3 artigos no PubMed com critérios de qualidade;
2. cria `edicoes/AAAA-MM-DD.json` (mesmo formato do modelo e das edições anteriores);
3. roda `python3 scripts/gerar-indice.py` (atualiza `edicoes/index.json` e confere os campos e as questões);
4. publica a análise editorial em `comentarios/AAAA-MM-DD.json` e atualiza `comentarios/index.json` (sem mudar o formato ou o validador de edições);
5. faz o commit e o push. O push em `edicoes/index.json` dispara o workflow **Avisar edição nova**.

Sem tarefa agendada, dá para fazer o mesmo à mão: pedir a edição à IA, subir o arquivo em `edicoes/`, rodar o `gerar-indice.py` (ou pedir à IA o `index.json` atualizado) e subir os dois. O aviso sai sozinho.

## Questões
Cada edição e cada lote traz questões no campo `questoes` do arquivo:
- pelo menos 2 por artigo; uma questão pode envolver mais de um artigo (campo `artigos`, que também pode citar artigos de edições anteriores);
- `tipo` = `multipla` (4 ou 5 `alternativas` e `correta`, o índice começando em 0) ou `discursiva`; `estilo`, `enunciado`, `resposta` (gabarito comentado) e `releia` (o que reler antes de ver a resposta);
- `banca` (Faculdade, ENADE, EF referência, Medicina, Biomedicina, Fisioterapia, Ortopedia ou Nutrição) e `nivel` (Bloom: lembrar, entender, aplicar, analisar, avaliar, criar). O guia em **`questoes/BANCA.md`** explica como cada banca pensa. Preencha a linha "Faculdade" com o jeito da sua faculdade;
- o `gerar-indice.py` para com erro se algum artigo tiver menos de 2 questões, se faltar banca ou nível, se houver menos de 2 bancas, nenhuma de curso de saúde vizinho, menos de 60% das questões em aplicar ou acima, mais de 1 em lembrar/entender ou nenhuma em avaliar/criar.

## Indicados por um especialista (opcional)
O app pode ter uma seção **📌 Indicados por…** com os estudos que um especialista comenta nas redes, explicados no mesmo formato (prompt em `PROMPT-3-INDICADOS.md`, no kit).
- Cada lote fica em `edicoes/AAAA-MM-DD-menno.json` (o sufixo `-menno` é só o nome técnico; mesmos campos dos artigos semanais, mais `post`, o link do post). Esses lotes entram na lista `menno` do `index.json` e não mudam a edição da semana nem a numeração.
- `menno/posts.json` guarda os posts já vistos, para não repetir.
- O nome que aparece no app vem de `indicados` em `config.json`.
- A seção só aparece quando existe pelo menos um lote.

## Fora da curva
Cada edição tem um comentário independente e original, inspirado na abordagem crítica do EMCrit/PulmCrit (Josh Farkas), nunca atribuído ao autor. Em `comentarios/AAAA-MM-DD.json`, mantenha o esquema da edição anterior: id, titulo, resumo, minutos, abertura, pontos (titulo, artigo, provocacao, fisiologia, evidencia, beiraLeito, limite), fechamento e referencias (titulo, url). Acrescente a entrada id, titulo, resumo, minutos a `comentarios/index.json` em ordem decrescente de data. Não trate uma extrapolação fisiológica como resultado comprovado. Links HTTPS e referências primárias verificáveis. O comentário não modifica os arquivos em `edicoes/` nem o validador.

## Notificações privadas (Web Push)
- Chave pública: `vapidPublica` em `config.json`. Chave privada: segredo **VAPID_PRIVADA** em Settings → Secrets and variables → Actions. Não gere outras chaves se as atuais funcionam.
- No iPhone, abra pelo Safari, toque em Compartilhar → Adicionar à Tela de Início e abra o ícone instalado. Na aba Avisos → Ativar avisos → Permitir.
- Toque em Copiar inscrição privada, abra Novo segredo no GitHub e crie **PUSH_IPHONE** com o conteúdo copiado no campo Secret (não em config.json, issues, variáveis, mensagens ou arquivos). Se já existir, atualize o segredo.
- Para testar, abra Actions → Avisar edição nova → Run workflow (main), deixe o teste marcado e execute. Confirme no app apenas depois de receber a notificação. Não há consulta pública à inscrição.
- O workflow só usa a inscrição privada na branch main. Guarda exclusivamente datas de envio no repositório, não escreve endpoints ou chaves nos logs. A publicação não depende de o aparelho estar cadastrado.
- Um iPhone por vez. Se trocar de aparelho, reative e atualize PUSH_IPHONE. Se a inscrição expirar, o workflow indica que é preciso atualizar o segredo. Para desligar, desative no app e remova PUSH_IPHONE no GitHub.
- Para mandar uma mensagem manual: Actions → Avisar edição nova → Run workflow, desmarque teste, preencha a mensagem e execute. Não coloque dados pessoais na mensagem.
