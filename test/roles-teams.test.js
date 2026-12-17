import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine, defaultBoard, normalizeBoard, ensurePresetRoles, ROLE_PRESETS, PRESET_VERSION } from '../lib/engine.js'
import { planTeam } from '../lib/team-plan.js'

class FakeRuntime {
  constructor() {
    this.sessions = new Map([
      ['dev-session', { id: 'dev-session', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } }],
      ['rev-session', { id: 'rev-session', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } }],
    ])
    this.sent = []
  }
  getSession(id) { return this.sessions.get(id) || null }
  snapshotWorkspace() { return { fake: true } }
  send(sessionId, message) {
    this.sent.push({ sessionId, message })
    return { status: 'sent' }
  }
  async validateDelivery() {
    return { ok: true, changedFiles: [], tests: null, head: 'abc', digest: 'd1', outputType: 'report' }
  }
}

function planOf(extra = {}) {
  return {
    requestId: 'job-desc-team-1',
    name: '纯岗位说明团队',
    mode: 'provision',
    controller: { responsibility: '主控' },
    team: [{ key: 'maker', name: '实施工程师', target: 2, description: '负责落地实现并提交可验证说明。' }],
    limits: { maxWorkers: 2, maxInFlight: 2 },
    brief: { goal: '做一件事', acceptance: '给出真实结果' },
    tasks: [{
      key: 'make', title: '任务一', goal: '做一件事', acceptance: '给出真实结果',
      stages: [{ role: 'maker', mode: 'work', output: 'report' }],
    }],
    ...extra,
  }
}

test('planTeam accepts optional岗位描述 in team entries and rejects invalid description types', () => {
  const ok = planTeam(planOf())
  assert.equal(ok.ok, true, JSON.stringify(ok.errors))
  assert.equal(ok.plan.team[0].description, '负责落地实现并提交可验证说明。')
  assert.equal(planTeam(ok.plan).ok, true, 'normalized plan is a fixed point')
  assert.equal(planTeam(ok.plan).digest, ok.digest)
  const bad = planTeam(planOf({ team: [{ key: 'maker', name: '实施工程师', target: 2, description: 123 }] }))
  assert.equal(bad.ok, false)
  assert.ok(bad.errors.some((e) => e.code === 'invalid-role-description' && e.path === 'team[0].description'))
  const tooLong = planTeam(planOf({ team: [{ key: 'maker', name: '实施工程师', target: 2, description: 'x'.repeat(2001) }] }))
  assert.equal(tooLong.ok, false)
  assert.ok(tooLong.errors.some((e) => e.code === 'role-description-too-long'))
  const omitted = planTeam(planOf({ team: [{ key: 'maker', name: '实施工程师', target: 2 }] }))
  assert.equal(omitted.ok, true)
  assert.equal(Object.hasOwn(omitted.plan.team[0], 'description'), false)
})

