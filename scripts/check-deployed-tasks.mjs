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

async function request(path, token, options = {}) {
  const headers = { apikey: SUPABASE_PUBLISHABLE_KEY }
  if (token) headers.Authorization = `Bearer ${token}`
  if (options.body) headers['Content-Type'] = 'application/json'

  try {
    const response = await fetch(new URL(path, projectUrl), {
      ...options,
      headers,
      signal: AbortSignal.timeout(15000),
    })
    let data
    try {
      data = await response.json()
    } catch {
      data = null
    }
    return { status: response.status, data }
  } catch {
    return { status: null, data: null }
  }
}

function post(token, body) {
  return request(functionUrl.pathname, token, {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

function report(name, result, expected, verified = true) {
  const passed = result.status === expected && verified
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}: status ${result.status ?? 'network error'} (expected ${expected})${!verified ? '; verification failed' : ''}`)
  if (!passed) failures++
}

async function readTask(token, id) {
  return request(`/rest/v1/tasks?select=id,completed&id=eq.${id}`, token)
}

async function checkInvalidTitle(name, title) {
  const result = await post(TEST_TOKEN_A, { action: 'create', title })
  report(name, result, 400)
  if (result.status >= 200 && result.status < 300) {
    const id = result.data?.id
    if (typeof id !== 'string' || (await post(TEST_TOKEN_A, { action: 'delete', taskId: id })).status !== 200) {
      console.error(`An invalid-title request may have created a task; check account A and remove it manually (test: ${name}).`)
      failures++
    }
  }
}

async function main() {
  const [accountA, accountB] = await Promise.all([
    request('/auth/v1/user', TEST_TOKEN_A),
    request('/auth/v1/user', TEST_TOKEN_B),
  ])
  if (
    accountA.status !== 200 || accountB.status !== 200 ||
    typeof accountA.data?.id !== 'string' || typeof accountB.data?.id !== 'string' ||
    accountA.data.id === accountB.data.id
  ) {
    console.error('Could not verify two distinct test accounts. Check the URL, public key and access tokens.')
    process.exitCode = 1
    return
  }

  report('No token', await post(null, { action: 'unknown' }), 401)
  report('Bad token', await post('invalid-test-token', { action: 'unknown' }), 401)
  report('Invalid UUID', await post(TEST_TOKEN_A, { action: 'delete', taskId: 'not-a-uuid' }), 400)
  await checkInvalidTitle('Empty title', '')
  await checkInvalidTitle('101-character title', 'x'.repeat(101))
  report('Unknown action', await post(TEST_TOKEN_A, { action: 'unknown' }), 400)

  const title = `security-check-${randomUUID()}`
  let taskId
  try {
    const created = await post(TEST_TOKEN_A, {
      action: 'create',
      title,
      user_id: accountB.data.id,
    })
    taskId = typeof created.data?.id === 'string' &&
      /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(created.data.id)
      ? created.data.id : undefined

    if (!taskId) {
      report('Spoofed user_id', created, 201, false)
      console.error(`Could not identify the created task; check for and remove a test task named ${title}.`)
      return
    }

    const [seenByA, seenByB] = await Promise.all([
      readTask(TEST_TOKEN_A, taskId),
      readTask(TEST_TOKEN_B, taskId),
    ])
    const ownedByA = seenByA.status === 200 && Array.isArray(seenByA.data) &&
      seenByA.data.length === 1 && seenByA.data[0].id === taskId &&
      seenByA.data[0].completed === false
    const hiddenFromB = seenByB.status === 200 && Array.isArray(seenByB.data) &&
      seenByB.data.length === 0
    report('Spoofed user_id', created, 201, ownedByA && hiddenFromB)

    if (!ownedByA) {
      console.error('Cross-owner checks skipped: the disposable task is not visible as a pending task to account A.')
      failures++
      return
    }

    const toggled = await post(TEST_TOKEN_B, { action: 'toggle', taskId, completed: true })
    const afterToggle = await readTask(TEST_TOKEN_A, taskId)
    report('Cross-owner toggle', toggled, 404,
      afterToggle.status === 200 && Array.isArray(afterToggle.data) &&
      afterToggle.data.length === 1 && afterToggle.data[0].id === taskId &&
      afterToggle.data[0].completed === false)

    const deleted = await post(TEST_TOKEN_B, { action: 'delete', taskId })
    const afterDelete = await readTask(TEST_TOKEN_A, taskId)
    report('Cross-owner delete', deleted, 404,
      afterDelete.status === 200 && Array.isArray(afterDelete.data) &&
      afterDelete.data.length === 1 && afterDelete.data[0].id === taskId &&
      afterDelete.data[0].completed === false)
  } finally {
    if (taskId) {
      let cleanup = await post(TEST_TOKEN_A, { action: 'delete', taskId })
      if (cleanup.status === 404) cleanup = await post(TEST_TOKEN_B, { action: 'delete', taskId })
      if (cleanup.status !== 200) {
        console.error(`Cleanup was not confirmed for test task ${taskId}; check and remove it manually if it remains.`)
        failures++
      } else {
        console.log('Disposable test task deleted.')
      }
    }
  }
}

await main()
if (failures) process.exitCode = 1
