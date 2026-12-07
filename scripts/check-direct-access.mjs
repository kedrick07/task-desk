import { randomUUID } from 'node:crypto'

const { TASKS_FUNCTION_URL, SUPABASE_PUBLISHABLE_KEY, TEST_TOKEN_A, TEST_TOKEN_B } = process.env

if (!TASKS_FUNCTION_URL || !SUPABASE_PUBLISHABLE_KEY || !TEST_TOKEN_A || !TEST_TOKEN_B) {
  console.error('Set TASKS_FUNCTION_URL, SUPABASE_PUBLISHABLE_KEY, TEST_TOKEN_A and TEST_TOKEN_B.')
  process.exit(1)
}

let functionUrl
try {
  functionUrl = new URL(TASKS_FUNCTION_URL)
  if (
    functionUrl.protocol !== 'https:' ||
    functionUrl.pathname !== '/functions/v1/tasks' ||
    functionUrl.search || functionUrl.hash || functionUrl.username || functionUrl.password
  ) throw new Error()
} catch {
  console.error('TASKS_FUNCTION_URL must be an HTTPS URL ending in /functions/v1/tasks.')
  process.exit(1)
}

const projectUrl = functionUrl.origin
let failures = 0
const leaked = []

async function request(path, token, method = 'GET', body) {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (method !== 'GET') headers.Prefer = 'return=representation'
  try {
    const response = await fetch(new URL(path, projectUrl), {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    })
    let data
    try { data = await response.json() } catch { data = null }
    return { status: response.status, data }
  } catch {
    return { status: null, data: null }
  }
}

const fn = (token, body) => request(functionUrl.pathname, token, 'POST', body)
const rowUrl = (id) => `/rest/v1/tasks?select=id,title,completed,user_id&id=eq.${id}`

const blocked = (r) =>
  r.status !== null && (r.status >= 400 || (Array.isArray(r.data) && r.data.length === 0))
const noRows = (r) =>
  r.status !== null && (r.status >= 400 || (Array.isArray(r.data) && r.data.length === 0))

