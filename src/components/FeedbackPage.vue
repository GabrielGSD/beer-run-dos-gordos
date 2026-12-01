<template>
  <main ref="pageElement" class="feedback-page" :style="{ height: viewportHeight ? `${viewportHeight}px` : undefined, '--feedback-navigation-clearance': `${navigationClearance}px` }">
    <header class="feedback-header">
      <a href="/" aria-label="Voltar ao site da Beer Run"><img src="/logo.png" alt="Beer Run dos Gordos" /></a>
      <span class="feedback-header-label">SUA OPINIÃO · 2026</span>
      <a href="/" class="feedback-back">Voltar ao site</a>
    </header>

    <section v-if="sent" class="feedback-success feedback-screen" aria-labelledby="feedback-thanks">
      <div class="feedback-success-content">
        <p class="feedback-sent-note"><CheckCircle2 aria-hidden="true" /> Opinião enviada. Valeu por participar!</p>
        <div class="feedback-photo-callout">
          <h1 id="feedback-thanks" tabindex="-1">Reviva sua<br />Beer Run.</h1>
          <p>Encontre suas fotos favoritas e leve essa resenha com você.</p>
          <a href="https://leonardosouzafotografia.fotop.com/eventos/beer-run-dos-gordos/e/360960" class="btn-vintage feedback-photo-link" target="_blank" rel="noopener noreferrer">
            <Camera aria-hidden="true" /> Ver e comprar fotos
          </a>
        </div>
        <div class="feedback-instagram-callout">
          <p>A resenha continua no Instagram.</p>
          <a href="https://www.instagram.com/beerrundosgordos" class="feedback-instagram-link" target="_blank" rel="noopener noreferrer">
            <Instagram class="feedback-instagram-icon" aria-hidden="true" />
            <span><strong>Seguir no Instagram</strong><span>@beerrundosgordos</span></span>
            <ArrowUpRight aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>

    <section v-else-if="!started" class="feedback-welcome feedback-screen" aria-labelledby="feedback-title">
      <div class="feedback-intro">
        <div class="feedback-emblem">
          <img src="/logo_01.png" alt="Beer Run dos Gordos" width="1900" height="828" fetchpriority="high" />
        </div>
        <div class="feedback-intro-copy">
          <h1 id="feedback-title" tabindex="-1">A resenha<br /> continua!</h1>
          <p>Na corrida, na kids ou na torcida: conte o que foi bom e o que pode melhorar.</p>
          <div class="feedback-badges">
            <span><Clock3 aria-hidden="true" /> 1 a 3 minutos</span>
            <span><UserRoundCheck aria-hidden="true" /> Sem nome ou cadastro</span>
          </div>
          <div class="feedback-welcome-action">
            <p v-if="!configured" class="feedback-error" role="status">A pesquisa está temporariamente indisponível. Tente novamente mais tarde.</p>
            <button type="button" class="btn-vintage" data-action="start" :disabled="!configured" @click="start">Começar</button>
          </div>
        </div>
      </div>
    </section>

    <form v-else ref="formElement" class="feedback-form" @submit.prevent="advance">
      <div class="feedback-progress">
        <div class="feedback-progress-label"><span>{{ form.participation_type ? `Etapa ${stepIndex + 1} de ${steps.length}` : 'Vamos começar' }}</span><strong>{{ currentStep.section }}</strong></div>
        <progress :value="stepIndex + 1" :max="form.participation_type ? steps.length : 14" :aria-label="form.participation_type ? `Progresso da pesquisa: etapa ${stepIndex + 1} de ${steps.length}` : 'Início da pesquisa'" />
      </div>
      <div ref="stepPanel" class="feedback-step-panel">
        <section :key="currentStep.id" class="feedback-card" :class="{ 'feedback-kids': currentStep.section === 'Corrida kids' }" :data-step="currentStep.id" aria-labelledby="feedback-step-title">
          <header class="feedback-step-header">
            <h1 id="feedback-step-title" ref="stepTitle" tabindex="-1">{{ currentStep.title }}</h1>
            <p v-if="currentStep.help" id="feedback-step-help" class="feedback-muted">{{ currentStep.help }}</p>
          </header>
          <fieldset class="feedback-fields" :disabled="sending" aria-labelledby="feedback-step-title" :aria-describedby="currentStep.help ? 'feedback-step-help' : undefined">
            <template v-if="currentStep.kind === 'participation'">
              <label v-for="[value, label, description] in participationOptions" :key="value" class="feedback-choice feedback-participation">
                <input v-model="form.participation_type" type="radio" name="participation_type" :value="value" required />
                <span><strong>{{ label }}</strong><span>{{ description }}</span></span>
              </label>
            </template>
            <template v-else-if="currentStep.kind === 'overall'">
              <div class="feedback-score">
                <label v-for="score in 11" :key="score" :class="{ selected: form.overall_rating === score - 1 }">
                  <input v-model="form.overall_rating" type="radio" name="overall_rating" :value="score - 1" required />
                  <span>{{ score - 1 }}</span>
                </label>
              </div>
              <div class="feedback-scale-labels"><span>0 · Péssima</span><span>10 · Excelente</span></div>
            </template>
            <template v-else-if="currentStep.kind === 'ratings'">
              <div v-for="[key, label] in currentStep.aspects" :key="key" class="feedback-rating-row">
                <label :for="key">{{ label }}</label>
                <select :id="key" v-model="form[key]">
                  <option value="">Selecione</option>
                  <option v-for="[value, text] in ratingOptions" :key="value" :value="value">{{ text }}</option>
                  <option value="na">Não utilizei / não sei avaliar</option>
                </select>
              </div>
            </template>
            <template v-else-if="currentStep.kind === 'comment'">
              <textarea :id="currentStep.field" v-model="form[currentStep.field]" rows="4" maxlength="1000" :aria-describedby="`${currentStep.field}-count feedback-step-help`" aria-labelledby="feedback-step-title" />
              <span :id="`${currentStep.field}-count`" class="feedback-count">{{ form[currentStep.field].length }} / 1000 caracteres</span>
            </template>
            <template v-else-if="currentStep.kind === 'choice'">
              <label v-for="[value, text] in currentStep.options" :key="value" class="feedback-choice">
                <input v-model="form[currentStep.field]" type="radio" :name="currentStep.field" :value="value" required />{{ text }}
              </label>
            </template>
            <select v-else-if="currentStep.kind === 'value'" id="value-rating" v-model="form.value_rating" :required="!spectatorOnly" aria-labelledby="feedback-step-title">
              <option value="">Selecione</option>
              <option v-for="[value, text] in valueRatingOptions" :key="value" :value="value">{{ text }}</option>
              <option value="na">Não paguei / não sei avaliar</option>
            </select>
            <template v-else-if="currentStep.kind === 'factors'">
              <div class="feedback-factors">
                <label v-for="[value, text] in visibleFactorOptions" :key="value" class="feedback-choice">
                  <input v-model="form.decision_factors" type="checkbox" name="decision_factors" :value="value" :disabled="form.decision_factors.length >= 3 && !form.decision_factors.includes(value)" />{{ text }}
                </label>
              </div>
              <p class="feedback-count" aria-live="polite">{{ form.decision_factors.length }} de 3 opções selecionadas</p>
            </template>
            <template v-else-if="currentStep.kind === 'review'">
              <dl v-if="!error" class="feedback-summary">
                <div><dt>Sua avaliação</dt><dd>{{ profileLabel }}</dd></div>
                <div><dt>Experiência geral</dt><dd>{{ form.overall_rating }} / 10</dd></div>
              </dl>
              <p class="feedback-privacy"><ShieldCheck aria-hidden="true" /><span>Respostas sem vínculo com a inscrição. Não inclua dados pessoais nos comentários.</span></p>
              <button type="button" class="feedback-review-link" :disabled="sending" @click="go(0)">Revisar minhas respostas</button>
            </template>
          </fieldset>
        </section>
      </div>
      <footer class="feedback-navigation">
        <p v-if="error" ref="errorElement" class="feedback-error" role="alert" tabindex="-1">{{ error }}</p>
        <div class="feedback-navigation-buttons">
          <button type="button" class="btn-vintage feedback-previous" data-action="back" :disabled="sending" @click="back">Voltar</button>
          <button class="btn-vintage feedback-next" type="submit" :data-action="isLastStep ? 'send' : 'next'" :disabled="sending || !configured" :aria-busy="sending">{{ sending ? 'Enviando…' : isLastStep ? 'Enviar opinião' : 'Próximo' }}</button>
        </div>
      </footer>
    </form>
  </main>
