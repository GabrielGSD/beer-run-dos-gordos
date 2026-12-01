export const FEEDBACK_EVENT = 'beer-run-2026'
export const FEEDBACK_STORAGE_KEY = 'beer-run-feedback-2026'
export const participationOptions = [
  ['adult', 'Corrida / caminhada', 'Corri ou caminhei no evento.'],
  ['kids', 'Corrida kids', 'Quero avaliar a corrida das crianças.'],
  ['spectator', 'Acompanhante', 'Fiquei assistindo e torcendo.'],
]
export const spectatorRatingAspects = [
  ['spectator_comfort_rating', 'Conforto e estrutura para quem ficou assistindo'],
  ['spectator_visibility_rating', 'Visibilidade e espaço para acompanhar a corrida'],
  ['spectator_information_rating', 'Informações e orientações para o público'],
]
export const kidsRatingAspects = [
  ['kids_experience_rating', 'Experiência das crianças'],
  ['kids_organization_rating', 'Organização e orientações da corrida kids'],
  ['kids_route_rating', 'Percurso e distância para as crianças'],
  ['kids_support_rating', 'Acolhimento e apoio da equipe'],
]
export const ratingAspects = [
  ['registration_rating', 'Inscrição'],
  ['communication_rating', 'Informações antes da prova'],
  ['route_rating', 'Percurso'],
  ['support_rating', 'Apoio aos atletas'],
  ['beer_rating', 'Bebidas'],
  ['food_rating', 'Churrasco e alimentação'],
  ['atmosphere_rating', 'Clima e confraternização'],
]
export function feedbackRatingAspects(participation) {
  const hidden = participation === 'kids' ? ['beer_rating', 'route_rating', 'support_rating']
    : participation === 'spectator' ? ['registration_rating', 'route_rating', 'support_rating'] : []
  return [
    ...ratingAspects.filter(([key]) => !hidden.includes(key)),
    ...(participation === 'spectator' ? spectatorRatingAspects : []),
  ]
}
export const balanceOptions = [
  ['balanced', 'Sim, o equilíbrio funcionou'],
  ['more_running', 'Queria mais foco na corrida'],
  ['more_social', 'Queria mais foco na confraternização'],
  ['other', 'Outro / não sei avaliar'],
]
export const returnOptions = [
  ['definitely_yes', 'Com certeza participaria'],
  ['probably_yes', 'Provavelmente participaria'],
  ['unsure', 'Ainda não sei'],
  ['probably_no', 'Provavelmente não participaria'],
  ['definitely_no', 'Não participaria'],
]
export const factorOptions = [
  ['price', 'Preço'], ['date', 'Data e horário'], ['location', 'Local e percurso'],
  ['organization', 'Organização e estrutura'], ['social', 'Cerveja e confraternização'],
  ['friends', 'Participação dos amigos'], ['other', 'Outro'],
]
export const ratingOptions = [
  [1, 'Péssimo'], [2, 'Ruim'], [3, 'Regular'], [4, 'Bom'], [5, 'Ótimo'],
]
export const valueRatingOptions = [
  [1, 'Caro! Queria só água e fruta.'],
  [2, 'Meu bolso pediu um descontinho.'],
  [3, 'Preço justo, jogo empatado.'],
  [4, 'Valeu cada centavo da resenha!'],
  [5, 'Tá barato demais! Fala baixo!'],
]

export function emptyFeedback() {
  return {
    participation_type: '',
    overall_rating: null,
    ...Object.fromEntries(ratingAspects.map(([key]) => [key, ''])),
    ...Object.fromEntries(kidsRatingAspects.map(([key]) => [key, ''])),
    ...Object.fromEntries(spectatorRatingAspects.map(([key]) => [key, ''])),
    kids_suggestions: '',
    best_part: '', improvement: '', balance: '', value_rating: '',
    return_intent: '', decision_factors: [], suggestions: '',
  }
}

export function feedbackPayload(form, id) {
  const fail = () => { throw new Error('Revise as respostas antes de enviar.') }
  const score = (value, optional = false) => {
    if (optional && (value === '' || value === null || value === 'na')) return null
    if (!Number.isInteger(value) || value < 1 || value > 5) fail()
    return value
  }
  const choice = (value, options) => {
    if (!options.some(([key]) => key === value)) fail()
    return value
  }
  const comment = value => {
    if (typeof value !== 'string' || value.length > 1000) fail()
    return value.trim() || null
  }
  const participation = choice(form.participation_type, participationOptions)
  const kidsOnly = participation === 'kids'
  const visibleRatings = new Set(feedbackRatingAspects(participation).map(([key]) => key))
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) fail()
  if (!Number.isInteger(form.overall_rating) || form.overall_rating < 0 || form.overall_rating > 10) fail()
  if (participation !== 'spectator' && form.value_rating === '') fail()
  const factors = form.decision_factors
  if (!Array.isArray(factors) || factors.length > 3 || new Set(factors).size !== factors.length) fail()
  factors.forEach(value => choice(value, kidsOnly ? factorOptions.filter(([key]) => key !== 'social') : factorOptions))
  // Lista explícita: nunca encaminha dados de cadastro, sessão ou campos extras.
  return {
    id, event_key: FEEDBACK_EVENT, participation_type: participation, overall_rating: form.overall_rating,
    ...Object.fromEntries([...ratingAspects, ...spectatorRatingAspects].map(([key]) => [key,
      visibleRatings.has(key) ? score(form[key], true) : null])),
    ...Object.fromEntries(kidsRatingAspects.map(([key]) => [key, kidsOnly ? score(form[key], true) : null])),
    kids_suggestions: kidsOnly ? comment(form.kids_suggestions) : null,
    best_part: comment(form.best_part), improvement: comment(form.improvement),
    balance: participation === 'adult' ? choice(form.balance, balanceOptions) : null, value_rating: score(form.value_rating, true),
    return_intent: choice(form.return_intent, returnOptions),
    decision_factors: [...factors], suggestions: comment(form.suggestions),
  }
}

export function createFeedbackSubmission({ client, storage, randomUUID = () => crypto.randomUUID() }) {
  let attempt
  try {
    const stored = JSON.parse(storage?.getItem(FEEDBACK_STORAGE_KEY) || 'null')
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(stored?.id)) {
      attempt = { id: stored.id, sent: stored.sent === true }
    }
  } catch { /* Armazenamento bloqueado: mantém somente na memória desta página. */ }
  let busy = false
  const persist = () => {
    try { storage?.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(attempt)) } catch { /* Sem dados pessoais. */ }
  }
  return {
    get sent() { return attempt?.sent === true },
    async submit(form) {
      if (busy || attempt?.sent) return false
      if (!client) throw new Error('A pesquisa está temporariamente indisponível. Tente novamente mais tarde.')
      busy = true
      try {
        attempt ||= { id: randomUUID(), sent: false }
        const payload = feedbackPayload(form, attempt.id)
        persist()
        // Sem .select(): o navegador pode inserir, mas não ler respostas.
        const { error } = await client.from('event_feedback').insert(payload).abortSignal(AbortSignal.timeout(15000))
        // A única unicidade é o UUID da tentativa: repetir após uma falha de rede não duplica.
        if (error && error.code !== '23505') throw new Error('Não foi possível enviar. Suas respostas continuam aqui; tente novamente.')
        attempt.sent = true
        persist()
        return true
      } catch (error) {
        if (error?.message === 'Revise as respostas antes de enviar.') throw error
        throw new Error('Não foi possível enviar. Suas respostas continuam aqui; tente novamente.')
      } finally { busy = false }
    },
  }
}
