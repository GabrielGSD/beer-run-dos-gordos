-- Executar uma vez no SQL Editor do Supabase antes de publicar /opiniao.
-- Pesquisa independente: nenhuma referencia a atletas, inscricoes ou usuarios.
begin;

create table public.event_feedback (
  id uuid primary key,
  event_key text not null check (event_key = 'beer-run-2026'),
  -- 'both' e mantido apenas para compatibilidade com respostas de versoes anteriores.
  participation_type text not null default 'adult' check (participation_type in ('adult', 'kids', 'spectator', 'both')),
  created_at timestamptz not null default now(),
  overall_rating smallint not null check (overall_rating between 0 and 10),
  registration_rating smallint check (registration_rating between 1 and 5),
  communication_rating smallint check (communication_rating between 1 and 5),
  route_rating smallint check (route_rating between 1 and 5),
  support_rating smallint check (support_rating between 1 and 5),
  beer_rating smallint check (beer_rating between 1 and 5),
  food_rating smallint check (food_rating between 1 and 5),
  atmosphere_rating smallint check (atmosphere_rating between 1 and 5),
  kids_experience_rating smallint check (kids_experience_rating between 1 and 5),
  kids_organization_rating smallint check (kids_organization_rating between 1 and 5),
  kids_route_rating smallint check (kids_route_rating between 1 and 5),
  kids_support_rating smallint check (kids_support_rating between 1 and 5),
  kids_suggestions text check (char_length(kids_suggestions) <= 1000),
  spectator_comfort_rating smallint check (spectator_comfort_rating between 1 and 5),
  spectator_visibility_rating smallint check (spectator_visibility_rating between 1 and 5),
  spectator_information_rating smallint check (spectator_information_rating between 1 and 5),
  best_part text check (char_length(best_part) <= 1000),
  improvement text check (char_length(improvement) <= 1000),
  balance text check (balance in ('balanced', 'more_running', 'more_social', 'other')),
  value_rating smallint check (value_rating between 1 and 5),
  return_intent text not null check (return_intent in ('definitely_yes', 'probably_yes', 'unsure', 'probably_no', 'definitely_no')),
  decision_factors text[] not null default '{}' check (
    cardinality(decision_factors) <= 3
    and decision_factors <@ array['price', 'date', 'location', 'organization', 'social', 'friends', 'other']::text[]
    and array_position(decision_factors, null) is null
    and (cardinality(decision_factors) = 0 or (array_ndims(decision_factors) = 1 and array_lower(decision_factors, 1) = 1))
    and (cardinality(decision_factors) < 2 or decision_factors[1] <> decision_factors[2])
    and (cardinality(decision_factors) < 3 or (
      decision_factors[1] <> decision_factors[3] and decision_factors[2] <> decision_factors[3]
    ))
  ),
  suggestions text check (char_length(suggestions) <= 1000),
  constraint feedback_participation_answers check (
    (participation_type = 'kids' and balance is null and beer_rating is null
      and route_rating is null and support_rating is null
      and not ('social' = any(decision_factors)))
    or (participation_type in ('adult', 'both') and balance is not null)
    or (participation_type = 'spectator' and balance is null and registration_rating is null
      and route_rating is null and support_rating is null)
  ),
  constraint feedback_kids_answers check (
    participation_type in ('kids', 'both') or (
      kids_experience_rating is null and kids_organization_rating is null
      and kids_route_rating is null and kids_support_rating is null and kids_suggestions is null
    )
  ),
  constraint feedback_spectator_answers check (
    participation_type = 'spectator' or (
      spectator_comfort_rating is null and spectator_visibility_rating is null
      and spectator_information_rating is null
    )
  )
);

-- Grants de tabela sao independentes de RLS; revoga inclusive defaults do projeto.
alter table public.event_feedback enable row level security;
revoke all on public.event_feedback from public, anon, authenticated;
grant insert (
  id, event_key, overall_rating, registration_rating, communication_rating,
  route_rating, support_rating, beer_rating, food_rating, atmosphere_rating,
  best_part, improvement, balance, value_rating, return_intent, decision_factors, suggestions,
  participation_type, kids_experience_rating, kids_organization_rating,
  kids_route_rating, kids_support_rating, kids_suggestions,
  spectator_comfort_rating, spectator_visibility_rating, spectator_information_rating
) on public.event_feedback to anon;

create policy feedback_insert_only on public.event_feedback
  for insert to anon with check (event_key = 'beer-run-2026');

-- Resultados acessiveis apenas pela administracao do banco / servidor autorizado.
grant select on public.event_feedback to service_role;
comment on table public.event_feedback is 'Opinioes da Beer Run 2026, sem vinculo com cadastro. API publica somente INSERT.';

commit;