</template>

<script setup>
import { computed, reactive, ref, nextTick, onMounted, onUnmounted, watch } from 'vue'
import { ArrowUpRight, Camera, CheckCircle2, Clock3, Instagram, ShieldCheck, UserRoundCheck } from 'lucide-vue-next'
import { feedbackSupabase } from '../lib/feedback-supabase.js'
import { emptyFeedback, feedbackPayload, createFeedbackSubmission, participationOptions, kidsRatingAspects, ratingAspects, spectatorRatingAspects, feedbackRatingAspects, ratingOptions, valueRatingOptions, balanceOptions, returnOptions, factorOptions } from '../services/feedback.js'

let storage
try { storage = window.localStorage } catch { /* Funciona sem armazenamento local. */ }
const submission = createFeedbackSubmission({ client: feedbackSupabase, storage })
const form = reactive(emptyFeedback())
const sent = ref(submission.sent), sending = ref(false), started = ref(false)
const stepIndex = ref(0), error = ref(''), viewportHeight = ref(0)
const pageElement = ref(null), navigationClearance = ref(72)
const formElement = ref(null), stepPanel = ref(null), stepTitle = ref(null), errorElement = ref(null)
const configured = Boolean(feedbackSupabase)
const kidsOnly = computed(() => form.participation_type === 'kids')
const spectatorOnly = computed(() => form.participation_type === 'spectator')
const profileLabel = computed(() => participationOptions.find(([value]) => value === form.participation_type)?.[1])
const compactFactorLabels = { date: 'Data / horário', location: 'Local / percurso', organization: 'Estrutura', social: 'Resenha', friends: 'Amigos' }
const spectatorFactorLabels = { price: 'Gastos', location: 'Local / acesso', social: 'Convívio', friends: 'Amigos' }
const visibleFactorOptions = computed(() => factorOptions.filter(([key]) => !kidsOnly.value || key !== 'social')
  .map(([key, label]) => [key, (spectatorOnly.value && spectatorFactorLabels[key]) || compactFactorLabels[key] || label]))
