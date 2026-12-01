import { test } from 'node:test'
import assert from 'node:assert/strict'
import { emptyFeedback, feedbackPayload, createFeedbackSubmission, FEEDBACK_STORAGE_KEY } from '../src/services/feedback.js'
import { analyticsPage } from '../src/services/analytics-policy.js'

const id = '11111111-2222-4333-8444-555555555555'
const valid = () => ({ ...emptyFeedback(), participation_type: 'adult', overall_rating: 0, balance: 'balanced', value_rating: 'na', return_intent: 'probably_no' })
function fixture(responses = [{}]) {
  const calls = [], data = new Map()
  const storage = { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) }
  const client = { from: table => ({ insert: payload => ({ abortSignal: async () => {
    calls.push({ table, payload })
    const response = responses.shift() || {}
    if (response instanceof Error) throw response
    return response
  } }) }) }
  return { calls, data, storage, client, randomUUID: () => id }
}

test('aceita nota zero e não encaminha identificação nem dados extras', () => {
  const result = feedbackPayload({ ...valid(), name: 'Não enviar', athlete_id: 42, email: 'private@example.com', best_part: '  Boa energia!  ' }, id)
  assert.equal(result.overall_rating, 0)
  assert.equal(result.value_rating, null)
  assert.equal(result.registration_rating, null)
  assert.equal(result.best_part, 'Boa energia!')
  assert.equal(result.name, undefined)
  assert.equal(result.athlete_id, undefined)
  assert.equal(result.email, undefined)
})

test('rejeita respostas incompletas, notas inválidas, textos longos e fatores inválidos', () => {
  for (const patch of [
    { participation_type: '' }, { participation_type: 'unknown' }, { participation_type: 'both' },
    { overall_rating: null }, { overall_rating: 11 }, { overall_rating: 1.5 },
    { value_rating: '' }, { value_rating: 0 }, { route_rating: 6 },
    { balance: 'inventado' }, { return_intent: '' }, { best_part: 'a'.repeat(1001) },
    { decision_factors: ['price', 'price'] }, { decision_factors: ['price', 'date', 'friends', 'social'] },
    { decision_factors: ['unknown'] },
  ]) assert.throws(() => feedbackPayload({ ...valid(), ...patch }, id))
})

test('kids aceita envio sem cerveja nem equilíbrio e descarta notas adultas ocultas', () => {
  const result = feedbackPayload({ ...valid(), participation_type: 'kids', balance: '',
    beer_rating: 5, route_rating: 2, support_rating: 4,
    kids_experience_rating: 5, kids_organization_rating: 4, kids_route_rating: 'na',
    kids_suggestions: '  Mais orientações na largada  ',
  }, id)
  assert.equal(result.participation_type, 'kids')
  for (const key of ['balance', 'beer_rating', 'route_rating', 'support_rating', 'kids_route_rating', 'kids_support_rating']) assert.equal(result[key], null)
  assert.equal(result.kids_experience_rating, 5)
  assert.equal(result.kids_organization_rating, 4)
  assert.equal(result.kids_suggestions, 'Mais orientações na largada')
  assert.throws(() => feedbackPayload({ ...valid(), participation_type: 'kids', decision_factors: ['social'] }, id))
})

test('acompanhante avalia o público sem exigir respostas de atleta ou gastos', () => {
  const answers = { ...valid(), kids_experience_rating: 5, kids_support_rating: 3, beer_rating: 4,
    registration_rating: 3, route_rating: 2, support_rating: 1, kids_suggestions: 'Boa corrida',
    spectator_comfort_rating: 3, spectator_visibility_rating: 4, spectator_information_rating: 5 }
  const spectator = feedbackPayload({ ...answers, participation_type: 'spectator', balance: '', value_rating: '' }, id)
  assert.equal(spectator.participation_type, 'spectator')
  assert.equal(spectator.beer_rating, 4)
  assert.equal(spectator.spectator_comfort_rating, 3)
  assert.equal(spectator.spectator_visibility_rating, 4)
  assert.equal(spectator.spectator_information_rating, 5)
  for (const key of ['registration_rating', 'route_rating', 'support_rating', 'balance', 'value_rating', 'kids_experience_rating', 'kids_suggestions']) assert.equal(spectator[key], null)
  const adult = feedbackPayload(answers, id)
  assert.equal(adult.kids_experience_rating, null)
  assert.equal(adult.kids_support_rating, null)
  assert.equal(adult.kids_suggestions, null)
  assert.equal(adult.spectator_comfort_rating, null)
  assert.equal(adult.spectator_visibility_rating, null)
  assert.equal(adult.spectator_information_rating, null)
})

