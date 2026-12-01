import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { emptyFeedback, feedbackPayload } from '../src/services/feedback.js'

// Dependencia de teste isolada, sem alterar as dependencias do site.
// npm install --prefix artifacts/feedback-db-validation --no-save --package-lock=false --ignore-scripts @electric-sql/pglite
// node scripts/test-feedback-schema.mjs
const { PGlite } = await import('../artifacts/feedback-db-validation/node_modules/@electric-sql/pglite/dist/index.js')
const sql = name => readFileSync(new URL(name, import.meta.url), 'utf8')
const newFields = ['participation_type', 'kids_experience_rating', 'kids_organization_rating',
  'kids_route_rating', 'kids_support_rating', 'kids_suggestions', 'spectator_comfort_rating',
  'spectator_visibility_rating', 'spectator_information_rating']
const payloadFor = profile => feedbackPayload({ ...emptyFeedback(), participation_type: profile,
  overall_rating: 10, return_intent: 'definitely_yes', value_rating: 'na',
  balance: profile === 'adult' ? 'balanced' : '',
  ...(profile === 'kids' ? { kids_experience_rating: 5, kids_suggestions: 'Mais uma kids!' } : {}),
  ...(profile === 'spectator' ? { spectator_comfort_rating: 4 } : {}),
}, randomUUID())

for (const version of ['original', 'kids', 'spectator', 'fresh']) {
  const db = new PGlite()
  try {
    await db.exec('create role anon; create role authenticated; create role service_role;')
    await db.exec(sql('feedback_schema.sql'))
    if (version !== 'fresh') {
      // Reconstroi o esquema original a partir dos campos compartilhados.
      await db.exec(`alter table public.event_feedback ${newFields.map(name => `drop column ${name} cascade`).join(', ')}, alter column balance set not null;`)
    }
    const insert = async payload => {
      const keys = Object.keys(payload)
      await db.query(`insert into public.event_feedback (${keys.join(', ')}) values (${keys.map((_, i) => '$' + (i + 1)).join(', ')})`, Object.values(payload))
    }
    const original = payloadFor('adult')
    if (version !== 'fresh') for (const key of newFields) delete original[key]
    await insert(original)
    if (['kids', 'spectator'].includes(version)) {
      await db.exec(sql('feedback_kids_migration.sql'))
      await insert({
        ...Object.fromEntries(Object.entries(payloadFor('kids')).filter(([key]) => !key.startsWith('spectator_'))),
        id: randomUUID(), participation_type: 'both', balance: 'balanced',
      })
    }
    if (version === 'spectator') await db.exec(sql('feedback_spectator_migration.sql'))
    const before = (await db.query('select id, overall_rating from public.event_feedback order by id')).rows
    await db.exec(sql('feedback_upgrade.sql'))
    await db.exec(sql('feedback_upgrade.sql'))
    assert.deepEqual((await db.query('select id, overall_rating from public.event_feedback order by id')).rows, before)
    assert.equal((await db.query('select participation_type from public.event_feedback where id = $1', [original.id])).rows[0].participation_type, 'adult')
    if (['kids', 'spectator'].includes(version)) {
      assert.equal((await db.query("select count(*)::int as n from public.event_feedback where participation_type = 'both'")).rows[0].n, 1)
    }
    await db.exec('set role anon;')
    for (const profile of ['adult', 'kids', 'spectator']) await insert(payloadFor(profile))
    await assert.rejects(() => insert({ ...payloadFor('kids'), kids_experience_rating: 6 }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('adult'), balance: null }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('adult'), kids_experience_rating: 5 }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('kids'), spectator_comfort_rating: 4 }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('spectator'), registration_rating: 5 }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('adult'), participation_type: 'invalid' }), { code: '23514' })
    await assert.rejects(() => insert({ ...payloadFor('adult'), event_key: 'other-event' }), { code: '42501' })
    for (const statement of ['select * from public.event_feedback', 'update public.event_feedback set overall_rating = 1', 'delete from public.event_feedback']) {
      await assert.rejects(() => db.query(statement), { code: '42501' })
    }
    await db.exec('reset role;')
    assert.equal((await db.query('select count(*)::int as n from public.event_feedback')).rows[0].n, before.length + 3)
    await db.exec('set role authenticated;')
    await assert.rejects(() => insert(payloadFor('adult')), { code: '42501' })
    console.log(`PASS ${version}: upgrade, reaplicacao, historico, tres perfis, validacoes e permissoes.`)
  } finally { await db.close() }
}
