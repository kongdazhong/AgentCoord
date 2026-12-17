import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from 'node:fs'
import { tmpdir, homedir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const PROFILE = 'teamhost-' + randomUUID().slice(0, 8)
process.env.DSH_PROFILE = PROFILE

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true })
}

function sleep(ms) { return new Promise((r) => setTimeout(r, ms)) }

async function waitFor(fn, timeout = 6000) {
  const deadline = Date.now() + timeout
  for (;;) {
    const value = fn()
    if (value) return value
    if (Date.now() > deadline) throw new Error('waitFor timeout')
    await sleep(20)
  }
}

function makeHarness(ws) {
  const sent = []
  const listeners = new Map()
  const commands = new Map()
  const tools = new Map()
  let cleanup = null
  let route = null
  const createdOptions = []
  const mountedPresets = []
  const makeAgent = (id, title) => ({
    id, status: 'idle', inbox: { nextTurn: [], nextStep: [] },
    session: { id, header: { origin: 'plain' } },
    followup(message) { sent.push({ from: id, message }); return undefined },
    title,
  })
  const agents = new Map()
  const ctx = {
    agents: {
      get: (id) => agents.get(id),
      list: () => [...agents.values()],
      create: async (options) => {
        createdOptions.push(options)
        const agent = makeAgent(options.sessionId, '')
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
  return { ctx, agents, sent, createdOptions, mountedPresets, commands, tools, listeners, emit, makeAgent, getRoute: () => route, cleanup: () => cleanup?.() }
}

function initWorkspace() {
  const ws = mkdtempSync(join(tmpdir(), 'ac-teamhost-'))
  git(ws, 'init', '-q')
  git(ws, 'config', 'user.email', 'test@example.com')
  git(ws, 'config', 'user.name', 'Test')
  mkdirSync(join(ws, 'src'))
  writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 1\n')
  git(ws, 'add', '.')
  git(ws, 'commit', '-q', '-m', 'init')
  return ws
}

async function install(mod, h, ws) {
  const supervisor = h.makeAgent('session-supervisor', '主控')
  h.agents.set(supervisor.id, supervisor)
  mod.apply(h.ctx)
  const callAs = async (agent, q) => {
    const reply = await h.commands.get('agentcoord').handler({ agent, rawInput: JSON.stringify(q), signal: new AbortController().signal })
    assert.equal(reply.kind, 'success', reply.text)
    return JSON.parse(reply.text)
  }
  const submit = async (agent, args) => {
    let concluded = false
    const result = await h.tools.get('agentcoord_submit').execute(args, {
      agent, signal: new AbortController().signal, concludeTurn: () => { concluded = true },
    })
    return { result, concluded }
  }
  return { supervisor, callAs, call: (q) => callAs(supervisor, q), submit }
}

test('team plan: DSH auto-provisions sessions, runs multi-role flow and completes', { timeout: 30000 }, async () => {
  const ws = initWorkspace()
  const h = makeHarness(ws)
  try {
    const mod = await import('../index.js?teamhost=' + PROFILE + 'a')
    const { call, submit } = await install(mod, h, ws)
    const plan = {
      requestId: 'team-host-v1', mode: 'provision',
      team: [{ key: 'dev', name: '开发', target: 1 }, { key: 'qa', name: 'QA', target: 1 }],
      limits: { maxWorkers: 2, maxInFlight: 2 },
      brief: { goal: '修改 a.js 并完成审核', acceptance: 'src/a.js 中 a 为 2，QA 审核通过' },
      tasks: [{
        key: 'change-a', title: '修改 a 为 2', goal: '把 src/a.js 中的 a 改为 2', acceptance: '文件内容为 export const a = 2',
        scopes: ['src/a.js'],
        stages: [{ role: 'dev', mode: 'work', output: 'git' }, { role: 'qa', mode: 'review' }],
      }],
    }
    let preview = await call({ action: 'team-plan', plan })
    assert.equal(preview.ok, true, JSON.stringify(preview))
    assert.equal(preview.valid, true)
    assert.ok(preview.planDigest)
    let view = await call({ action: 'team-apply', plan: preview.plan, planDigest: preview.planDigest, enqueue: true })
    assert.equal(view.ok, true, JSON.stringify(view))
    assert.equal(view.teams.length, 1)
    const teamId = view.teams[0].id

    await waitFor(() => h.agents.size >= 3, 8000)
    await waitFor(() => h.sent.length >= 1, 8000)
    assert.equal(h.createdOptions.length, 2)
    for (const opt of h.createdOptions) {
      assert.match(opt.sessionId, /^session-/)
      assert.equal(opt.agentOptions.provider, 'oai')
      assert.equal(opt.agentOptions.model, 'deepseek-v4.1-flash')
      assert.equal(opt.meta.cwd.toLowerCase(), realpathSync.native(ws).toLowerCase())
    }
    assert.equal(h.mountedPresets.length, 2, 'every created session is mounted with the live agent preset')
    view = await call({ action: 'view' })
    const team = view.teams.find((t) => t.id === teamId)
    assert.equal(team.slots.length, 2)
    assert.ok(team.slots.every((s) => s.state === 'ready'), JSON.stringify(team.slots))
    assert.ok(team.slots.every((s) => s.managed === true))
    const task = view.tasks[0]
    assert.equal(task.state, 'developing')
    assert.equal(task.lease.role, team.slots.find((s) => s.sessionId === task.lease.sessionId).roleId)
    const devId = task.lease.sessionId
    const dev = h.agents.get(devId)
    assert.ok(dev)
    assert.match(h.sent[0].message.content[0].text, /修改 a 为 2/)

    h.emit('session/event', { id: devId }, { type: 'turn/start', data: { turn: 1 } })
    writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 2\n')
    let out = await submit(dev, { taskId: task.id, kind: 'READY', summary: 'a 已改为 2' })
    assert.equal(out.result.ok, true, JSON.stringify(out.result))
    assert.equal(out.concluded, true)
    h.emit('session/event', { id: devId }, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })

    await waitFor(() => h.sent.length >= 2, 8000)
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'reviewing', JSON.stringify(view.tasks[0]))
    assert.equal(view.tasks[0].flow[0].role, team.slots.find((s) => s.sessionId === devId).roleId)
    const qaId = view.tasks[0].lease.sessionId
    assert.notEqual(qaId, devId, 'review is dispatched to an independent QA session')
    const qa = h.agents.get(qaId)
    assert.ok(qa)
    assert.match(h.sent[1].message.content[0].text, /QA/)
    assert.match(h.sent[1].message.content[0].text, /PASS/)

    h.emit('session/event', { id: qaId }, { type: 'turn/start', data: { turn: 2 } })
    out = await submit(qa, { taskId: task.id, kind: 'PASS', summary: 'a=2，验收通过' })
    assert.equal(out.result.ok, true, JSON.stringify(out.result))
    h.emit('session/event', { id: qaId }, { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
    view = await call({ action: 'view' })
    assert.equal(view.tasks[0].state, 'completed')
    assert.equal(view.tasks[0].lease, null)
    assert.equal(view.teams.find((t) => t.id === teamId).status, 'completed')
    assert.ok(view.tasks[0].deliveries.length >= 1)
    assert.ok(view.tasks[0].reviews.length >= 1)
  } finally {
    try { h.cleanup() } catch { /* ignore */ }
    try { rmSync(join(homedir(), '.agentcoord', 'v2', PROFILE), { recursive: true, force: true }) } catch { /* ignore */ }
    rmSync(ws, { recursive: true, force: true })
  }
})

test('host delivery drift: changing accepted files before review invalidates the delivery and never wakes reviewer', { timeout: 30000 }, async () => {
  const ws = initWorkspace()
  const h = makeHarness(ws)
  try {
    const mod = await import('../index.js?teamhost=' + PROFILE + 'b')
    const { callAs, call, submit } = await install(mod, h, ws)
    const dev = h.makeAgent('session-drift-dev', '开发')
    const reviewer = h.makeAgent('session-drift-reviewer', '审核')
    h.agents.set(dev.id, dev)
    h.agents.set(reviewer.id, reviewer)
    let view = await call({ action: 'view' })
    view = await call({ action: 'setup', revision: view.revision, developerSessionId: dev.id, reviewerSessionId: reviewer.id })
    assert.equal(view.ok, true, JSON.stringify(view))
    view = await call({ action: 'task-add', revision: view.revision, title: '漂移测试', prompt: '把 a 改为 2', writeScopes: ['src'] })
    const taskId = view.tasks[0].id
    view = await call({ action: 'task-queue', revision: view.revision, taskId })
    await waitFor(() => h.sent.length >= 1)
    h.emit('session/event', { id: dev.id }, { type: 'turn/start', data: { turn: 1 } })
    writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 2\n')
    let out = await submit(dev, { taskId, kind: 'READY', summary: '改为 2' })
    assert.equal(out.result.ok, true, JSON.stringify(out.result))
    // Someone else changes the file after READY was accepted but before review dispatch.
    writeFileSync(join(ws, 'src', 'a.js'), 'export const a = 3\n')
    h.emit('session/event', { id: dev.id }, { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })

    // Poll via the slash command until the drift is recorded and the task returns to the developer for rework.
    const deadline = Date.now() + 8000
    let drifted = null
    while (Date.now() < deadline) {
      const v = await call({ action: 'view' })
      const t = v.tasks.find((x) => x.id === taskId)
      if (t && t.deliveryStale === true && t.state === 'revising') { drifted = { v, t }; break }
      await sleep(30)
    }
    assert.ok(drifted, 'task should record delivery drift and be re-dispatched to the developer')
    const { v, t } = drifted
    assert.equal(t.lease && t.lease.sessionId, dev.id, 'only the developer is woken for rework')
    assert.ok(h.sent.every((s) => s.from !== reviewer.id), 'reviewer must never be woken with a drifted delivery')
    assert.equal(h.sent.filter((s) => s.from === dev.id).length, 2, 'developer gets a rework prompt')
    assert.match(t.feedback, /交付内容在审核前已发生变化/)
    assert.ok(v.events.some((e) => e.kind === 'delivery-drift'))
    assert.ok(v.tasks.find((x) => x.id === taskId).deliveryDrift)
  } finally {
    try { h.cleanup() } catch { /* ignore */ }
    try { rmSync(join(homedir(), '.agentcoord', 'v2', PROFILE), { recursive: true, force: true }) } catch { /* ignore */ }
    rmSync(ws, { recursive: true, force: true })
  }
})
