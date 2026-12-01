// Chrome isolado, Supabase ficticio e nenhuma requisicao externa liberada.
import { createServer } from 'vite'
import vue from '@vitejs/plugin-vue'
import { spawn } from 'node:child_process'
import { mkdtempSync, readFileSync, realpathSync, rmSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const tempRoot = realpathSync(tmpdir())
const profile = mkdtempSync(join(tempRoot, 'beer-feedback-test-'))
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
let vite, browser, ws, sequence = 0, mode = 'success'
const pending = new Map(), writes = [], external = [], exceptions = [], layoutProblems = []
async function until(fn, label = 'condicao') {
  for (let i = 0; i < 300; i++) { if (await fn()) return; await delay(100) }
  throw new Error('Timeout: ' + label)
}
function command(method, params = {}) {
  const id = ++sequence
  return new Promise((resolve, reject) => { pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })) })
}
async function evaluate(expression) {
  const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails))
  return result.result.value
}
const click = selector => evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`)
const set = (selector, value) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.value = ${JSON.stringify(value)}; el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); })()`)
async function screenshot(name) {
  const shot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })
  mkdirSync(join(root, 'artifacts/feedback'), { recursive: true })
  writeFileSync(join(root, 'artifacts/feedback', name + '.png'), Buffer.from(shot.data, 'base64'))
}

