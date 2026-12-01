# Pesquisa pós-evento

A página `/opiniao` (também `/opiniao/`) envia opiniões direto ao Supabase.
Não precisa de uma rota nova no Fastify. A página inicial, menu, lista de atletas
e rodapé apontam para a pesquisa. Os links antigos de consulta de inscrição e
pagamento continuam disponíveis; esta alteração não encerra inscrições na API.

## Ativação

1. Execute **uma vez** `scripts/feedback_schema.sql` no SQL Editor do projeto Supabase.
   O script é transacional e falha caso a tabela já exista, sem alterar registros.
2. Use as variáveis já existentes `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
   A segunda aceita a chave pública `anon` ou `publishable`. Nunca use `service_role`
   ou uma chave secreta no frontend.
3. Execute `npm run test:feedback`, `npm run test:analytics`,
   `npm run test:feedback:browser` e `npm run build`. O teste de navegador utiliza
   Chrome local (ou `BROWSER_BINARY`), credenciais fictícias e interceptação de rede.
4. Publique o build no hosting existente. `_redirects` inclui a nova página para
   acesso direto e atualização da aba; em outro hosting configure o mesmo rewrite.
5. Confira em homologação um envio e as permissões abaixo antes de divulgar o link.

O SQL e a publicação não são executados pelos testes. A tabela armazena notas,
escolhas, comentários opcionais, edição, horário de recebimento e um UUID aleatório
de tentativa, sem relação com atleta, telefone, e-mail, CPF ou usuário autenticado.

## Navegação por etapas

A abertura tem um botão **Começar**. A pesquisa exibe apenas a etapa atual,
com progresso e botões **Voltar** e **Próximo** sempre disponíveis na parte inferior.
São 14 etapas para corrida/caminhada ou kids e 13 para acompanhante, incluindo
a escolha do perfil e a confirmação final. Notas por aspecto aparecem em pares;
comentários, escolhas e a nota geral têm telas próprias.

**Próximo** valida os campos obrigatórios da etapa, sem enviar ao banco. Perguntas
opcionais podem ficar em branco. **Voltar** conserva as respostas. A última tela
permite revisar e oferece **Enviar opinião**; todos os dados são validados novamente
antes do envio. A falha de envio conserva as respostas e permite tentar de novo.

As telas são dimensionadas para caber no viewport, inclusive em 320 × 568 e
844 × 390. A página não rola. Texto ampliado ou teclado virtual podem exigir
rolagem dentro da área de perguntas para manter todo o conteúdo acessível;
os botões de navegação permanecem fora dessa área. A altura acompanha o viewport
visual do navegador. Esta mudança de navegação não exige nova migração do banco.

A navegação reserva pelo menos 72 px abaixo dos botões, além da área segura do
dispositivo. Quando o selo do Netlify aparece, mede `#nl-badge` dentro de
`#nl-badge-frame` e aumenta a folga para manter 16 px entre o selo e os botões.
Observadores acompanham carregamento tardio, redimensionamento e remoção do selo;
se o documento do iframe estiver inacessível, usa o retângulo externo do iframe.
Em telas pequenas, a disposição das opções é compactada; na horizontal, a
navegação fica ao lado das perguntas. Os testes de navegador incluem um iframe
simulado com as medidas do selo e mudanças de tamanho. É necessário publicar o
novo build para aplicar essa correção no site hospedado.

## Corrida kids e acompanhantes

A pesquisa começa pela escolha `adult` (corrida/caminhada), `kids` (responsável)
ou `spectator` (acompanhante). A seção kids tem quatro notas opcionais:
experiência das crianças, organização, percurso/distância e apoio da equipe,
além de um comentário opcional. O responsável avalia em conjunto as crianças
que acompanhou, sem informar nomes ou dados pessoais.

Na opção `kids`, a nota geral e a intenção de voltar se referem à corrida kids.
Perguntas sobre cerveja, equilíbrio com a confraternização e percurso/apoio da
prova adulta não aparecem e são gravadas como NULL. O fator `social` (resenha)
também não aparece.

Na opção `spectator`, a avaliação é de quem ficou assistindo. Há notas opcionais
para conforto/estrutura, visibilidade/espaço e informações ao público, além dos
aspectos comuns que a pessoa vivenciou. Inscrição, percurso, apoio aos atletas e
equilíbrio entre corrida e confraternização ficam ocultos e são gravados como NULL.
Custo-benefício é opcional; a intenção de voltar se refere a voltar como acompanhante.
Os comentários perguntam sobre a experiência de acompanhar e o que faltou para o público.

Trocar de perfil limpa as notas que deixaram de aparecer, os comentários exclusivos
da kids quando aplicável, a nota geral, o custo-benefício e a intenção de voltar.

**Banco já existente:** execute o arquivo inteiro `scripts/feedback_upgrade.sql`
no SQL Editor do mesmo projeto Supabase configurado no site. Ele reúne os campos
kids e acompanhantes, as regras de perfil e as permissões INSERT nas novas colunas.
Pode ser reaplicado tanto no banco original quanto após as migrações antigas,
sem apagar respostas. Ao final, a consulta de conferência deve listar nove colunas.
As migrações `feedback_kids_migration.sql` e `feedback_spectator_migration.sql`
ficam como histórico; não precisam ser executadas junto com o upgrade.
Para uma instalação nova, use apenas `feedback_schema.sql` atualizado.