test('valida notas e tamanho do comentário kids', () => {
  for (const participation_type of ['kids']) {
    for (const patch of [
      { kids_experience_rating: 0 }, { kids_organization_rating: 6 },
      { kids_route_rating: 2.5 }, { kids_support_rating: '5' },
      { kids_suggestions: 'x'.repeat(1001) },
    ]) assert.throws(() => feedbackPayload({ ...valid(), participation_type, ...patch }, id))
    const result = feedbackPayload({ ...valid(), participation_type }, id)
    assert.equal(result.kids_experience_rating, null, 'As perguntas kids são opcionais')
  }
})

test('valida notas de acompanhante e aceita perguntas opcionais em branco', () => {
  for (const patch of [
    { spectator_comfort_rating: 0 }, { spectator_visibility_rating: 6 },
    { spectator_information_rating: 1.5 }, { spectator_comfort_rating: '5' },
  ]) assert.throws(() => feedbackPayload({ ...valid(), participation_type: 'spectator', ...patch }, id))
  const result = feedbackPayload({ ...valid(), participation_type: 'spectator', spectator_visibility_rating: 'na' }, id)
  assert.equal(result.spectator_comfort_rating, null)
  assert.equal(result.spectator_visibility_rating, null)
  assert.equal(result.spectator_information_rating, null)
})

test('usa somente insert, persiste confirmação e impede duplo clique e reenvio', async () => {
  const env = fixture()
  const service = createFeedbackSubmission(env)
  await Promise.all([service.submit(valid()), service.submit(valid())])
  assert.equal(env.calls.length, 1)
  assert.equal(env.calls[0].table, 'event_feedback')
  assert.equal(service.sent, true)
  assert.deepEqual(JSON.parse(env.data.get(FEEDBACK_STORAGE_KEY)), { id, sent: true })
  assert.equal(await createFeedbackSubmission(env).submit(valid()), false)
})

test('falha de rede conserva UUID; conflito na repetição confirma sem duplicar', async () => {
  const env = fixture([new Error('network'), { error: { code: '23505' } }])
  const service = createFeedbackSubmission(env)
  await assert.rejects(service.submit(valid()), /tente novamente/)
  assert.equal(service.sent, false)
  const reloaded = createFeedbackSubmission(env)
  await reloaded.submit(valid())
  assert.equal(env.calls[0].payload.id, env.calls[1].payload.id)
  assert.equal(reloaded.sent, true)
})

test('erro de permissão não vira sucesso nem expõe mensagem do banco', async () => {
  const env = fixture([{ error: { code: '42501', message: 'private database detail' } }])
  const service = createFeedbackSubmission(env)
  await assert.rejects(service.submit(valid()), error => !error.message.includes('private database detail'))
  assert.equal(service.sent, false)
})

test('funciona com armazenamento bloqueado e falha claramente sem configuração', async () => {
  const env = fixture()
  env.storage = { getItem() { throw new Error() }, setItem() { throw new Error() } }
  const service = createFeedbackSubmission(env)
  await service.submit(valid())
  assert.equal(service.sent, true)
  await assert.rejects(createFeedbackSubmission({ client: null }).submit(valid()), /indisponível/)
})

test('rota da pesquisa não carrega analytics, inclusive com barra e parâmetros', () => {
  for (const path of ['/opiniao', '/opiniao/', '/opiniao?origem=whatsapp', '/opiniao/#staff']) {
    assert.equal(analyticsPage('https://beer.example' + path), null)
  }
})