try {
  vite = await createServer({ root, envDir: false, configFile: false, plugins: [vue()], logLevel: 'error',
    define: { 'import.meta.env.VITE_API_URL': '"http://127.0.0.1:19999"',
      'import.meta.env.VITE_SUPABASE_URL': '"https://feedback-test.supabase.co"',
      'import.meta.env.VITE_SUPABASE_ANON_KEY': '"public-test-key"',
      'import.meta.env.VITE_GA_MEASUREMENT_ID': '"G-FEEDBACKTEST"', 'import.meta.env.VITE_GA_DEBUG': '"true"' },
    server: { host: '127.0.0.1', port: 0 } })
  await vite.listen()
  const origin = 'http://127.0.0.1:' + vite.httpServer.address().port
  browser = spawn(process.env.BROWSER_BINARY || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'],
    { stdio: 'ignore', windowsHide: true })
  browser.on('error', error => exceptions.push(error.message))
  let port
  await until(() => { try { port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]); return port } catch { return false } }, 'Chrome')
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json()
  ws = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }) })
  ws.addEventListener('message', async event => {
    const message = JSON.parse(event.data)
    if (message.id) {
      const task = pending.get(message.id); pending.delete(message.id)
      message.error ? task?.reject(new Error(message.error.message)) : task?.resolve(message.result)
    }
    if (message.method === 'Runtime.exceptionThrown') exceptions.push(message.params.exceptionDetails)
    if (message.method !== 'Fetch.requestPaused') return
    const { requestId, request } = message.params
    const url = new URL(request.url)
    const respond = (status, body = '') => command('Fetch.fulfillRequest', { requestId, responseCode: status,
      responseHeaders: [{ name: 'content-type', value: 'application/json' },
        { name: 'access-control-allow-origin', value: '*' },
        { name: 'access-control-allow-headers', value: 'apikey,authorization,content-type,content-profile,accept-profile,x-client-info,prefer' },
        { name: 'access-control-allow-methods', value: 'POST,OPTIONS' }],
      body: Buffer.from(body).toString('base64') })
    if (url.origin === origin) { await command('Fetch.continueRequest', { requestId }); return }
    if (url.hostname === 'feedback-test.supabase.co' && url.pathname === '/rest/v1/event_feedback') {
      if (request.method === 'OPTIONS') { await respond(204); return }
      writes.push({ method: request.method, url: request.url, payload: JSON.parse(request.postData), headers: request.headers })
      await delay(180)
      if (mode === 'failure') await respond(503, JSON.stringify({ code: '503', message: 'private database detail' }))
      else if (mode === 'duplicate') await respond(409, JSON.stringify({ code: '23505', message: 'duplicate key' }))
      else await respond(201)
      return
    }
    external.push(request.url)
    await command('Fetch.fulfillRequest', { requestId, responseCode: 200, body: '' })
  })
  await command('Page.enable'); await command('Runtime.enable')
  await command('Fetch.enable', { patterns: [{ urlPattern: '*' }] })


  const current = () => evaluate("document.querySelector('[data-step]')?.dataset.step")
  async function next() {
    const before = await current()
    await click('[data-action=next]')
    await until(async () => (await current()) !== before, 'proxima etapa: ' + before)
    assert.equal(await evaluate('document.activeElement.id'), 'feedback-step-title', 'Foco acompanha a etapa')
  }
  async function back() {
    const before = await current()
    await click('[data-action=back]')
    await until(async () => (await current()) !== before, 'voltar: ' + before)
  }
  async function fits(label, allowPanelScroll = false) {
    try {
    const geometry = await evaluate("(() => { const panel = document.querySelector('.feedback-step-panel, .feedback-screen'); const buttons = [...document.querySelectorAll('.feedback-navigation button, [data-action=start]')]; return { page: document.documentElement.scrollHeight - innerHeight, horizontal: document.documentElement.scrollWidth - innerWidth, panel: panel.scrollHeight - panel.clientHeight, panelWidth: panel.scrollWidth - panel.clientWidth, buttons: buttons.every(el => { const r = el.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth + 1; }) }; })()")
    assert.ok(geometry.page <= 1, 'Rolagem na página ' + label + ': ' + JSON.stringify(geometry))
    assert.ok(geometry.horizontal <= 1, 'Rolagem horizontal ' + label)
    assert.ok(geometry.panelWidth <= 1, 'Rolagem horizontal no painel ' + label)
    if (!allowPanelScroll) assert.ok(geometry.panel <= 1, 'Conteúdo não cabe ' + label + ': ' + JSON.stringify(geometry))
    assert.ok(geometry.buttons, 'Botões fora da tela: ' + label)
    const bottomGap = await evaluate("(() => { const buttons = document.querySelector('.feedback-navigation-buttons'); return buttons ? innerHeight - buttons.getBoundingClientRect().bottom : null; })()")
    if (bottomGap !== null) assert.ok(bottomGap >= 71, 'Espaco inferior insuficiente: ' + label + ': ' + bottomGap)
    } catch (error) { layoutProblems.push(error.message) }
  }
  async function openSurvey(width = 390, height = 844) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
    await command('Page.navigate', { url: origin + '/opiniao/' })
    await until(() => evaluate("!!document.querySelector('[data-action=start]')"), 'abertura')
    await until(() => evaluate("document.querySelector('.feedback-emblem img')?.complete && document.querySelector('.feedback-emblem img')?.naturalWidth > 0"), 'logo da abertura')
    await fits('abertura ' + width + 'x' + height)
    if ([390, 1440].includes(width)) await screenshot('welcome-' + width)
    assert.equal(await evaluate("!!document.querySelector('script[src*=googletagmanager]')"), false)
    await click('[data-action=start]')
    await until(async () => (await current()) === 'participation')
    assert.equal(await evaluate("!!document.querySelector('input[name=participation_type][value=both]')"), false)
  }
  async function choose(profile) {
    await click('input[name=participation_type][value=' + profile + ']')
    await next()
    assert.equal(await current(), 'overall')
  }
  async function fillToReview(profile, { checkFit = true, validate = false, screenshots = '', optional = true } = {}) {
    const seen = []
    for (let count = 0; count < 25; count++) {
      const step = await current()
      if (checkFit) await fits(profile + '/' + step)
      if (screenshots && ['overall', 'return', 'factors', 'review'].includes(step)) await screenshot(screenshots + '-' + step)
      if (step === 'review') return seen
      seen.push(step)
      if (validate && ['overall', 'balance', 'return'].includes(step)) {
        await click('[data-action=next]')
        assert.equal(await current(), step, 'Obrigatório impede avançar: ' + step)
      }
      if (step === 'overall') await click('input[name=overall_rating][value="0"]')
      else if (step === 'balance') await click('input[name=balance][value=balanced]')
      else if (step === 'return') await click('input[name=return_intent][value=probably_yes]')
      else if (step === 'value') { if (profile !== 'spectator') await set('#value-rating', 'na') }
      else if (step === 'factors' && optional) {
        for (const factor of ['price', 'friends', 'date']) await click('input[name=decision_factors][value=' + factor + ']')
        const disabled = await evaluate('document.querySelectorAll("input[name=decision_factors]:disabled").length')
        assert.equal(disabled, profile === 'kids' ? 3 : 4)
      } else if (optional) {
        const fields = await evaluate("[...document.querySelectorAll('.feedback-fields select')].map(el => el.id)")
        for (const id of fields) await set('#' + id, '5')
        const comment = await evaluate("document.querySelector('textarea')?.id")
        if (comment) await set('#' + comment, 'Mais sombra e orientações para o público')
      }
      await next()
    }
    throw new Error('Fluxo não chegou à revisão')
  }

  // Toda etapa deve caber, inclusive em celular pequeno e na horizontal.
  for (const [width, height] of [[320, 568], [390, 844], [768, 900], [1440, 900], [844, 390]]) {
    for (const profile of ['adult', 'kids', 'spectator']) {
      await openSurvey(width, height)
      await fits(profile + '/participation ' + width + 'x' + height)
      await click('[data-action=next]')
      assert.equal(await current(), 'participation', 'Perfil obrigatório')
      await choose(profile)
      const seen = await fillToReview(profile, { validate: true, screenshots: width === 390 && profile === 'spectator' ? 'wizard-390' : '', optional: false })
      assert.equal(seen.includes('balance'), profile === 'adult')
      assert.equal(seen.some(step => step.startsWith('kids-')), profile === 'kids')
      assert.equal(writes.length, 0, 'Próximo nunca envia ao banco')
    }
  }

  // Voltar conserva notas, textos e seleções; trocar perfil limpa apenas o necessário.
  await openSurvey()
  await choose('adult')
  await click('input[name=overall_rating][value="8"]')
  await next()
  await back()
  assert.equal(await evaluate("document.querySelector('input[name=overall_rating]:checked').value"), '8')
  await back()
  await choose('spectator')
  assert.equal(await evaluate("!!document.querySelector('input[name=overall_rating]:checked')"), false)
  await fillToReview('spectator')
  await back()
  assert.equal(await evaluate("document.querySelector('#suggestions').value"), 'Mais sombra e orientações para o público')
  await next()
  await fits('revisão pronta')
  await screenshot('wizard-review')
  await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 568, deviceScaleFactor: 1, mobile: true })
  await until(() => evaluate("Math.abs(document.querySelector('.feedback-page').getBoundingClientRect().height - innerHeight) <= 1"))
  mode = 'failure'
  await evaluate("document.querySelector('[data-action=send]').click(); document.querySelector('[data-action=send]').click()")
  await until(() => evaluate("!!document.querySelector('[role=alert]')"), 'erro de envio')
  assert.equal(writes.length, 1, 'Duplo clique não duplica envio')
  assert.equal(await current(), 'review')
  assert.ok(!(await evaluate('document.body.innerText')).includes('private database detail'))
  await fits('falha de envio')
  mode = 'duplicate'
  await click('[data-action=send]')
  await until(() => evaluate("!!document.querySelector('#feedback-thanks')"), 'sucesso após repetição')
  assert.equal(writes.length, 2)
  assert.equal(writes[0].payload.id, writes[1].payload.id)
  const spectator = writes[0].payload
  assert.equal(spectator.participation_type, 'spectator')
  assert.equal(spectator.overall_rating, 0)
  assert.equal(spectator.value_rating, null)
  assert.equal(spectator.balance, null)
  assert.equal(spectator.registration_rating, null)
  assert.equal(spectator.kids_experience_rating, null)
  for (const key of ['spectator_comfort_rating', 'spectator_visibility_rating', 'spectator_information_rating']) assert.equal(spectator[key], 5)
  assert.equal(spectator.suggestions, 'Mais sombra e orientações para o público')
  assert.ok(!writes[0].url.includes('select='))
  assert.equal(Object.entries(writes[0].headers).find(([key]) => key.toLowerCase() === 'authorization')?.[1], 'Bearer public-test-key')
  await fits('sucesso')
  await screenshot('success')
  const conversionLinks = await evaluate("[...document.querySelectorAll('.feedback-success a')].map(a => ({ href: a.href, target: a.target, rel: a.rel }))")
  assert.deepEqual(conversionLinks.map(a => a.href), [
    'https://leonardosouzafotografia.fotop.com/eventos/beer-run-dos-gordos/e/360960',
    'https://www.instagram.com/beerrundosgordos'
  ])
  for (const link of conversionLinks) {
    assert.equal(link.target, '_blank')
    assert.ok(link.rel.includes('noopener'))
  }
  for (const [width, height] of [[390, 844], [768, 900], [1440, 900], [844, 390]]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 600 })
    await until(() => evaluate("Math.abs(document.querySelector('.feedback-page').getBoundingClientRect().height - innerHeight) <= 1"))
    await fits('success ' + width + 'x' + height)
    await screenshot('success-' + width)
  }
  await command('Page.reload')
  await until(() => evaluate("!!document.querySelector('#feedback-thanks')"), 'confirmação persistida')
  assert.equal(writes.length, 2)

  for (const profile of ['kids', 'adult']) {
    await evaluate('localStorage.clear()')
    await openSurvey()
    await choose(profile)
    await fillToReview(profile)
    mode = 'success'
    await click('[data-action=send]')
    await until(() => evaluate("!!document.querySelector('#feedback-thanks')"))
    const payload = writes.at(-1).payload
    assert.equal(payload.participation_type, profile)
    assert.equal(payload.spectator_comfort_rating, null)
    if (profile === 'kids') {
      assert.equal(payload.kids_experience_rating, 5)
      assert.equal(payload.kids_suggestions, 'Mais sombra e orientações para o público')
      assert.equal(payload.balance, null)
      assert.equal(payload.beer_rating, null)
    } else {
      assert.equal(payload.balance, 'balanced')
      assert.equal(payload.kids_experience_rating, null)
      assert.equal(payload.beer_rating, 5)
    }
  }
  // Selo publico do Netlify: iframe srcdoc, botao 170.98 x 38 e margem inferior 18.
  await evaluate('localStorage.clear()')
  await openSurvey()
  await evaluate(`(() => {
    const frame = document.createElement('iframe');
    frame.id = 'nl-badge-frame';
    frame.title = 'Powered by Netlify';
    frame.style.cssText = 'position:fixed;bottom:0;right:0;width:197px;height:64px;border:0;z-index:2147483645';
    frame.srcdoc = '<style>html,body{margin:0;background:transparent}#nl-badge{box-sizing:border-box;position:fixed;bottom:18px;right:18px;width:170.98px;height:38px;border:0;border-radius:999px;background:#142b34;color:white;font:13px sans-serif}</style><button id="nl-badge">Powered by Netlify</button>';
    document.body.append(frame);
  })()`)
  await until(() => evaluate("!!document.querySelector('#nl-badge-frame')?.contentDocument?.querySelector('#nl-badge')"), 'badge carregado')
  const badgeClearance = () => evaluate(`(() => {
    const frame = document.querySelector('#nl-badge-frame');
    const badge = frame.contentDocument?.querySelector('#nl-badge');
    const top = frame.getBoundingClientRect().top + (badge?.getBoundingClientRect().top || 0);
    return top - document.querySelector('.feedback-navigation-buttons').getBoundingClientRect().bottom;
  })()`)
  await until(async () => (await badgeClearance()) >= 15, 'botao acima do badge')
  await fits('badge Netlify 170.98x38')
  await screenshot('netlify-badge-390')
  await evaluate("document.querySelector('#nl-badge-frame').style.height = '88px'; document.querySelector('#nl-badge-frame').contentDocument.querySelector('#nl-badge').style.height = '62px'")
  await until(async () => (await badgeClearance()) >= 15, 'badge redimensionado')
  await fits('badge Netlify maior')
  await evaluate("document.querySelector('#nl-badge-frame').style.display = 'none'")
  await until(() => evaluate("getComputedStyle(document.querySelector('.feedback-page')).getPropertyValue('--feedback-navigation-clearance').trim() === '72px'"), 'badge oculto')
  await evaluate("document.querySelector('#nl-badge-frame').remove()")
  await evaluate(`(() => {
    const frame = document.createElement('iframe');
    frame.id = 'nl-badge-frame';
    frame.setAttribute('sandbox', '');
    frame.srcdoc = '<p>Powered by Netlify</p>';
    frame.style.cssText = 'position:fixed;bottom:0;right:0;width:197px;height:96px;border:0;z-index:2147483645';
    document.body.append(frame);
  })()`)
  await until(() => evaluate("getComputedStyle(document.querySelector('.feedback-page')).getPropertyValue('--feedback-navigation-clearance').trim() === '112px'"), 'iframe isolado')
  await fits('badge em iframe sem acesso ao documento')
  await evaluate("document.querySelector('#nl-badge-frame').remove()")
  await until(() => evaluate("getComputedStyle(document.querySelector('.feedback-page')).getPropertyValue('--feedback-navigation-clearance').trim() === '72px'"), 'badge removido')

  // Altura reduzida pelo teclado e texto ampliado mantém a navegação acessível.
  await evaluate('localStorage.clear()')
  await openSurvey()
  await choose('spectator')
  await click('input[name=overall_rating][value="10"]')
  await next()
  await evaluate("document.documentElement.style.fontSize = '24px'")
  await fits('texto ampliado', true)
  await evaluate("document.documentElement.style.fontSize = ''")
  await command('Emulation.setDeviceMetricsOverride', { width: 390, height: 360, deviceScaleFactor: 1, mobile: true })
  await until(() => evaluate("Math.abs(document.querySelector('.feedback-page').getBoundingClientRect().height - innerHeight) <= 1"))
  await fits('viewport reduzido pelo teclado', true)
  assert.ok(!external.some(url => /google-analytics|googletagmanager/.test(url)))
  assert.equal(exceptions.length, 0, JSON.stringify(exceptions))
  assert.deepEqual(layoutProblems, [], 'Problemas de layout')
  console.log('PASS: etapas adulto/kids/acompanhante sem rolagem em 320x568, 390x844, 768x900, 1440x900 e 844x390; validação, voltar, troca de perfil, revisão, envio/repetição e acessibilidade. Supabase simulado.')
} catch (error) {
  console.error('Falha no teste:', error)
  if (ws?.readyState === WebSocket.OPEN) {
    console.error(await evaluate('document.body.innerText'))
    await screenshot('failure')
  }
  throw error
} finally {
  ws?.close(); browser?.kill()
  vite?.httpServer?.closeAllConnections()
  await Promise.race([vite?.close(), delay(1500)])
  await delay(300)
  const resolved = realpathSync(profile)
  if (dirname(resolved) === tempRoot && basename(resolved).startsWith('beer-feedback-test-')) {
    try { rmSync(resolved, { recursive: true, force: true }) } catch { /* Chrome pode demorar a liberar arquivos. */ }
  }
}