const returnLabels = ['Com certeza', 'Provavelmente sim', 'Ainda não sei', 'Provavelmente não', 'Com certeza não']
const visibleReturnOptions = returnOptions.map(([value], index) => [value, returnLabels[index]])

const steps = computed(() => {
  const result = [{ id: 'participation', kind: 'participation', section: 'Sua participação', title: 'Como você participou?', help: 'Na kids, quem responde é o responsável.' }]
  if (!form.participation_type) return result
  result.push({ id: 'overall', kind: 'overall', field: 'overall_rating', section: 'Sua experiência', title: kidsOnly.value
    ? 'De 0 a 10, como foi a experiência da sua família na corrida kids?'
    : spectatorOnly.value ? 'De 0 a 10, como foi acompanhar o evento?' : 'De 0 a 10, como foi sua experiência geral?', help: 'Obrigatório. Escolha a nota que melhor representa sua experiência.' })
  const addRatings = (aspects, prefix, section, title) => {
    for (let i = 0; i < aspects.length; i += 2) result.push({ id: `${prefix}-${i / 2 + 1}`, kind: 'ratings', section, title,
      help: 'Opcional. Avalie apenas o que você vivenciou.', aspects: aspects.slice(i, i + 2) })
  }
  addRatings(feedbackRatingAspects(form.participation_type), 'ratings', 'Cada parte do evento', 'Como foi essa parte do evento?')
  if (kidsOnly.value) {
    addRatings(kidsRatingAspects, 'kids-ratings', 'Corrida kids', 'E a experiência dos pequenos?')
    result.push({ id: 'kids-comment', kind: 'comment', field: 'kids_suggestions', section: 'Corrida kids', title: 'O que as crianças curtiram? O que podemos melhorar?', help: 'Opcional. Considere as crianças em conjunto, sem incluir nomes ou dados pessoais.' })
  }
  for (const [field, title] of (spectatorOnly.value
    ? [['best_part', 'O que você mais gostou ao acompanhar o evento?'], ['improvement', 'O que faltou para quem ficou assistindo?']]
    : [['best_part', 'O que você mais gostou?'], ['improvement', 'O que mais precisa melhorar?']])) {
    result.push({ id: field, kind: 'comment', field, section: 'Pode mandar a real', title, help: 'Opcional. Não inclua nomes, telefone ou outros dados pessoais.' })
  }
  if (form.participation_type === 'adult') result.push({ id: 'balance', kind: 'choice', field: 'balance', section: 'Sua experiência', title: 'Corrida, cerveja e confraternização: o equilíbrio funcionou?', help: 'Obrigatório. Escolha uma opção.', options: balanceOptions })
  result.push({ id: 'value', kind: 'value', field: 'value_rating', section: 'Valeu a experiência?', title: spectatorOnly.value
    ? 'Se você teve gastos, como foi o custo-benefício?' : 'Considerando o valor pago, como foi o custo-benefício?', help: spectatorOnly.value ? 'Opcional. Responda apenas se fizer sentido para você.' : 'Obrigatório. Se não pagou, escolha “Não paguei / não sei avaliar”.' })
  result.push({ id: 'return', kind: 'choice', field: 'return_intent', section: 'Uma próxima edição', title: kidsOnly.value
    ? 'Levaria as crianças à próxima edição?' : spectatorOnly.value ? 'Você voltaria como acompanhante?' : 'Participaria de uma próxima edição?', help: 'Obrigatório. Escolha uma opção.', options: visibleReturnOptions })
  result.push({ id: 'factors', kind: 'factors', section: 'Uma próxima edição', title: 'O que faria você voltar?', help: 'Opcional. Escolha até 3 opções.' })
  result.push({ id: 'suggestions', kind: 'comment', field: 'suggestions', section: 'Seu último recado', title: 'O que não pode faltar ou deveria mudar numa próxima edição?', help: 'Opcional. Não inclua nomes ou outros dados pessoais.' })
  result.push({ id: 'review', kind: 'review', section: 'Tudo pronto!', title: 'Vamos enviar sua opinião?', help: 'Você pode voltar e revisar antes de enviar.' })
  return result
})
const currentStep = computed(() => steps.value[stepIndex.value])
const isLastStep = computed(() => currentStep.value.id === 'review')

