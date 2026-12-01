-- Para bancos que ja receberam feedback_kids_migration.sql (versao adulto/kids/both).
-- Executar uma vez ANTES de publicar o formulario com Acompanhante.
-- Instalacoes novas usam apenas feedback_schema.sql atualizado.
-- Preserva respostas antigas 'both'; nao as reclassifica como acompanhantes.
begin;

alter table public.event_feedback
  add column spectator_comfort_rating smallint check (spectator_comfort_rating between 1 and 5),
  add column spectator_visibility_rating smallint check (spectator_visibility_rating between 1 and 5),
  add column spectator_information_rating smallint check (spectator_information_rating between 1 and 5),
  drop constraint event_feedback_participation_type_check,
  drop constraint feedback_participation_answers,
  drop constraint feedback_kids_answers;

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

grant insert (
  spectator_comfort_rating, spectator_visibility_rating, spectator_information_rating
) on public.event_feedback to anon;

notify pgrst, 'reload schema';
commit;