O erro `PGRST204` mencionando `kids_experience_rating` indica que a API não
encontra essa coluna no cache do esquema. O formulário envia todos os campos,
inclusive os opcionais como NULL; por isso a atualização é necessária para os três
perfis. Após o upgrade, aguarde alguns segundos e tente **Enviar opinião** novamente
na mesma aba, sem recarregar e perder as respostas. Se todas as colunas já existirem
e o erro continuar, confira se o projeto atualizado corresponde a `VITE_SUPABASE_URL`
e execute `NOTIFY pgrst, 'reload schema';` no SQL Editor para solicitar a atualização
do cache ([PostgREST](https://docs.postgrest.org/en/stable/references/schema_cache.html)).

Para validar a migração localmente com PostgreSQL em WebAssembly (PGlite), sem
conectar ao Supabase nem modificar as dependências do site:

```sh
npm install --prefix artifacts/feedback-db-validation --no-save --package-lock=false --ignore-scripts @electric-sql/pglite
node scripts/test-feedback-schema.mjs
```

O teste cobre o banco original, as versões kids e acompanhantes e uma instalação
nova; verifica reaplicação, preservação de respostas, envio dos três perfis,
validações e permissões. A atualização do cache PostgREST deve ser confirmada no
Supabase após executar o SQL; o teste local não simula essa API.

A migração kids atribui `adult` às respostas originais, sem comprovar a modalidade
de quem respondeu. A migração de acompanhantes preserva eventuais respostas antigas
`both` como histórico, sem convertê-las em acompanhantes. `both` não é mais oferecido
nem aceito pelo frontend; sua compatibilidade no banco preserva os dados anteriores.

Quem já enviou a pesquisa continua vendo a confirmação: a atualização não libera
uma segunda resposta nem altera a chave de armazenamento do navegador.

## Permissões e validação

RLS está habilitado. `anon` recebe somente INSERT nas colunas de resposta;
não recebe SELECT, UPDATE ou DELETE, nem pode definir `created_at`.
`authenticated` não recebe acesso. Um cliente Supabase separado, sem persistência
de autenticação, garante que o formulário não reutilize uma sessão de staff.
O banco valida notas, tamanho dos comentários, edição e até três fatores válidos
sem repetição, mesmo quando alguém ignora a validação do navegador.

O POST deve usar retorno mínimo, sem `.select()`. Consulta pública deve falhar,
assim como edição e exclusão. Os resultados ficam disponíveis no Table Editor / SQL
Editor para a organização; `service_role` pode lê-los apenas em ambiente servidor.
Não há painel público de respostas.

## Repetições e privacidade

O navegador guarda apenas `{ id, sent }` em `beer-run-feedback-2026`, não as opiniões.
Uma repetição após falha de rede utiliza o mesmo UUID; conflito da chave primária
é tratado como confirmação de recebimento. Após sucesso, aparece o agradecimento.
O formulário conserva os campos durante uma falha, mas recarregar a página perde
os textos ainda não enviados. Sem localStorage, a proteção funciona só na aba atual.

Isso não verifica participação nem garante uma resposta por pessoa. Limpar o
armazenamento ou trocar de navegador permite responder de novo. RLS não impede
spam de inserts válidos: para limitar automação, adicione uma Edge Function/API
com rate limiting e validação de CAPTCHA no servidor antes de ampliar a divulgação.

A pesquisa não inicializa Google Analytics. Não registra IP ou user agent na tabela;
o provedor de hospedagem e o Supabase podem manter logs operacionais próprios.
O texto pede que participantes não incluam dados pessoais nos comentários.

## Leitura dos resultados

Execute as consultas pelo SQL Editor, nunca pelo cliente público:

```sql
select participation_type, count(*) as respostas,
       round(avg(overall_rating), 1) as experiencia_media,
       round(avg(value_rating), 1) as custo_beneficio_medio
from public.event_feedback where event_key = 'beer-run-2026'
group by participation_type;

select participation_type, return_intent, count(*) as respostas
from public.event_feedback where event_key = 'beer-run-2026'
group by participation_type, return_intent order by respostas desc;

select factor, count(*) as respostas
from public.event_feedback cross join lateral unnest(decision_factors) as factor
where event_key = 'beer-run-2026'
group by factor order by respostas desc;
```

Notas por aspecto e custo-benefício sem avaliação ficam NULL e não entram na média.
Separe as notas gerais e intenções de voltar por `participation_type`, pois a opção
kids avalia uma experiência diferente. Para avaliar especificamente a corrida kids:

```sql
select participation_type, count(*) as respostas,
       count(kids_experience_rating) as avaliacoes_kids,
       round(avg(kids_experience_rating), 1) as experiencia_kids_media,
       round(avg(kids_organization_rating), 1) as organizacao_kids_media,
       round(avg(kids_route_rating), 1) as percurso_kids_medio,
       round(avg(kids_support_rating), 1) as apoio_kids_medio
from public.event_feedback
where event_key = 'beer-run-2026' and participation_type in ('kids', 'both')
group by participation_type;
```

Para as notas específicas de quem ficou assistindo:

```sql
select count(*) as acompanhantes,
       count(spectator_comfort_rating) as avaliacoes_de_conforto,
       round(avg(spectator_comfort_rating), 1) as conforto_medio,
       round(avg(spectator_visibility_rating), 1) as visibilidade_media,
       round(avg(spectator_information_rating), 1) as informacoes_media
from public.event_feedback
where event_key = 'beer-run-2026' and participation_type = 'spectator';
```

Separe `definitely_yes` de `probably_yes`; intenção não é inscrição confirmada.
Para encerrar a coleta, revogue INSERT e publique uma mensagem de pesquisa encerrada:

```sql
drop policy feedback_insert_only on public.event_feedback;
```

Referências: [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security)
e [chaves públicas](https://supabase.com/docs/guides/getting-started/api-keys).