watch(() => form.participation_type, (value, previous) => {
  if (previous && value !== previous) {
    form.overall_rating = null
    form.return_intent = ''
    form.value_rating = ''
  }
  const visibleKeys = new Set(feedbackRatingAspects(value).map(([key]) => key))
  for (const [key] of [...ratingAspects, ...spectatorRatingAspects]) if (!visibleKeys.has(key)) form[key] = ''
  if (value !== 'adult') form.balance = ''
  if (value === 'kids') form.decision_factors = form.decision_factors.filter(factor => factor !== 'social')
  if (value !== 'kids') {
    for (const [key] of kidsRatingAspects) form[key] = ''
    form.kids_suggestions = ''
  }
})

async function go(index) {
  if (sending.value) return
  stepIndex.value = index
  error.value = ''
  await nextTick()
  if (stepPanel.value) stepPanel.value.scrollTop = 0
  stepTitle.value?.focus({ preventScroll: true })
}
async function start() { started.value = true; await go(0) }
async function back() {
  if (sending.value) return
  if (stepIndex.value > 0) return go(stepIndex.value - 1)
  started.value = false
  await nextTick()
  document.getElementById('feedback-title')?.focus({ preventScroll: true })
}
async function advance() {
  if (sending.value || !formElement.value?.reportValidity()) return
  if (!isLastStep.value) return go(stepIndex.value + 1)
  // Verifica também as etapas desmontadas antes de iniciar qualquer envio.
  try { feedbackPayload(form, '00000000-0000-4000-8000-000000000000') }
  catch {
    const missing = steps.value.findIndex(step => (step.kind === 'overall' && form.overall_rating === null)
      || (step.kind === 'choice' && !form[step.field]) || (step.kind === 'value' && !spectatorOnly.value && form.value_rating === ''))
    await go(missing >= 0 ? missing : 0)
    error.value = 'Revise esta resposta antes de continuar.'
    return
  }
  error.value = ''
  sending.value = true
  try {
    await submission.submit(form)
    sent.value = submission.sent
    if (sent.value) { await nextTick(); document.getElementById('feedback-thanks')?.focus({ preventScroll: true }) }
  } catch (cause) {
    error.value = cause.message
    await nextTick()
    errorElement.value?.focus({ preventScroll: true })
  } finally { sending.value = false }
}
let badgeMutationObserver, badgeResizeObserver, badgeFrameObserver, observedFrameDocument
let observedBadge, observedFrame, badgeMeasureFrame = 0
function measureBadgeClearance() {
  badgeMeasureFrame = 0
  const frame = document.getElementById('nl-badge-frame')
  let frameDocument, badge = document.getElementById('nl-badge')
  try {
    frameDocument = frame?.contentDocument
    if (frameDocument) badge = frameDocument.getElementById('nl-badge')
  } catch { /* Um iframe de outra origem usa as medidas externas como fallback. */ }
  if (frameDocument !== observedFrameDocument) {
    badgeFrameObserver.disconnect()
    if (frameDocument) badgeFrameObserver.observe(frameDocument, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] })
    observedFrameDocument = frameDocument
  }
  if (badge !== observedBadge || frame !== observedFrame) {
    badgeResizeObserver.disconnect()
    if (frame) badgeResizeObserver.observe(frame)
    if (badge) badgeResizeObserver.observe(badge)
    observedBadge = badge
    observedFrame = frame
  }
  const target = badge || frame
  const rect = target?.getBoundingClientRect()
  const frameRect = frame?.getBoundingClientRect()
  const pageRect = pageElement.value?.getBoundingClientRect()
  const isVisible = rect?.width > 0 && rect?.height > 0
    && target.ownerDocument.defaultView.getComputedStyle(target).visibility !== 'hidden'
    && (!frame || (frameRect.width > 0 && frameRect.height > 0 && getComputedStyle(frame).visibility !== 'hidden'))
  const badgeTop = (rect?.top || 0) + (badge && frame ? frameRect.top + frame.clientTop : 0)
  navigationClearance.value = isVisible && pageRect && badgeTop < pageRect.bottom
    ? Math.max(72, Math.ceil(pageRect.bottom - badgeTop + 16)) : 72
}
function scheduleBadgeMeasurement() {
  if (!badgeMeasureFrame) badgeMeasureFrame = requestAnimationFrame(measureBadgeClearance)
}
function handleBadgeLoad(event) {
  if (event.target.id === 'nl-badge-frame') scheduleBadgeMeasurement()
}
function resizeViewport() {
  viewportHeight.value = window.visualViewport?.height || window.innerHeight
  scheduleBadgeMeasurement()
}
onMounted(() => {
  document.title = 'Sua opinião | Beer Run dos Gordos'
  badgeMutationObserver = new MutationObserver(scheduleBadgeMeasurement)
  badgeMutationObserver.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'hidden'] })
  badgeFrameObserver = new MutationObserver(scheduleBadgeMeasurement)
  badgeResizeObserver = new ResizeObserver(scheduleBadgeMeasurement)
  document.addEventListener('load', handleBadgeLoad, true)
  resizeViewport()
  window.visualViewport?.addEventListener('resize', resizeViewport)
  window.visualViewport?.addEventListener('scroll', scheduleBadgeMeasurement)
  window.addEventListener('resize', resizeViewport)
})
onUnmounted(() => {
  cancelAnimationFrame(badgeMeasureFrame)
  badgeMutationObserver?.disconnect()
  badgeFrameObserver?.disconnect()
  badgeResizeObserver?.disconnect()
  document.removeEventListener('load', handleBadgeLoad, true)
  window.visualViewport?.removeEventListener('resize', resizeViewport)
  window.visualViewport?.removeEventListener('scroll', scheduleBadgeMeasurement)
  window.removeEventListener('resize', resizeViewport)
})
</script>

