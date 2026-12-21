# Leitura Científica

App (PWA) com 3 artigos científicos por semana, prioritariamente sobre terapia intensiva e medicina de emergência, incluindo clínica médica e fisiopatologia e medicina baseada em evidências, explicados em português, com questões avançadas de raciocínio clínico e notificação no celular.

Categorias aceitas no campo `area` de cada artigo: `terapia-intensiva`, `medicina-emergencia`, `clinica-medica` e `fisiopatologia-mbe`.

Os dados de quem usa o app (nome, repositório, chave pública dos avisos) ficam em **`config.json`**. Preencha pela página **`configurar.html`** do próprio app.

## O que o app faz
- Mostra a edição da semana e todas as anteriores (Biblioteca, com busca e filtros por área).
- Cada artigo tem: ficha de qualidade, números principais, o artigo explicado em português seção por seção, limitações, aplicação prática, glossário e perguntas para refletir.
- Marcar como lido, dar estrelas e escrever anotações próprias. Tudo fica guardado no aparelho de cada pessoa, com backup em arquivo (aba Avisos → Backup). Amigos que usam o mesmo app não veem as marcações uns dos outros.
- Aba **Questões**: questões no estilo de prova de faculdade, com gabarito comentado.
- Notificação no celular quando sai uma edição nova.

## Como as edições entram
Uma tarefa agendada de IA roda todo sábado de manhã (prompt em `PROMPT-2-EDICAO-SEMANAL.md`, no kit):
1. escolhe 3 artigos no PubMed com critérios de qualidade;
2. cria `edicoes/AAAA-MM-DD.json` (mesmo formato do modelo e das edições anteriores);
3. roda `python3 scripts/gerar-indice.py` (atualiza `edicoes/index.json` e confere os campos e as questões);
4. faz o commit e o push. O push em `edicoes/index.json` dispara o workflow **Avisar edição nova**.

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

## Notificações (Web Push)
- Chave pública: `vapidPublica` em `config.json`.
- Chave privada: segredo do repositório **`VAPID_PRIVADA`** (Settings → Secrets and variables → Actions).
- Cada aparelho se registra pelo app (aba Avisos → Ativar avisos). O dono registra direto pelo GitHub. Amigos mandam um pedido pelo WhatsApp com um link pronto, e o dono só toca em **Create**. O workflow **Registrar aparelho** guarda a inscrição em `avisos/aparelhos.json` e manda uma notificação de teste. Só aceita pedidos do dono ou de colaboradores do repositório.
- Inscrições expiradas são removidas sozinhas no próximo envio.
- Para mandar uma mensagem manual: Actions → Avisar edição nova → Run workflow.
- No iPhone, o app precisa estar na tela inicial (Safari → Compartilhar → Adicionar à Tela de Início).
