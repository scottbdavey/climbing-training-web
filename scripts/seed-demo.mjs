// Seeds a demo athlete with two coaches, a plan from each and a few sessions this week and next, so the
// UI has something to show. Local development only.
//
// Invites need verified emails and verification tokens only appear in the API's log, so this script marks
// the demo users verified directly in the database with psql. Re-running is safe: users are reused and
// plans are only created once.
//
// Usage: npm run seed:demo   (API_URL defaults to http://localhost:8080,
//                             DEMO_DB_URL to postgresql://climb@localhost:5433/climb_training)
import { execFileSync } from 'node:child_process'

const API = process.env.API_URL ?? 'http://localhost:8080'
const DB_URL = process.env.DEMO_DB_URL ?? 'postgresql://climb@localhost:5433/climb_training'
const PASSWORD = 'demo-password-123'
const TIMEZONE = 'Europe/London'

async function request(method, path, token, body) {
  const response = await fetch(`${API}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const text = await response.text()
  const json = text ? JSON.parse(text) : undefined
  if (!response.ok) {
    const error = new Error(`${method} ${path} → ${response.status}: ${json?.detail ?? text}`)
    error.status = response.status
    throw error
  }
  return json
}

async function user(name) {
  const email = `${name.toLowerCase()}@demo.local`
  try {
    await request('POST', '/auth/register', null, { email, password: PASSWORD, displayName: name, timezone: TIMEZONE })
  } catch (error) {
    if (error.status !== 409) throw error
  }
  execFileSync('psql', [DB_URL, '-qc', `update app_user set email_verified_at = coalesce(email_verified_at, now()) where email = '${email}'`])
  const { accessToken, user } = await request('POST', '/auth/login', null, { email, password: PASSWORD })
  return { id: user.id, email, token: accessToken, name }
}

async function link(coach, athlete) {
  const clients = await request('GET', '/me/clients?size=100', coach.token).catch(() => ({ items: [] }))
  if (clients.items.some((r) => r.user.id === athlete.id && r.status === 'ACTIVE')) return
  await request('PUT', '/me/coach-profile', coach.token, { specialities: [] })
  const invite = await request('POST', '/invites', coach.token, { direction: 'COACH_TO_CLIENT', email: athlete.email })
  await request('POST', `/invites/${invite.id}/accept`, athlete.token)
}

function todayIn(timeZone) {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

function addDays(iso, days) {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

/** Creates a plan with one phase per {@code weeks} entry; returns the week ids in order. */
async function plan(creator, athlete, name, phases) {
  const created = await request('POST', `/athletes/${athlete.id}/plans`, creator.token, { name, status: 'ACTIVE' })
  const planId = created.plan.id
  const weekIds = []
  for (const phase of phases) {
    const withPhase = await request('POST', `/plans/${planId}/phases`, creator.token, { type: phase.type, name: phase.name })
    const phaseId = withPhase.phases.at(-1).id
    const withWeek = await request('POST', `/phases/${phaseId}/weeks`, creator.token, { startDate: phase.start, intent: phase.intent })
    weekIds.push(withWeek.phases.flatMap((p) => p.weeks).find((w) => w.startDate === phase.start).id)
  }
  return { planId, weekIds }
}

async function exerciseId(token, slug) {
  for (let page = 0; page < 10; page++) {
    const { items } = await request('GET', `/exercises?size=100&page=${page}`, token)
    const match = items.find((e) => e.slug === slug)
    if (match) return match.id
    if (items.length < 100) break
  }
  return undefined
}

const sam = await user('Sam')
const alex = await user('Alex')
const jo = await user('Jo')
await link(alex, sam)
await link(jo, sam)

const existing = await request('GET', `/athletes/${sam.id}/plans?size=100`, sam.token)
if (existing.items.some((p) => p.name === 'Finger strength block')) {
  console.log('Demo plans already exist; sign in as sam@demo.local, alex@demo.local or jo@demo.local.')
  process.exit(0)
}

// Weeks start today so every session is in the future and can be moved; day offsets 0–6 cover the week.
const today = todayIn(TIMEZONE)
const fingers = await plan(alex, sam, 'Finger strength block', [
  { type: 'STRENGTH', name: 'Max strength', start: today, intent: 'Build max hangs' },
  { type: 'POWER', name: 'Power', start: addDays(today, 7), intent: 'Convert to power' },
])
const bouldering = await plan(jo, sam, 'Limit bouldering', [
  { type: 'POWER', name: 'Projecting', start: today },
])

const session = (author, weekId, body) => request('POST', `/weeks/${weekId}/sessions`, author.token, body)
const hangs = await session(alex, fingers.weekIds[0], {
  title: 'Max hangs', sessionType: 'HANGBOARD', dayOffset: 1, scheduledTime: '18:00',
  intensity: 8, estimatedDurationMin: 60, coachNotes: 'Half crimp only. Stop if anything tweaks.',
})
await session(alex, fingers.weekIds[0], { title: 'Pull strength', sessionType: 'STRENGTH', dayOffset: 4, intensity: 7, estimatedDurationMin: 45 })
await session(alex, fingers.weekIds[1], { title: 'Campus ladders', sessionType: 'POWER', dayOffset: 2, intensity: 9, estimatedDurationMin: 50 })
await session(jo, bouldering.weekIds[0], { title: 'Limit bouldering', sessionType: 'LIMIT_BOULDERING', dayOffset: 1, intensity: 9, estimatedDurationMin: 90 })
await session(jo, bouldering.weekIds[0], { title: 'Movement drills', sessionType: 'OTHER', dayOffset: 5, intensity: 4, estimatedDurationMin: 60 })
await session(sam, fingers.weekIds[0], { title: 'Easy mileage', sessionType: 'ROUTE_VOLUME', dayOffset: 3, intensity: 4, estimatedDurationMin: 75 })

const hangboard = await exerciseId(alex.token, 'max-hangs')
if (hangboard) {
  const withPrescription = await request('POST', `/sessions/${hangs.session.id}/prescriptions`, alex.token, {
    exerciseId: hangboard, sets: 5,
    defaults: { reps: 1, loadType: 'ADDED_KG', loadValue: 10, durationSeconds: 10, edgeMm: 20, gripType: 'HALF_CRIMP' },
    restBetweenSetsSeconds: 180,
  })
  console.log(`Prescribed ${withPrescription.prescriptions.at(-1).exercise.name} on "Max hangs"`)
} else {
  console.log('No "max-hangs" exercise in the library; skipped the prescription')
}

console.log(`
Demo data ready (password for all: ${PASSWORD})
  sam@demo.local   athlete with two coaches
  alex@demo.local  coach, finger strength plan
  jo@demo.local    coach, bouldering plan (sees Alex's sessions as busy blocks)`)
