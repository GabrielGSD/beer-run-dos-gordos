-- Para tabelas criadas com a versao anterior de feedback_schema.sql.
-- Executar uma vez no SQL Editor do Supabase ANTES de publicar o novo frontend.
-- Instalacoes novas usam apenas feedback_schema.sql, que ja inclui estes campos.
-- Para a versao com Acompanhante, aplicar feedback_spectator_migration.sql em seguida.
begin;

alter table public.event_feedback
  add column participation_type text not null default 'adult'
    check (participation_type in ('adult', 'kids', 'both')),
  add column kids_experience_rating smallint check (kids_experience_rating between 1 and 5),
  add column kids_organization_rating smallint check (kids_organization_rating between 1 and 5),
  add column kids_route_rating smallint check (kids_route_rating between 1 and 5),
  add column kids_support_rating smallint check (kids_support_rating between 1 and 5),
  add column kids_suggestions text check (char_length(kids_suggestions) <= 1000),
  alter column balance drop not null;

alter table public.event_feedback
  add constraint feedback_participation_answers check (
    (participation_type = 'kids' and balance is null and beer_rating is null
      and route_rating is null and support_rating is null
      and not ('social' = any(decision_factors)))
    or (participation_type in ('adult', 'both') and balance is not null)
  ),
  add constraint feedback_kids_answers check (
    participation_type <> 'adult' or (
      kids_experience_rating is null and kids_organization_rating is null
      and kids_route_rating is null and kids_support_rating is null and kids_suggestions is null
    )
  );

grant insert (
  participation_type, kids_experience_rating, kids_organization_rating,
  kids_route_rating, kids_support_rating, kids_suggestions
) on public.event_feedback to anon;

-- Atualiza o cache de colunas da API apos o commit.
notify pgrst, 'reload schema';
commit;
