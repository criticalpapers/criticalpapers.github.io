# Critical Papers

App (PWA) com 3 artigos científicos por semana, prioritariamente sobre terapia intensiva e medicina de emergência, incluindo clínica médica e fisiopatologia e medicina baseada em evidências, explicados em português, com questões avançadas de raciocínio clínico e notificação no celular.

Categorias aceitas no campo `area` de cada artigo: `terapia-intensiva`, `medicina-emergencia`, `clinica-medica` e `fisiopatologia-mbe`.

Os dados de quem usa o app (nome, repositório, chave pública dos avisos) ficam em **`config.json`**. Para os avisos, use a nova página administrativa **`configurar-avisos.html`**.

## O que o app faz
- Mostra a edição da semana e todas as anteriores (Biblioteca, com busca e filtros por área).
- Cada artigo tem: ficha de qualidade, números principais, o artigo explicado em português seção por seção, limitações, aplicação prática, glossário e perguntas para refletir.
- Marcar como lido, dar estrelas e escrever anotações próprias. Tudo fica guardado no aparelho de cada pessoa, com backup em arquivo (aba Avisos → Backup). Amigos que usam o mesmo app não veem as marcações uns dos outros.
- Aba **Questões**: questões no estilo de prova de faculdade, com gabarito comentado.
- Seção **Fora da curva**: comentário original por edição, em medicina intensiva, com provocação clínica, fisiopatologia, evidência, aplicação, limites e referências.
- Notificações privadas por aparelho quando sai uma edição nova (após configuração).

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
Cada edição apresenta um editorial independente e original em formato de ensaio clínico-didático, inspirado no método educacional do EMCrit/PulmCrit: uma dúvida concreta (preferencialmente um caso hipotético ou um paradoxo), fisiologia explicada por mecanismos, contrapontos, evidência primária e aplicação com limites. Não copiar texto, arte nem voz autoral. Escolha um assunto central, em vez de mini-resumos desconexos.

Em `comentarios/AAAA-MM-DD.json` use id, titulo, resumo, minutos, abertura, secoes (array de objetos com titulo, paragrafos [array de strings], lista [opcional], destaque [opcional], artigo [id relacionado opcional], figura [opcional]), fechamento e referencias (array de objetos {titulo,url} com URLs HTTPS verificáveis). A figura é {arquivo,alt,legenda}: use arquivos de imagem originais em `comentarios/figuras/AAAA-MM-DD-nome.svg` (ou png/webp/jpg), sem links externos, scripts ou imagens copiadas. Use figuras acessíveis e legíveis no celular: gráficos com unidades e escala quando quantitativos, modelos conceituais explicitamente identificados, comparações e fluxogramas quando esclarecem uma decisão. Não invente resultados ou trate hipótese como dado observado. Pelo menos duas figuras úteis por edição; um fluxograma quando aplicável ao tema. A renderização aceita os antigos arquivos com pontos para compatibilidade. Atualize `comentarios/index.json` com id, titulo, resumo, minutos, preservando todas as entradas. O comentário não altera os arquivos em `edicoes/` nem o validador.

## Notificações privadas (Web Push)

- Cada leitor conectado pode ativar/desativar avisos por aparelho. No iPhone/iPad (16.4+), abra pelo Safari, toque em Compartilhar → Adicionar à Tela de Início, abra o ícone e entre na conta. Depois: Avisos → Ativar avisos → Permitir.
- O app cadastra a inscrição privada no Supabase, sem publicar endpoints ou chaves. O GitHub Actions envia avisos separados quando saem artigos novos e um Fora da curva novo (link direto ao editorial), e tenta novamente diariamente; inscrições expiradas são removidas. A chamada do Fora da curva usa o próprio título do editorial: escreva títulos provocantes, específicos e clinicamente responsáveis, de preferência uma pergunta curta. O texto rotativo dos artigos e dos lembretes está em `scripts/mensagens-avisos.mjs`, em tom descontraído, respeitoso e centrado no raciocínio crítico. Um lembrete de estudo opcional sai às quartas, às 19h17 no horário de Salvador (pode haver atraso do agendador), e pode ser desligado por aparelho sem desativar os avisos editoriais. Não há lembretes diários. Um teste pode ser solicitado por aparelho e processado na execução manual ou diária.
- Execute `scripts/migracao-avisos-editoriais.sql` **depois de** `scripts/migracao-notificacoes.sql` para separar os controles de envio e habilitar a preferência de estudo. `node --test scripts/mensagens-avisos.test.mjs` valida o conteúdo e os modos sem enviar notificações. O trigger inclui `comentarios/index.json` para editoriais publicados separadamente.
- O mecanismo multiaparelho exige a migração SQL `scripts/migracao-notificacoes.sql`, a geração de credenciais em `configurar-avisos.html`, os secrets `CP_VAPID_PRIVADA` e `CP_PUSH_DISPATCH_TOKEN`, e a chave pública em `config.json`. Só habilite `pushEnabled` após verificar a configuração. Não utilize mais PUSH_IPHONE para novas inscrições. Nunca publique credenciais.
- A migração `scripts/migracao-painel.sql` acrescenta métricas agregadas de atividade, aparelhos e artigos/questões. Habilite `adminMetricsEnabled` apenas após validar a autorização do administrador e de uma conta comum; nenhum dado individual é exposto no app.
- A conta de visitante e a leitura pública continuam disponíveis. O mecanismo usa apenas o plano gratuito do Supabase e os runners padrão do GitHub Actions em repositório público, sujeito às condições e limites dos provedores.

## Contas de leitores (Supabase)

O site continua público para visitantes. A tela Perfil permite usar contas individuais. `auth-config.json` contém somente URL e chave **publicável** (não é chave de administração); não coloque senhas, tokens privados, chaves de serviço, credenciais Google ou SMTP no repositório. O cliente oficial do Supabase é carregado em versão fixada. As operações de conta são direcionadas ao Supabase por HTTPS. `conta.js` separa os registros por conta, salva mudanças por item e conserva dados de visitante em armazenamento separado. Importação do visitante requer escolha explícita. As anotações são educacionais; não inclua dados identificáveis de pacientes. O administrador dispõe de função de estatísticas agregadas, sem leitura de notas na interface. Ative RLS e teste o isolamento antes de disponibilizar a criação de contas. Não altere `conta.js`, `auth-config.json` nem regras do Supabase durante as publicações semanais.

O SMTP transacional do Brevo (plano gratuito) está configurado privadamente no Supabase, com confirmação de e-mail obrigatória. A entrega de confirmação e recuperação em português foi verificada em 24/12/2026 em endereço de teste; mantenha as credenciais exclusivamente no provedor e no Supabase. Limite inicial de envio: 10 e-mails/hora para preservar a franquia do plano. A chave SMTP criada em 24/12/2026 vence em 24/12/2027 e pode expirar após 90 dias de inatividade: verifique e renove antes do vencimento, testando a entrega. O Brevo anonimiza o rastreamento e não armazena novas prévias de e-mails transacionais. Não é necessário serviço pago ou domínio próprio; acompanhe os limites e a entrega (o remetente de domínio gratuito pode ser reescrito pelo provedor). Google e notificações privadas foram configurados anteriormente. O modo de visitante nunca depende de login.

