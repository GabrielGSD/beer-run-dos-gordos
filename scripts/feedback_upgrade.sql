-- Atualiza uma event_feedback existente para o formulario adulto/kids/acompanhante.
-- Executar o arquivo inteiro no SQL Editor do mesmo Supabase usado pelo site.
-- Substitui a execucao sequencial das migracoes kids e spectator.
-- Pode ser reaplicado; nao apaga respostas nem muda os perfis ja registrados.
-- Para um banco sem event_feedback, usar feedback_schema.sql.
begin;
set local lock_timeout = '5s';

alter table public.event_feedback
  add column if not exists participation_type text not null default 'adult',
  add column if not exists kids_experience_rating smallint check (kids_experience_rating between 1 and 5),
  add column if not exists kids_organization_rating smallint check (kids_organization_rating between 1 and 5),
  add column if not exists kids_route_rating smallint check (kids_route_rating between 1 and 5),
  add column if not exists kids_support_rating smallint check (kids_support_rating between 1 and 5),
  add column if not exists kids_suggestions text check (char_length(kids_suggestions) <= 1000),
  add column if not exists spectator_comfort_rating smallint check (spectator_comfort_rating between 1 and 5),
  add column if not exists spectator_visibility_rating smallint check (spectator_visibility_rating between 1 and 5),
  add column if not exists spectator_information_rating smallint check (spectator_information_rating between 1 and 5),
  alter column balance drop not null;

-- Recria apenas as regras de perfil conhecidas das versoes anteriores.
-- Mantem as validacoes de notas, comentarios e demais respostas.
alter table public.event_feedback
  drop constraint if exists event_feedback_participation_type_check,
  drop constraint if exists feedback_participation_answers,
  drop constraint if exists feedback_kids_answers,
  drop constraint if exists feedback_spectator_answers;

alter table public.event_feedback
  add constraint event_feedback_participation_type_check
    check (participation_type in ('adult', 'kids', 'spectator', 'both')),
  add constraint feedback_participation_answers check (
    (participation_type = 'kids' and balance is null and beer_rating is null
      and route_rating is null and support_rating is null
      and not ('social' = any(decision_factors)))
    or (participation_type in ('adult', 'both') and balance is not null)
    or (participation_type = 'spectator' and balance is null and registration_rating is null
      and route_rating is null and support_rating is null)
  ),
  add constraint feedback_kids_answers check (
    participation_type in ('kids', 'both') or (
      kids_experience_rating is null and kids_organization_rating is null
      and kids_route_rating is null and kids_support_rating is null and kids_suggestions is null
    )
  ),
  add constraint feedback_spectator_answers check (
    participation_type = 'spectator' or (
      spectator_comfort_rating is null and spectator_visibility_rating is null
      and spectator_information_rating is null
    )
  );

-- Mantem RLS e a politica INSERT existente; concede escrita nas novas colunas.
-- Nao concede leitura, edicao ou exclusao publica das respostas.
grant insert (
  participation_type, kids_experience_rating, kids_organization_rating,
  kids_route_rating, kids_support_rating, kids_suggestions,
  spectator_comfort_rating, spectator_visibility_rating, spectator_information_rating
) on public.event_feedback to anon;

-- A notificacao e entregue apos o commit, com todas as alteracoes visiveis.
notify pgrst, 'reload schema';
commit;

-- Conferencia: o resultado deve listar nove colunas.
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'event_feedback'
  and column_name in (
    'participation_type', 'kids_experience_rating', 'kids_organization_rating',
    'kids_route_rating', 'kids_support_rating', 'kids_suggestions',
    'spectator_comfort_rating', 'spectator_visibility_rating', 'spectator_information_rating'
  )
order by column_name;
