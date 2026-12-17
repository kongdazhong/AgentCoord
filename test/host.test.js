import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const PROFILE = 'test-' + randomUUID().slice(0, 8)
process.env.DSH_PROFILE = PROFILE

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true })
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)) }

async function waitFor(fn, timeout = 4000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const value = fn()
    if (value) return value
    if (Date.now() > deadline) throw new Error('waitFor timeout')
    await sleep(20)
  }
}

test('host wiring: command, tool submission, events and automatic dev->review->complete', { timeout: 30000 }, async () => {
  const ws = mkdtempSync(join(tmpdir(), 'ac-host-'))
  git(ws, 'init', '-q')
  git(ws, 'config', 'user.email', 'test@example.com')
  git(ws, 'config', 'user.name', 'Test')
  mkdirSync(join(ws, 'src'))
  writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 1\n')
  git(ws, 'add', '.')
  git(ws, 'commit', '-q', '-m', 'init')

  const sent = []
  const listeners = new Map()
  const commands = new Map()
  const tools = new Map()
  let cleanup = null
  let route = null
  const makeAgent = (id, title) => ({
    id, status: 'idle', inbox: { nextTurn: [], nextStep: [] },
    session: { id, header: { origin: 'plain' } },
    followup(message) { sent.push({ from: id, message }); return undefined },
    title,
  })
  const dev = makeAgent('session-dev', '开发')
  const reviewer = makeAgent('session-reviewer', '审核')
  const agents = new Map([[dev.id, dev], [reviewer.id, reviewer]])
  const createdOptions = []
  const mountedPresets = []
  const makeCreatedAgent = (id) => ({
    id, status: 'idle', inbox: { nextTurn: [], nextStep: [] },
    session: { id, header: { origin: 'plain' } },
    followup(message) { sent.push({ from: id, message }); return undefined },
    title: '',
  })
  const ctx = {
    agents: {
      get: (id) => agents.get(id),
      list: () => [...agents.values()],
      create: async (options) => {
        createdOptions.push(options)
        const agent = makeCreatedAgent(options.sessionId)
        agents.set(agent.id, agent)
        if (typeof options.setup === 'function') await options.setup({}, agent)
        return { agent, dispose: async () => { agents.delete(agent.id) } }
      },
      withoutInitiator: (fn) => fn(),
    },
    workingDirectory: { get: (session) => ws },
    workspaceRegistry: { archivedSessionIds: [] },
    sessionTitle: {
      get: (session) => ({ title: agents.get(session?.id)?.title || '' }),
      rename: async (session, title) => { const a = agents.get(session?.id); if (a) a.title = title; return { title } },
    },
    commands: {
      register(def) { commands.set(def.name, def); return () => commands.delete(def.name) },
    },
    tools: {
      register(def) { tools.set(def.name, def); return () => tools.delete(def.name) },
    },
    get(name) {
      if (name === 'webServer') return { register(r) { route = r; return () => { route = null } } }
      if (name === 'agentPresets') return { mount: async (agentCtx) => { mountedPresets.push(agentCtx) } }
      return undefined
    },
    on(name, fn) {
      if (!listeners.has(name)) listeners.set(name, [])
      listeners.get(name).push(fn)
      return () => { const list = listeners.get(name) || []; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1) }
    },
    effect(fn) { cleanup = fn(); return () => { try { cleanup?.() } catch { /* ignore */ } } },
  }
  const emit = (name, ...args) => { for (const fn of listeners.get(name) || []) fn(...args) }

  let mod
  try {
    mod = await import('../index.js?hosttest=' + PROFILE)
    assert.equal(typeof mod.apply, 'function')
    mod.apply(ctx)
    assert.ok(commands.has('agentcoord'), 'slash command registered')
    assert.ok(tools.has('agentcoord_submit'), 'submit tool registered')
    assert.ok(tools.has('agentcoord_team'), 'main-agent team tool registered')

    const command = commands.get('agentcoord')
    const callAs = async (agent, q) => {
      const reply = await command.handler({ agent, rawInput: JSON.stringify(q), signal: new AbortController().signal })
      assert.equal(reply.kind, 'success', reply.text)
      return JSON.parse(reply.text)
    }
    const call = (q) => callAs(dev, q)
    const submit = async (agent, args) => {
      let concluded = false
      const result = await tools.get('agentcoord_submit').execute(args, {
        agent, signal: new AbortController().signal, concludeTurn: () => { concluded = true },
      })
      return { result, concluded }
    }

    let view = await call({ action: 'view' })
    assert.equal(view.ok, true)
    {
      const teamTool = tools.get('agentcoord_team')
      const status = await teamTool.execute({ action: 'status' }, { agent: dev, signal: new AbortController().signal })
      assert.equal(status.ok, true, JSON.stringify(status))
      assert.ok(status.roles.some((r) => r.name === '开发' && /实现/.test(r.description)), 'job description is visible to the main agent')
      const checked = await teamTool.execute({
        action: 'plan',
        plan: {
          requestId: 'main-agent-plan-test', controller: { responsibility: '主控' },
          team: [{ key: 'dev', name: '开发', target: 1 }],
          brief: { goal: '实现示例', acceptance: '给出报告' },
          tasks: [{ key: 'sample', goal: '实现示例', stages: [{ role: 'dev', mode: 'work', output: 'report' }] }],
        },
      }, { agent: dev, signal: new AbortController().signal })
      assert.equal(checked.ok, true, JSON.stringify(checked))
      assert.equal(checked.valid, true)
      assert.ok(checked.planDigest)
    }
    assert.equal(view.version, '3.2.0')
    assert.equal(view.tasks.length, 0)
    assert.equal(view.sessions.length, 2)
    assert.equal(view.sessions.find((s) => s.id === dev.id).title, '开发')
    assert.ok(Number.isInteger(view.revision))
    assert.equal(view.showDock, false, 'dock stays hidden before this session is a role or pinned')

    view = await call({
      action: 'setup', revision: view.revision,
      developerSessionId: dev.id, reviewerSessionId: reviewer.id,
      settings: { maxRounds: 3, maxAutoRetries: 3, breakerThreshold: 3, breakerCooldownMs: 60000, maxConcurrent: 1, testCommand: '' },
    })
    assert.equal(view.ok, true)
    assert.equal(view.roles.developer.id, 'developer')
    assert.equal(view.roles.developer.sessions[0].id, dev.id)
    assert.equal(view.roles.reviewer.sessions[0].id, reviewer.id)
    assert.equal(view.showDock, true, 'developer role session sees the dock')
    const reviewerView = await callAs(reviewer, { action: 'view' })
    assert.equal(reviewerView.showDock, true, 'reviewer role session sees the dock')
    const other = makeAgent('session-other', '无关会话')
    agents.set(other.id, other)
    let otherView = await callAs(other, { action: 'view' })
    assert.equal(otherView.showDock, false, 'unrelated session in the same workspace hides the dock')
    const pinReply = await command.handler({ agent: other, rawInput: '', signal: new AbortController().signal })
    assert.equal(pinReply.kind, 'success', pinReply.text)
    assert.match(pinReply.text, /已在本会话显示/)
    otherView = await callAs(other, { action: 'view' })
    assert.equal(otherView.showDock, true, '/agentcoord pins the control session explicitly')
    otherView = await callAs(other, { action: 'unpin', revision: otherView.revision })
    assert.equal(otherView.showDock, false, 'unpin restores hidden state')

    // Browser panel RPC: loopback HTTP handler, not the slash-command transcript channel.
    assert.equal(route?.kind, 'prefix')
    assert.equal(route?.path, '/api/agentcoord2')
    assert.equal(route?.auth, 'anonymous')
    const callRoute = async (method, body) => {
      const req = {
        method,
        async *[Symbol.asyncIterator]() { yield Buffer.from(JSON.stringify(body)) },
      }
      const res = {
        status: 0, headers: {}, body: '',
        setHeader(k, v) { this.headers[k.toLowerCase()] = v },
        writeHead(status, headers = {}) { this.status = status; for (const [k, v] of Object.entries(headers)) this.headers[k.toLowerCase()] = v },
        end(chunk = '') { this.body += String(chunk) },
      }
      await route.handler(req, res)
      return { status: res.status, headers: res.headers, data: JSON.parse(res.body) }
    }
    let rpc = await callRoute('POST', { sessionId: other.id, query: { action: 'view' } })
    assert.equal(rpc.status, 200)
    assert.equal(rpc.data.ok, true)
      assert.equal(rpc.data.version, '3.2.0')
    assert.equal(rpc.data.callerId, other.id)
    assert.equal(rpc.data.showDock, false)
    rpc = await callRoute('GET', {})
    assert.equal(rpc.status, 405)
    assert.equal(rpc.headers.allow, 'POST')
    assert.equal(rpc.data.error, 'method-not-allowed')
    rpc = await callRoute('POST', { sessionId: 'missing', query: { action: 'view' } })
    assert.equal(rpc.status, 403)
    assert.equal(rpc.data.error, 'not-available')

    view = await call({
      action: 'task-add', revision: view.revision, title: '写一个小文件', prompt: '把 a.js 的 a 改为 2', priority: 'normal',
      dependsOn: [], writeScopes: ['src'],
    })
    assert.equal(view.ok, true)
    const task = view.tasks[0]
    assert.equal(task.state, 'backlog')

    view = await call({ action: 'task-queue', revision: view.revision, taskId: task.id })
    assert.equal(view.tasks[0].state, 'queued')
    await waitFor(() => sent.length === 1)
    const dispatchToDev = sent[0]
    assert.equal(dispatchToDev.from, dev.id)
    assert.equal(dispatchToDev.message.source.kind, 'agentcoord')
    assert.match(dispatchToDev.message.content[0].text, /写一个小文件/)
    assert.match(dispatchToDev.message.content[0].text, /agentcoord_submit/)
    assert.match(dispatchToDev.message.content[0].text, /写入范围限制：只允许修改以下范围内的文件：src/)

    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'developing')
    assert.equal(view.tasks[0].lease.role, 'developer')

    // A tool call from the wrong or unrelated session is rejected.
    let bad = await submit(reviewer, { taskId: task.id, kind: 'READY', summary: 'fake' })
    assert.equal(bad.result.ok, false)
    assert.equal(bad.result.error, 'not-your-task')
    assert.equal(bad.concluded, false)

    // READY without a real change is rejected before the turn ends, and does not consume a round.
    emit('session/event', { id: dev.id }, { type: 'turn/start', data: { turn: 11 } })
    let outcome = await submit(dev, { taskId: task.id, kind: 'READY', summary: '没有改文件' })
    assert.equal(outcome.result.ok, false)
    assert.equal(outcome.result.error, 'no-changes', JSON.stringify(outcome.result))
    assert.equal(outcome.concluded, false)
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'developing')
    assert.equal(view.tasks[0].round, 0)

    // Out-of-scope change is rejected too.
    writeFileSync(join(ws, 'README.md'), 'changed outside scope\n')
    outcome = await submit(dev, { taskId: task.id, kind: 'READY', summary: '改了范围外' })
    assert.equal(outcome.result.ok, false)
    assert.equal(outcome.result.error, 'scope-violation')
    assert.deepEqual(outcome.result.violations, ['README.md'])
    rmSync(join(ws, 'README.md'))

    // A valid change is accepted; the tool concludes the turn and the event moves to review.
    writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 2\n')
    outcome = await submit(dev, { taskId: task.id, kind: 'READY', summary: 'a 改为 2' })
    assert.equal(outcome.result.ok, true, JSON.stringify(outcome.result))
    assert.equal(outcome.result.kind, 'READY')
    assert.equal(outcome.result.round, 1)
    assert.equal(outcome.concluded, true)
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'developing', 'waits for real turn/end')
    assert.equal(view.tasks[0].delivery.round, 1)

    // A second submission in the same turn is rejected.
    const again = await submit(dev, { taskId: task.id, kind: 'READY', summary: '重复' })
    assert.equal(again.result.ok, false)
    assert.equal(again.result.error, 'already-submitted')

    emit('session/event', { id: dev.id }, { type: 'turn/end', data: { turn: 11, reason: { kind: 'completed' } } })
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'review_ready')
    assert.equal(view.tasks[0].lease, null)

    await waitFor(() => sent.length === 2)
    const dispatchToReview = sent[1]
    assert.equal(dispatchToReview.from, reviewer.id)
    assert.match(dispatchToReview.message.content[0].text, /审核/)
    assert.match(dispatchToReview.message.content[0].text, /PASS/)
    assert.match(dispatchToReview.message.content[0].text, /变更文件/)
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'reviewing')
    assert.equal(view.tasks[0].lease.role, 'reviewer')
    assert.equal(view.tasks[0].lease.baseline, undefined, 'snapshot baseline is internal, not exposed')

    emit('session/event', { id: reviewer.id }, { type: 'turn/start', data: { turn: 3 } })
    // FIX requires a reason; invalid verdict rejected.
    const badFix = await submit(reviewer, { taskId: task.id, kind: 'FIX', summary: '' })
    assert.equal(badFix.result.ok, false)
    assert.equal(badFix.result.error, 'summary-required')
    outcome = await submit(reviewer, { taskId: task.id, kind: 'FIX', summary: '常量不对', findings: '应该是 2？不，改成 3' })
    assert.equal(outcome.result.ok, true)
    assert.equal(outcome.concluded, true)
    emit('session/event', { id: reviewer.id }, { type: 'turn/end', data: { turn: 3, reason: { kind: 'completed' } } })
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'fix_ready')
    assert.match(view.tasks[0].feedback, /常量不对/)

    await waitFor(() => sent.length === 3)
    assert.equal(sent[2].from, dev.id)
    assert.match(sent[2].message.content[0].text, /审核意见（FIX）/)
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'revising')
    assert.equal(view.tasks[0].round, 1)
    assert.equal(view.tasks[0].lease.role, 'developer')

    emit('session/event', { id: dev.id }, { type: 'turn/start', data: { turn: 12 } })
    writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 3\n')
    outcome = await submit(dev, { taskId: task.id, kind: 'READY', summary: '按审核意见改为 3' })
    assert.equal(outcome.result.ok, true)
    assert.equal(outcome.result.round, 2)
    emit('session/event', { id: dev.id }, { type: 'turn/end', data: { turn: 12, reason: { kind: 'completed' } } })
    await waitFor(() => sent.length === 4)
    assert.equal(sent[3].from, reviewer.id)

    emit('session/event', { id: reviewer.id }, { type: 'turn/start', data: { turn: 4 } })
    outcome = await submit(reviewer, { taskId: task.id, kind: 'PASS', summary: '通过，a=3 符合要求' })
    assert.equal(outcome.result.ok, true)
    emit('session/event', { id: reviewer.id }, { type: 'turn/end', data: { turn: 4, reason: { kind: 'completed' } } })
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'completed')
    assert.equal(view.tasks[0].round, 2)
    assert.equal(view.counts.completed, 1)
    assert.equal(view.events[0].kind, 'turn-end')
    assert.ok(view.events.some((e) => e.kind === 'submit'))
    assert.match(view.tasks[0].delivery.changedFiles[0], /src\/a\.js/)
    assert.ok(view.tasks[0].delivery.digest)

    // Settings validation rejects out-of-range input.
    const rejected = await call({ action: 'setup', revision: view.revision, settings: { maxConcurrent: 0 } })
    assert.equal(rejected.ok, false)

    // Explicit human-triggered dispatch is also possible so the user can see it immediately.
    const t2 = await call({ action: 'task-add', revision: view.revision, title: '第二个任务', prompt: '改 b', writeScopes: ['src'] })
    view = await call({ action: 'task-queue', revision: t2.revision, taskId: t2.tasks.find((t) => t.title === '第二个任务').id })
    await waitFor(() => sent.length === 5)
    assert.equal(sent[4].from, dev.id)

    // Arbitrary roles: add a role, auto-create several bound sessions, then unbind/remove it.
    view = await call({ action: 'view' })
    view = await call({ action: 'role-add', revision: view.revision, name: 'QA' })
    const qaId = Object.values(view.roles).find((r) => r.name === 'QA')?.id
    assert.ok(qaId, 'new role is present in the view')
    view = await call({ action: 'role-create-sessions', revision: view.revision, roleId: qaId, count: 2 })
    assert.equal(view.ok, true, JSON.stringify(view))
    assert.equal(view.roles[qaId].sessions.length, 2)
    const createdIds = view.roles[qaId].sessions.map((s) => s.id)
    assert.ok(createdIds.every((id) => id.startsWith('session-')), 'sessions are created by DSH')
    assert.deepEqual(view.roles[qaId].sessions.map((s) => s.title).sort(), ['QA #1', 'QA #2'])
    assert.ok(createdIds.every((id) => view.sessions.some((s) => s.id === id)), 'new sessions are eligible and visible in the picker')
    assert.equal(createdOptions.length, 2)
    assert.equal(mountedPresets.length, 2)
    assert.equal(createdOptions[0].agentOptions.provider, 'oai')
    assert.equal(createdOptions[0].agentOptions.model, 'deepseek-v4.1-flash')
    assert.equal(createdOptions[0].meta.cwd.toLowerCase(), realpathSync.native(ws).toLowerCase())
    view = await call({ action: 'role-remove-session', revision: view.revision, roleId: qaId, sessionId: createdIds[0] })
    assert.equal(view.roles[qaId].sessions.length, 1)
    view = await call({ action: 'role-remove', revision: view.revision, roleId: qaId })
    assert.equal(view.ok, true, JSON.stringify(view))
    assert.equal(view.roles[qaId], undefined)
  } finally {
    try { cleanup?.() } catch { /* ignore */ }
    try { rmSync(join(homedir(), '.agentcoord', 'v2', PROFILE), { recursive: true, force: true }) } catch { /* ignore */ }
    rmSync(ws, { recursive: true, force: true })
  }
})