test('roles hold job descriptions only; a new team owns fresh managed sessions even when legacy role sessions exist', async () => {
  const runtime = new FakeRuntime()
  let t = 1_000_000
  const engine = new Engine({ board: defaultBoard('C:/ws', t), now: () => t, runtime, persist: () => {} })
  assert.match(engine.board.roles.developer.description, /实现/)
  const pm = engine.addRole('产品运营经理', t, '负责需求分析与验收标准。')
  assert.equal(engine.board.roles[pm.id].description, '负责需求分析与验收标准。')
  engine.updateRole(pm.id, { name: '产品运营负责人', description: '负责产品范围与验收标准。' }, t)
  assert.equal(engine.board.roles[pm.id].name, '产品运营负责人')
  assert.equal(engine.board.roles[pm.id].description, '负责产品范围与验收标准。')
  assert.throws(() => engine.updateRole(pm.id, { description: 7 }, t), { code: 'invalid-role-description' })

  // Legacy direct-task bindings are preserved for old tasks, but a new team must not reuse them.
  engine.configure({
    roles: [
      { id: 'developer', name: '开发', description: '负责写代码。', sessions: ['dev-session'] },
      { id: 'reviewer', name: '审核', description: '负责审查代码。', sessions: ['rev-session'] },
    ],
  }, t)
  assert.equal(engine.board.roles.developer.description, '负责写代码。')

  const applied = engine.applyTeam(planOf(), { enqueue: true }, t)
  assert.equal(applied.slots.length, 2)
  const role = Object.values(engine.board.roles).find((r) => r.name === '实施工程师')
  assert.ok(role)
  assert.equal(role.description, '负责落地实现并提交可验证说明。')
  assert.deepEqual(role.sessions, [], 'team members are not registered on the role')
  assert.deepEqual(engine.board.roles.developer.sessions, ['dev-session'])
  const slots = Object.values(engine.board.slots)
  assert.equal(new Set(slots.map((s) => s.sessionId)).size, 2)
  assert.ok(slots.every((s) => s.sessionId !== 'dev-session' && s.sessionId !== 'rev-session'))

  for (const [i, slot] of slots.entries()) {
    runtime.sessions.set(slot.sessionId, { id: slot.sessionId, title: '实施 #' + (i + 1), status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
    engine.markSlotCreating(slot.key, t)
    engine.markSlotReady(slot.key, { title: '实施 #' + (i + 1) }, t)
  }
  assert.deepEqual(engine.board.roles[role.id].sessions, [], 'marking a slot ready does not bind it to the role')
  assert.equal(engine.roleHasSession(role.id, slots[0].sessionId), true)
  assert.equal(engine.roleHasSession('developer', slots[0].sessionId), false)

  await engine.tick(t)
  assert.equal(runtime.sent.length, 1)
  assert.ok(slots.some((s) => s.sessionId === runtime.sent[0].sessionId), 'task is dispatched only to the team role slot')
  assert.notEqual(runtime.sent[0].sessionId, 'dev-session')
  assert.match(runtime.sent[0].message.text, /岗位职责（实施工程师）：负责落地实现并提交可验证说明。/)
})

test('normalizeBoard preserves role descriptions and fills builtin duty text for legacy boards', () => {
  const board = normalizeBoard({ version: 2, workspace: 'C:/ws', roles: { developer: { name: '开发', sessions: [] }, reviewer: { name: '审核', description: '老描述', sessions: [] } }, tasks: [], events: [] })
  assert.match(board.roles.developer.description, /实现/)
  assert.equal(board.roles.reviewer.description, '老描述')
})

test('default role presets cover a cross-functional product team as descriptions only', () => {
  const board = defaultBoard('C:/ws', 1)
  assert.equal(board.presetVersion, PRESET_VERSION)
  assert.ok(ROLE_PRESETS.length >= 8)
  for (const preset of ROLE_PRESETS) {
    const role = board.roles[preset.id]
    assert.ok(role, 'preset exists: ' + preset.id)
    assert.equal(role.description, preset.description)
    assert.ok(role.description.length >= 50)
    assert.deepEqual(role.sessions, [])
  }
  assert.ok(ROLE_PRESETS.some((r) => r.name === '产品负责人'))
  assert.ok(ROLE_PRESETS.some((r) => r.name === '测试工程师'))
  assert.ok(ROLE_PRESETS.some((r) => r.name === '技术负责人'))
})

test('ensurePresetRoles is additive, one-time, and never overwrites a custom role', () => {
  const board = normalizeBoard({
    version: 2, workspace: 'C:/ws',
    roles: { developer: { name: '开发', description: '自定义开发说明', sessions: ['dev-session'] }, reviewer: { name: '审核', description: '自定义审核说明', sessions: [] } },
    tasks: [], events: [],
  })
  const before = Object.keys(board.roles).sort()
  assert.deepEqual(before, ['developer', 'reviewer'])
  assert.equal(ensurePresetRoles(board), true)
  assert.equal(board.presetVersion, PRESET_VERSION)
  assert.equal(board.roles.developer.description, '自定义开发说明')
  assert.deepEqual(board.roles.developer.sessions, ['dev-session'])
  assert.ok(board.roles['product-owner'] && board.roles['qa-engineer'])
  assert.equal(ensurePresetRoles(board), false)
  const after = Object.keys(board.roles).length
  assert.equal(ensurePresetRoles(board), false)
  assert.equal(Object.keys(board.roles).length, after)
})

test('updateTeam edits metadata and roster; completed team only allows metadata; deleteTeam archives finished tasks safely', () => {
  const runtime = new FakeRuntime()
  const t = 2_000_000
  const board = defaultBoard('C:/ws', t)
  const engine = new Engine({ board, now: () => t, runtime, persist: () => {} })
  const applied = engine.applyTeam(planOf({ requestId: 'edit-team-1', mode: 'lazy' }), {}, t)
  const teamId = applied.id
  const maker = Object.values(engine.board.roles).find((r) => r.name === '实施工程师')
  const task = engine.board.tasks[0]
  assert.equal(engine.teamSlots(engine.board.teams[teamId]).length, 2)

  const renamed = engine.updateTeam(teamId, { name: '改名团队', brief: { goal: '新目标', acceptance: '新验收' } }, t)
  assert.equal(renamed.name, '改名团队')
  assert.equal(renamed.brief.goal, '新目标')
  assert.equal(renamed.brief.acceptance, '新验收')
  assert.throws(() => engine.updateTeam(teamId, { name: '' }, t), { code: 'team-name-required' })
  assert.throws(() => engine.updateTeam(teamId, { roster: [] }, t), { code: 'team-roles-required' })

  const raised = engine.updateTeam(teamId, { roster: [{ roleId: maker.id, target: 3 }, { roleId: 'developer', target: 1 }] }, t)
  assert.equal(raised.roles.length, 2)
  assert.equal(raised.roles.find((r) => r.roleId === maker.id).target, 3)
  assert.equal(raised.roles.find((r) => r.roleId === 'developer').target, 1)
  assert.equal(engine.teamSlots(engine.board.teams[teamId]).length, 4)

  const slots = engine.teamSlots(engine.board.teams[teamId])
  const first = slots.find((s) => s.roleId === maker.id)
  runtime.sessions.set(first.sessionId, { id: first.sessionId, status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
  engine.markSlotCreating(first.key, t)
  engine.markSlotReady(first.key, { title: '实施' }, t)
  task.lease = { sessionId: first.sessionId, role: maker.id, purpose: 'develop' }
  assert.throws(() => engine.updateTeam(teamId, { roster: [{ roleId: maker.id, target: 1 }] }, t), { code: 'team-busy' })
  task.lease = null
  task.state = 'cancelled'

  const reduced = engine.updateTeam(teamId, { roster: [{ roleId: maker.id, target: 1 }] }, t)
  assert.equal(reduced.roles.length, 1)
  assert.equal(engine.teamSlots(engine.board.teams[teamId]).length, 1)
  assert.deepEqual(Object.values(engine.board.slots).map((s) => s.roleId), [maker.id])

  task.state = 'completed'
  task.completedAt = t
  const regrown = engine.updateTeam(teamId, { roster: [{ roleId: maker.id, target: 2 }] }, t)
  assert.equal(regrown.roles[0].target, 2)
  assert.equal(engine.teamSlots(engine.board.teams[teamId]).length, 2)
  assert.equal(engine.updateTeam(teamId, { name: '已完成可改名' }, t).name, '已完成可改名')
  const deleted = engine.deleteTeam(teamId, t)
  assert.equal(deleted.deleted, true)
  assert.equal(engine.board.teams[teamId], undefined)
  assert.equal(Object.values(engine.board.slots).filter((s) => s.teamId === teamId).length, 0)
  assert.ok(task.archivedAt)
  assert.equal(task.state, 'completed')
})