function report(name, passed, detail = '') {
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? `: ${detail}` : ''}`)
  if (!passed) failures++
}

function info(name, text) {
  console.log(`INFO ${name}: ${text}`)
}

function trackLeak(r, label) {
  const id = Array.isArray(r.data) ? r.data[0]?.id : undefined
  if (typeof id === 'string') leaked.push({ id, label })
}

async function main() {
  const [a, b] = await Promise.all([
    request('/auth/v1/user', TEST_TOKEN_A),
    request('/auth/v1/user', TEST_TOKEN_B),
  ])
  if (
    a.status !== 200 || b.status !== 200 ||
    typeof a.data?.id !== 'string' || typeof b.data?.id !== 'string' ||
    a.data.id === b.data.id
  ) {
    console.error('Could not verify two distinct test accounts. Check the URL, public key and access tokens.')
    process.exitCode = 1
    return
  }
  const idA = a.data.id
  const idB = b.data.id

  const title = `direct-check-${randomUUID()}`
  const created = await fn(TEST_TOKEN_A, { action: 'create', title })
  const taskId = typeof created.data?.id === 'string' ? created.data.id : undefined
  if (!taskId) {
    console.error(`Could not create the disposable task (status ${created.status}). Aborting.`)
    process.exitCode = 1
    return
  }

  try {
    const ownRow = await request(rowUrl(taskId), TEST_TOKEN_A)
    const visibleToA = ownRow.status === 200 && Array.isArray(ownRow.data) &&
      ownRow.data.length === 1 && ownRow.data[0].user_id === idA
    report('Setup: owner can read own task', visibleToA)
    if (!visibleToA) return

    report('Anonymous read of task', noRows(await request(rowUrl(taskId), null)))
    report('Anonymous list of tasks', noRows(await request('/rest/v1/tasks?select=id&limit=5', null)))
    report('Cross-user read by id', noRows(await request(rowUrl(taskId), TEST_TOKEN_B)))
    report('Cross-user read by user_id filter',
      noRows(await request(`/rest/v1/tasks?select=id&user_id=eq.${idA}`, TEST_TOKEN_B)))

    const anonInsert = await request('/rest/v1/tasks', null, 'POST', { title: `anon-${randomUUID()}` })
    trackLeak(anonInsert, 'anonymous insert')
    report('Anonymous insert', blocked(anonInsert), `status ${anonInsert.status}`)

    const spoofInsert = await request('/rest/v1/tasks', TEST_TOKEN_B, 'POST',
      { title: `spoof-${randomUUID()}`, user_id: idA })
    trackLeak(spoofInsert, 'insert as B with A user_id')
    report('Direct insert with another user_id', blocked(spoofInsert), `status ${spoofInsert.status}`)

    const anonPatch = await request(`/rest/v1/tasks?id=eq.${taskId}`, null, 'PATCH', { completed: true })
    report('Anonymous update', blocked(anonPatch), `status ${anonPatch.status}`)
    const anonDelete = await request(`/rest/v1/tasks?id=eq.${taskId}`, null, 'DELETE')
    report('Anonymous delete', blocked(anonDelete), `status ${anonDelete.status}`)

    const crossPatch = await request(`/rest/v1/tasks?id=eq.${taskId}`, TEST_TOKEN_B, 'PATCH', { completed: true })
    report('Cross-user direct update', blocked(crossPatch), `status ${crossPatch.status}`)
    const crossDelete = await request(`/rest/v1/tasks?id=eq.${taskId}`, TEST_TOKEN_B, 'DELETE')
    report('Cross-user direct delete', blocked(crossDelete), `status ${crossDelete.status}`)

    const reassign = await request(`/rest/v1/tasks?id=eq.${taskId}`, TEST_TOKEN_A, 'PATCH', { user_id: idB })
    report('Owner cannot reassign user_id', blocked(reassign), `status ${reassign.status}`)

    const after = await request(rowUrl(taskId), TEST_TOKEN_A)
    const intact = after.status === 200 && Array.isArray(after.data) && after.data.length === 1 &&
      after.data[0].id === taskId && after.data[0].user_id === idA &&
      after.data[0].completed === false && after.data[0].title === title
    report('Task unchanged after all attempts', intact)
    const hidden = await request(rowUrl(taskId), TEST_TOKEN_B)
    report('Task still hidden from B', noRows(hidden))

    const longInsert = await request('/rest/v1/tasks', TEST_TOKEN_A, 'POST', { title: 'x'.repeat(101) })
    trackLeak(longInsert, 'owner direct insert, 101-char title')
    info('Direct insert, 101-char title (owner)',
      blocked(longInsert) ? 'rejected by the database' : 'ACCEPTED, so the 100-char limit is enforced only in the function')
    const emptyInsert = await request('/rest/v1/tasks', TEST_TOKEN_A, 'POST', { title: '' })
    trackLeak(emptyInsert, 'owner direct insert, empty title')
    info('Direct insert, empty title (owner)',
      blocked(emptyInsert) ? 'rejected by the database' : 'ACCEPTED, so non-empty titles are enforced only in the function')
  } finally {
    const cleanup = await fn(TEST_TOKEN_A, { action: 'delete', taskId })
    if (cleanup.status === 200) console.log('Disposable test task deleted.')
    else {
      console.error(`Cleanup not confirmed for task ${taskId}; remove it manually.`)
      failures++
    }
    for (const item of leaked) {
      let ok = false
      for (const token of [TEST_TOKEN_A, TEST_TOKEN_B]) {
        const r = await fn(token, { action: 'delete', taskId: item.id })
        if (r.status === 200) { ok = true; break }
      }
      console.error(`WARNING: ${item.label} created task ${item.id}; ${ok ? 'it was removed' : 'remove it manually'}.`)
      failures++
    }
  }
}

await main()
if (failures) process.exitCode = 1