<style scoped>
.feedback-page { position: fixed; inset: 0; height: 100dvh; display: flex; flex-direction: column; background: linear-gradient(#f7f1e473, #f7f1e4), url(/bg02.jpg) top center / cover; font-size: 1.125rem; overflow: hidden; }
.feedback-header { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 10px max(20px, calc((100vw - 1060px) / 2)); background: #191714; border-bottom: 2px solid var(--accent-gold); }
.feedback-header img { display: block; height: 40px; width: auto; }
.feedback-header-label { color: var(--text-light); font-size: .875rem; letter-spacing: .08em; }
.feedback-back { color: var(--accent-gold); font-weight: 700; font-size: 1rem; text-underline-offset: 4px; padding: 8px 0; }
.feedback-screen { min-height: 0; flex: 1; overflow: auto; padding: 24px; }
.feedback-welcome { display: flex; flex-direction: column; justify-content: center; gap: 24px; }
.feedback-intro { display: grid; grid-template-columns: 1fr; gap: 32px; width: 100%; max-width: 460px; margin: auto; text-align: center; }
.feedback-emblem { display: flex; justify-content: center; }
.feedback-emblem img { display: block; width: 190px; max-width: 100%; height: auto; }
.feedback-eyebrow { font-weight: 700; font-size: .875rem; letter-spacing: .05em; color: var(--accent-green); }
.feedback-intro h1 { font-size: clamp(2rem, 8vw, 3rem); font-weight: 900; line-height: 1.12; margin: 0 0 18px; color: var(--accent-green); }
.feedback-intro-copy > p { max-width: 390px; margin-inline: auto; }
.feedback-badges { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px 20px; margin-top: 24px; }
.feedback-badges span { display: flex; align-items: center; gap: 8px; font-size: 1rem; }
.feedback-badges svg { width: 20px; height: 20px; color: var(--accent-green); }
.feedback-welcome-action { margin-top: 24px; text-align: center; }
.feedback-welcome-action .btn-vintage { width: min(100%, 280px); }
.feedback-welcome-action p { margin-top: 12px; }
.feedback-muted { color: var(--text-muted); font-size: 1rem; }
.feedback-form { display: flex; flex-direction: column; min-height: 0; flex: 1; width: 100%; max-width: 820px; margin: 0 auto; padding: 0 24px; }
.feedback-progress { flex: none; padding: 18px 0 12px; }
.feedback-progress-label { display: flex; justify-content: space-between; gap: 12px; font-size: .875rem; color: var(--accent-green); margin-bottom: 8px; }
.feedback-progress progress { display: block; appearance: none; width: 100%; height: 6px; border: 0; border-radius: 4px; overflow: hidden; background: #d9cbb1; }
.feedback-progress progress::-webkit-progress-bar { background: #d9cbb1; }
.feedback-progress progress::-webkit-progress-value { background: var(--accent-green); }
.feedback-progress progress::-moz-progress-bar { background: var(--accent-green); }
.feedback-step-panel { flex: 1; min-height: 0; overflow: auto; padding: 8px 5px 8px 0; display: flex; flex-direction: column; }
.feedback-card { flex: none; width: 100%; margin-block: auto; border: 2px solid var(--accent-border); border-radius: 12px; box-shadow: 4px 4px 0 var(--accent-border); background: #f7f0e2; padding: 28px; }
.feedback-step-header { margin-bottom: 20px; }
.feedback-step-header h1 { font-size: clamp(1.25rem, 2.5vw, 1.7rem); line-height: 1.3; margin-bottom: 10px; }
.feedback-kids .feedback-step-header h1 { color: #87500e; }
.feedback-fields { border: 0; padding: 0; margin: 0; min-width: 0; }
.feedback-choice { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 10px 14px; margin-top: 8px; border: 1px solid #b9ad96; border-radius: 8px; background: #fffaf0; cursor: pointer; font-size: 1rem; }
.feedback-choice:first-child { margin-top: 0; }
.feedback-choice input { flex-shrink: 0; width: 20px; height: 20px; accent-color: var(--accent-green); }
.feedback-choice:has(input:checked) { border-color: var(--accent-green); background: #e8eddf; box-shadow: inset 3px 0 0 var(--accent-green); }
.feedback-choice:has(input:disabled) { opacity: .6; cursor: default; }
.feedback-participation > span { display: grid; gap: 3px; }
.feedback-participation > span > span { color: var(--text-muted); font-size: .9375rem; }
.feedback-score { display: grid; grid-template-columns: repeat(11, minmax(0, 1fr)); gap: 6px; }
.feedback-score label { position: relative; display: grid; place-items: center; min-height: 48px; border: 1px solid var(--accent-border); border-radius: 7px; cursor: pointer; background: #fffaf0; }
.feedback-score input { position: absolute; width: 1px; height: 1px; opacity: 0; }
.feedback-score label.selected { background: var(--accent-gold); color: var(--text-dark); box-shadow: inset 0 0 0 2px #f7f0e2; font-weight: 700; }
.feedback-scale-labels { display: flex; justify-content: space-between; margin-top: 8px; font-size: .875rem; }
.feedback-rating-row + .feedback-rating-row { margin-top: 20px; }
.feedback-rating-row label { display: block; font-weight: 700; margin-bottom: 8px; }
.feedback-page select, .feedback-page textarea { display: block; width: 100%; min-width: 0; border: 1px solid #72654e; border-radius: 8px; padding: 12px; color: var(--text-dark); background-color: #fffaf0; font: inherit; font-size: 1rem; }
.feedback-page select { appearance: none; min-height: 48px; padding-right: 36px; background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='m1 1 5 5 5-5' fill='none' stroke='%23384b28' stroke-width='2'/%3E%3C/svg%3E"); background-position: right 12px center; background-repeat: no-repeat; }
.feedback-page textarea { resize: none; height: clamp(100px, 22dvh, 180px); }
.feedback-count { display: block; text-align: right; color: var(--text-muted); font-size: .875rem; margin-top: 8px; }
.feedback-factors { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.feedback-factors .feedback-choice { margin: 0; min-width: 0; overflow-wrap: anywhere; }
.feedback-summary { display: grid; gap: 12px; margin-bottom: 20px; }
.feedback-summary div { display: flex; justify-content: space-between; gap: 16px; border-bottom: 1px dashed #b9ad96; padding-bottom: 10px; }
.feedback-summary dt { color: var(--text-muted); font-size: 1rem; }
.feedback-summary dd { font-size: 1rem; font-weight: 700; text-align: right; }
.feedback-privacy { display: flex; gap: 10px; font-size: .9375rem; color: var(--text-muted); }
.feedback-privacy svg { flex-shrink: 0; width: 22px; height: 22px; color: var(--accent-green); }
.feedback-review-link { border: 0; background: none; color: var(--accent-green); text-decoration: underline; text-underline-offset: 4px; padding: 12px 0 0; font: inherit; font-size: 1rem; cursor: pointer; }
.feedback-navigation { flex: none; padding: 16px 0 calc(var(--feedback-navigation-clearance, 72px) + env(safe-area-inset-bottom)); }
.feedback-navigation-buttons { display: flex; gap: 16px; justify-content: space-between; }
.feedback-page .btn-vintage { font-size: 1rem; min-height: 48px; padding: 12px 24px; }
.feedback-previous { background: #f7f0e2; }
.feedback-next { min-width: 180px; }
.feedback-error { font-size: 1rem; color: #76251b; background: #fff4eb; border: 1px solid #96372a; border-radius: 8px; padding: 10px; margin-bottom: 12px; }
.feedback-page button:disabled { opacity: .6; cursor: default; }
.feedback-page :is(select, textarea, button, a, input):focus-visible, .feedback-choice:focus-within, .feedback-score label:focus-within { outline: 3px solid var(--accent-gold-hover); outline-offset: 3px; }
.feedback-step-header h1:focus, #feedback-title:focus, #feedback-thanks:focus { outline: none; }
.feedback-success { display: flex; }
.feedback-success-content { display: grid; gap: 28px; width: 100%; max-width: 420px; margin: auto; text-align: center; }
.feedback-sent-note { display: flex; justify-content: center; align-items: center; gap: 8px; color: var(--accent-green); font-size: .9375rem; }
.feedback-success svg { width: 20px; height: 20px; flex-shrink: 0; }
.feedback-success h1 { font-size: clamp(2rem, 9vw, 3.25rem); font-weight: 900; line-height: 1.05; margin: 0 0 18px; color: var(--text-dark); text-shadow: 2px 2px 0 #ffffff80; }
.feedback-photo-callout > p { max-width: 340px; margin-inline: auto; font-size: 1.125rem; line-height: 1.4; color: var(--text-dark); }
.feedback-page .feedback-photo-link { width: 100%; margin-top: 24px; padding-inline: 12px; text-align: center; }
.feedback-instagram-callout { padding-top: 22px; border-top: 3px double #8b806b; font-size: 1rem; color: var(--text-muted); }
.feedback-instagram-link { display: flex; align-items: center; gap: 14px; min-height: 64px; margin-top: 14px; padding: 12px 16px; border: 1px solid var(--accent-border); border-radius: 6px; color: var(--text-dark); text-align: left; text-decoration: none; }
.feedback-instagram-link > span { display: grid; gap: 2px; flex: 1; }
.feedback-instagram-link strong { font-size: 1rem; }
.feedback-instagram-link > span > span { font-size: .875rem; color: var(--text-muted); }
.feedback-success .feedback-instagram-icon { width: 28px; height: 28px; }
.feedback-instagram-link:hover { background: #fffaf080; }
@media (hover: hover) {
  .feedback-choice:has(input:not(:disabled)):hover, .feedback-score label:hover { border-color: var(--accent-green); }
}
@media (max-width: 600px) {
  .feedback-header { padding: 6px 16px; }
  .feedback-header img { height: 34px; }
  .feedback-header-label { display: none; }
  .feedback-screen { padding: 16px; }
  .feedback-success-content { gap: 20px; }
  .feedback-photo-callout > p { font-size: 1rem; }
  .feedback-welcome { gap: 20px; }
  .feedback-intro { max-width: 360px; gap: 28px; }
  .feedback-emblem img { width: 170px; }
  .feedback-intro h1 { margin: 0 0 16px; }
  .feedback-intro-copy > p:not(.feedback-eyebrow) { font-size: 1rem; }
  .feedback-eyebrow { letter-spacing: 0; }
  .feedback-badges { gap: 12px; margin-top: 24px; }
  .feedback-badges span { font-size: .875rem; gap: 5px; }
  .feedback-badges svg { width: 18px; height: 18px; }
  .feedback-welcome-action { margin-top: 20px; text-align: center; }
  .feedback-form { padding: 0 16px; }
  .feedback-progress { padding: 12px 0 6px; }
  .feedback-card { padding: 18px; }
  .feedback-step-header { margin-bottom: 16px; }
  .feedback-step-header h1 { font-size: 1.2rem; }
  .feedback-score { grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 8px; }
  .feedback-factors .feedback-choice { padding: 8px; gap: 8px; }
  .feedback-factors input { width: 18px; height: 18px; }
  .feedback-navigation { padding-top: 12px; }
  .feedback-navigation-buttons { gap: 12px; }
  .feedback-page .btn-vintage { padding: 10px 16px; }
  .feedback-next { min-width: 0; flex: 1; }
  .feedback-summary div { gap: 8px; }
}
@media (max-height: 650px) {
  .feedback-success-content { gap: 16px; }
  .feedback-success h1 { margin: 0 0 14px; }
  .feedback-page .feedback-photo-link { margin-top: 18px; }
  .feedback-instagram-callout { padding-top: 16px; }
  .feedback-instagram-link { margin-top: 8px; }
  .feedback-header { padding-block: 4px; }
  .feedback-header img { height: 32px; }
  .feedback-welcome { gap: 12px; padding-block: 12px; }
  .feedback-intro { gap: 20px; }
  .feedback-welcome-action p { margin-top: 8px; }
  .feedback-progress { padding-top: 8px; }
  .feedback-card { padding: 14px; }
  .feedback-step-header { margin-bottom: 12px; }
  .feedback-step-header h1 { margin-bottom: 8px; }
  .feedback-choice { min-height: 44px; margin-top: 6px; padding: 8px 10px; }
  .feedback-navigation { padding-top: 8px; }
}
@media (max-height: 650px) and (min-width: 601px) {
  .feedback-intro h1 { font-size: 2.5rem; }
  .feedback-fields:has(> .feedback-choice:not(.feedback-participation)) { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .feedback-fields > .feedback-choice { margin-top: 0; }
  .feedback-fields:has(> .feedback-participation) { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .feedback-fields:has(> .feedback-rating-row) { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .feedback-rating-row + .feedback-rating-row { margin-top: 0; }
  .feedback-factors { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .feedback-step-header h1 { font-size: 1.2rem; }
  .feedback-progress { padding-bottom: 4px; }
}
@media (max-height: 650px) and (max-width: 600px) {
  .feedback-rating-row + .feedback-rating-row { margin-top: 8px; }
  .feedback-rating-row label { margin-bottom: 4px; font-size: 1rem; line-height: 1.25; }
  .feedback-card:has(.feedback-rating-row) .feedback-step-header > p { font-size: .875rem; }
  .feedback-page select { min-height: 44px; padding-block: 10px; }
  .feedback-page textarea { height: 100px; }
  .feedback-participation > span > span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
  .feedback-card:is([data-step="balance"], [data-step="return"]) .feedback-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
  .feedback-card:is([data-step="balance"], [data-step="return"]) .feedback-choice { min-width: 0; margin: 0; padding: 8px; gap: 8px; overflow-wrap: anywhere; }
  .feedback-card:is([data-step="return"], [data-step="factors"]) .feedback-choice { position: relative; justify-content: center; text-align: center; font-size: .9375rem; }
  .feedback-card:is([data-step="return"], [data-step="factors"]) .feedback-choice input { position: absolute; width: 1px; height: 1px; opacity: 0; }
  .feedback-factors { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .feedback-factors .feedback-choice { padding: 6px; }
  .feedback-summary { gap: 8px; margin-bottom: 12px; }
  .feedback-summary div { padding-bottom: 6px; }
  .feedback-summary dt, .feedback-summary dd { font-size: .9375rem; }
  .feedback-privacy { display: block; }
  .feedback-privacy svg { display: none; }
  .feedback-review-link { padding-top: 8px; }
  .feedback-card[data-step="review"] .feedback-step-header > p { display: none; }
}
@media (max-height: 450px) and (min-width: 601px) {
  .feedback-form { display: grid; grid-template-columns: minmax(0, 1fr) 180px; grid-template-rows: auto minmax(0, 1fr); column-gap: 20px; }
  .feedback-progress { grid-column: 1 / -1; }
  .feedback-navigation { align-self: end; padding-top: 0; }
  .feedback-navigation-buttons { flex-direction: column; gap: 12px; }
  .feedback-score { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .feedback-factors { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }
  .feedback-card[data-step="factors"] { padding: 12px; }
  .feedback-success { padding-block: 8px; }
  .feedback-success-content { grid-template-columns: 1.2fr 1fr; align-items: center; gap: 12px 28px; max-width: 820px; }
  .feedback-sent-note { grid-column: 1 / -1; }
  .feedback-success h1 { font-size: 1.7rem; }
  .feedback-instagram-callout { padding: 16px 0 16px 24px; border-top: 0; border-left: 3px double #8b806b; }
  .feedback-intro { gap: 12px; max-width: 540px; }
  .feedback-emblem img { width: 130px; }
  .feedback-intro h1 br { display: none; }
  .feedback-intro h1 { margin-bottom: 12px; }
  .feedback-intro h1 { font-size: 2rem; }
  .feedback-intro-copy > p:not(.feedback-eyebrow) { font-size: 1rem; }
  .feedback-badges { margin-top: 12px; }
  .feedback-welcome-action { margin-top: 16px; }
  .feedback-card[data-step="return"] .feedback-fields { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .feedback-step-header { display: grid; grid-template-columns: 1.2fr 1fr; align-items: start; gap: 16px; margin-bottom: 8px; }
  .feedback-step-header h1 { margin: 0; }
  .feedback-page textarea { height: 80px; }
  .feedback-card:has(.feedback-summary) { display: grid; grid-template-columns: .85fr 1.15fr; gap: 24px; }
  .feedback-card:has(.feedback-summary) .feedback-step-header { display: block; }
  .feedback-card:has(.feedback-summary) .feedback-step-header h1 { margin-bottom: 8px; }
  .feedback-summary { margin-bottom: 12px; gap: 8px; }
  .feedback-summary div { padding-bottom: 6px; }
}
</style>
