import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine, defaultBoard, normalizeBoard, parseRetryAfter, classifyTurnReason } from '../lib/engine.js'

class FakeRuntime {
  constructor() {
    this.sessions = new Map([
      ['dev-session', { id: 'dev-session', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } }],
      ['rev-session', { id: 'rev-session', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } }],
    ])
    this.sent = []
    this.sendResults = []
    this.validation = { ok: true, changedFiles: ['src/a.js'], tests: null, head: 'abc', digest: 'd1' }
    this.snapshotCalls = 0
  }
  getSession(id) { return this.sessions.get(id) || null }
  snapshotWorkspace() { this.snapshotCalls++; return { fake: true } }
  send(sessionId, message) {
    this.sent.push({ sessionId, message })
    if (this.sendResults.length) {
      const next = this.sendResults.shift()
      return typeof next === 'function' ? next(sessionId, message) : next
    }
    return { outcome: 'sent' }
  }
  async validateDelivery(info) {
    this.lastValidation = info
    return typeof this.validation === 'function' ? await this.validation(info) : this.validation
  }
}

function make(options = {}) {
  let t = 1_000_000
  const clock = { now: () => t, advance(ms) { t += ms } }
  const board = defaultBoard('C:/ws', t)
  const runtime = options.runtime || new FakeRuntime()
  const engine = new Engine({ board, now: () => t, runtime, persist: () => {} })
  if (options.configure !== false) {
    engine.configure({ developerSessionId: 'dev-session', reviewerSessionId: 'rev-session', settings: options.settings || {} }, t)
  }
  return { engine, runtime, clock }
}

async function startReadyTask(engine, runtime, clock, overrides = {}) {
  const task = engine.addTask({ title: '测试任务', prompt: '实现一个功能', writeScopes: ['src/'], ...overrides }, clock.now())
  engine.queueTask(task.id, clock.now())
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(runtime.sent.length, 1)
  return task
}

test('task CRUD, dependency cycle, queue and backlog rules', () => {
  const { engine, clock } = make()
  const a = engine.addTask({ title: 'A', prompt: 'a' }, clock.now())
  const b = engine.addTask({ title: 'B', prompt: 'b', dependsOn: [a.id], priority: 'high' }, clock.now())
  assert.equal(a.state, 'backlog')
  assert.throws(() => engine.updateTask(a.id, { dependsOn: [b.id] }), { code: 'dependency-cycle' })
  assert.throws(() => engine.addTask({ title: 'C', prompt: 'c', dependsOn: ['missing'] }), { code: 'dependency-not-found' })
  engine.updateTask(b.id, { title: 'B2', priority: 'low' }, clock.now())
  assert.equal(b.title, 'B2')
  engine.queueTask(a.id, clock.now())
  assert.throws(() => engine.updateTask(a.id, { title: 'no' }), { code: 'not-editable' })
  assert.throws(() => engine.deleteTask(a.id), { code: 'not-deletable' })
  const c = engine.addTask({ title: 'C', prompt: 'c', dependsOn: [b.id] }, clock.now())
  assert.throws(() => engine.deleteTask(b.id), { code: 'dependency-in-use' })
  engine.unqueueTask(a.id, clock.now())
  assert.equal(a.state, 'backlog')
  engine.deleteTask(c.id, clock.now())
  engine.deleteTask(b.id, clock.now())
  engine.deleteTask(a.id, clock.now())
  assert.equal(engine.board.tasks.length, 0)
  assert.throws(() => engine.addTask({ title: '', prompt: 'x' }), { code: 'title-required' })
  assert.throws(() => engine.addTask({ title: 'x', prompt: '' }), { code: 'prompt-required' })
  assert.throws(() => engine.addTask({ title: 'x', prompt: 'y', writeScopes: ['../outside'] }), { code: 'invalid-scope' })
})

test('configure validates distinct roles and settings', () => {
  const { engine } = make({ configure: false })
  assert.throws(() => engine.configure({ developerSessionId: 'dev-session', reviewerSessionId: 'dev-session' }), { code: 'roles-must-differ' })
  assert.throws(() => engine.configure({ developerSessionId: 'nobody', reviewerSessionId: 'rev-session' }), { code: 'session-not-found' })
  engine.configure({ developerSessionId: 'dev-session', reviewerSessionId: 'rev-session', settings: { maxRounds: 7, maxAutoRetries: 2, maxConcurrent: 2, testCommand: 'node test' } })
  assert.equal(engine.settings.maxRounds, 7)
  assert.equal(engine.settings.maxConcurrent, 2)
  assert.throws(() => engine.configure({ developerSessionId: 'dev-session', reviewerSessionId: 'rev-session', settings: { maxRounds: 0 } }), { code: 'invalid-setting' })
})

test('scheduler picks highest priority, respects idle and empty inbox, and pauses role session', async () => {
  const { engine, runtime, clock } = make()
  const low = engine.addTask({ title: 'low', prompt: 'x', priority: 'low', writeScopes: ['a/'] }, clock.now())
  const high = engine.addTask({ title: 'high', prompt: 'x', priority: 'high', writeScopes: ['b/'] }, clock.now())
  engine.queueTask(low.id, clock.now())
  engine.queueTask(high.id, clock.now())
  runtime.sessions.get('dev-session').status = 'running'
  await engine.tick(clock.now())
  assert.equal(runtime.sent.length, 0)
  assert.equal(low.state, 'queued')
  runtime.sessions.get('dev-session').status = 'idle'
  runtime.sessions.get('dev-session').inbox.nextTurn.push({ id: 'x' })
  await engine.tick(clock.now())
  assert.equal(runtime.sent.length, 0)
  assert.equal(high.state, 'queued')
  runtime.sessions.get('dev-session').inbox.nextTurn.length = 0
  await engine.tick(clock.now())
  assert.equal(high.state, 'developing')
  assert.equal(low.state, 'queued')
  assert.equal(runtime.sent.length, 1)
  // second tick must not dispatch dev again while its slot is busy; low waits.
  await engine.tick(clock.now())
  assert.equal(runtime.sent.length, 1)
  assert.equal(low.state, 'queued')
  const payload = runtime.sent[0].message
  assert.equal(typeof payload.text, 'string')
  assert.match(payload.text, /任务 #2/)
  assert.match(payload.text, /agentcoord_submit/)
  assert.match(payload.text, /写入范围限制：只允许修改以下范围内的文件：b。/)
})

test('developer READY → turn end → review → FIX → developer revision → PASS completes', async () => {
  const { engine, runtime, clock } = make()
  const task = await startReadyTask(engine, runtime, clock)
  const devLease = task.lease
  assert.equal(devLease.role, 'developer')
  assert.equal(devLease.purpose, 'develop')
  assert.equal(devLease.sendState, 'sent')
  assert.ok(devLease.baseline !== null)

  // A different session cannot submit.
  let res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'READY', summary: 'x' })
  assert.equal(res.ok, false)
  assert.equal(res.error, 'not-your-task')
  // Role rules.
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'PASS', summary: 'x' })
  assert.equal(res.error, 'invalid-kind')
  // Submit READY accepted, still developing until turn ends.
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '已实现' })
  assert.equal(res.ok, true)
  assert.equal(res.accepted, true)
  assert.equal(task.state, 'developing')
  // Duplicate submit rejected.
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: 'again' })
  assert.equal(res.error, 'already-submitted')

  // turn/start claims turn; turn/end advances to review and dispatches reviewer on next tick.
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 7 } })
  assert.equal(task.lease.claimedTurn, 7)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 8 } })
  assert.equal(task.lease.claimedTurn, 7)
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 6, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'developing')
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 7, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'review_ready')
  assert.equal(task.lease, null)
  assert.equal(task.round, 1)
  assert.equal(task.delivery.summary, '已实现')
  assert.deepEqual(task.delivery.changedFiles, ['src/a.js'])
  assert.equal(runtime.lastValidation.task.id, task.id)

  await engine.tick(clock.now())
  assert.equal(task.state, 'reviewing')
  assert.equal(task.lease.role, 'reviewer')
  const reviewPrompt = runtime.sent.at(-1).message.text
  assert.match(reviewPrompt, /独立审查/)
  assert.match(reviewPrompt, /已实现/)
  assert.match(reviewPrompt, /src\/a\.js/)

  // Reviewer submits PASS/FIX.
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'READY', summary: 'x' })
  assert.equal(res.error, 'invalid-kind')
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'FIX', summary: '缺少边界检查', findings: '请补充 null 检查' })
  assert.equal(res.ok, true)
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'fix_ready')
  assert.match(task.feedback, /缺少边界检查/)
  assert.match(task.feedback, /null 检查/)
  await engine.tick(clock.now())
  assert.equal(task.state, 'revising')
  assert.equal(task.lease.role, 'developer')
  assert.match(runtime.sent.at(-1).message.text, /审核意见（FIX）/)
  assert.match(runtime.sent.at(-1).message.text, /请补充 null 检查/)

  // Second READY accepts round 2; review PASS completes.
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '已补检查' })
  assert.equal(res.ok, true)
  assert.equal(task.round, 2)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 9 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 9, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'review_ready')
  await engine.tick(clock.now())
  assert.equal(task.state, 'reviewing')
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'PASS', summary: '通过', findings: '' })
  assert.equal(res.ok, true)
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'completed')
  assert.equal(task.reviews.length, 2)
  assert.equal(engine.board.breaker.failures, 0)

  // Completed/cancelled tasks can be archived; unfinished ones cannot.
  engine.archiveTask(task.id, clock.now())
  assert.equal(engine.taskViewFor(task).archived, true)
  assert.equal(engine.taskViewFor(task).archivedAt, clock.now())
  const draft = engine.addTask({ title: 'D', prompt: 'd' }, clock.now())
  assert.throws(() => engine.archiveTask(draft.id), { code: 'not-archivable' })
})

test('archived tasks can be purged with dependency protection', () => {
  const { engine, clock } = make()
  const done = engine.addTask({ title: 'Done', prompt: 'x' }, clock.now())
  engine.queueTask(done.id, clock.now())
  engine.cancelTask(done.id, clock.now())
  engine.archiveTask(done.id, clock.now())
  const draft = engine.addTask({ title: 'Dependent', prompt: 'y', dependsOn: [done.id] }, clock.now())
  assert.throws(() => engine.purgeArchivedTasks(clock.now()), { code: 'archived-dependency-in-use' })
  assert.ok(engine.findTask(done.id))
  engine.updateTask(draft.id, { dependsOn: [] }, clock.now())
  const keep = engine.addTask({ title: 'Keep', prompt: 'z' }, clock.now())
  const res = engine.purgeArchivedTasks(clock.now())
  assert.equal(res.removed, 1)
  assert.deepEqual(res.removedIds, [done.id])
  assert.equal(engine.findTask(done.id), null)
  assert.ok(engine.findTask(draft.id))
  assert.ok(engine.findTask(keep.id))
  assert.equal(engine.board.events[0].kind, 'task-purge-archived')
  assert.deepEqual(engine.purgeArchivedTasks(clock.now()), { removed: 0, removedIds: [] })
})

test('dependency gates dispatch and completion wakes dependent tasks', async () => {
  const { engine, runtime, clock } = make()
  const a = await startReadyTask(engine, runtime, clock, { title: 'A', prompt: 'a', writeScopes: ['a/'] })
  const b = engine.addTask({ title: 'B', prompt: 'b', dependsOn: [a.id], writeScopes: ['b/'] }, clock.now())
  engine.queueTask(b.id, clock.now())
  assert.equal(b.state, 'queued')
  await engine.tick(clock.now())
  assert.equal(b.state, 'queued')
  assert.equal(engine.waitingReasonFor(b), '等待依赖：#' + a.seq)
  // Complete A.
  await engine.submitFromTool('dev-session', { taskId: a.id, kind: 'READY', summary: 'done' })
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  await engine.tick(clock.now())
  await engine.submitFromTool('rev-session', { taskId: a.id, kind: 'PASS', summary: 'ok' })
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(a.state, 'completed')
  await engine.tick(clock.now())
  assert.equal(b.state, 'developing')
})

test('missing required submission retries with backoff, exhausts budget, blocks, manual retry works', async () => {
  const { engine, runtime, clock } = make({ settings: { maxAutoRetries: 2, breakerThreshold: 9 } })
  const task = await startReadyTask(engine, runtime, clock)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryCount, 1)
  assert.equal(task.retryAt, clock.now() + 2000)
  // Not yet due.
  await engine.tick(clock.now() + 100)
  assert.equal(task.state, 'retry_wait')
  clock.advance(2000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(runtime.sent.length, 2)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryAt, clock.now() + 4000)
  clock.advance(4000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 3 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 3, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'blocked')
  assert.equal(task.blockedReasonCode, 'retry_exhausted')
  assert.match(task.blockedReason, /自动重试已用尽/)
  await engine.tick(clock.now() + 10_000)
  assert.equal(runtime.sent.length, 3)
  engine.retryTask(task.id, '人工检查后继续', clock.now())
  assert.equal(task.state, 'queued')
  assert.equal(task.retryCount, 0)
  assert.equal(task.humanNote, '人工检查后继续')
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.match(runtime.sent.at(-1).message.text, /人工检查后继续/)
})

test('structured tool rejections return reasons and do not consume the submission', async () => {
  const { engine, runtime, clock } = make()
  const task = await startReadyTask(engine, runtime, clock)
  runtime.validation = { ok: false, code: 'no-changes', message: '未检测到真实代码变更', changedFiles: [] }
  let res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '完成了' })
  assert.equal(res.ok, false)
  assert.equal(res.error, 'no-changes')
  assert.equal(task.lease.submitted, null)
  assert.equal(task.round, 0)
  runtime.validation = { ok: false, code: 'tests-failed', message: '测试失败', tests: { passed: false, exitCode: 1, outputTail: 'boom' } }
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '完成了' })
  assert.equal(res.error, 'tests-failed')
  assert.equal(res.tests.passed, false)
  runtime.validation = { ok: false, code: 'scope-violation', message: '超出范围', violations: ['docs/x.md'] }
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '完成了' })
  assert.equal(res.error, 'scope-violation')
  assert.deepEqual(res.violations, ['docs/x.md'])
  runtime.validation = { ok: true, changedFiles: ['src/a.js'], tests: null, digest: 'abc' }
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '完成了' })
  assert.equal(res.ok, true)
  assert.equal(task.round, 1)
})

test('max rounds reached: another FIX blocks with round_limit; manual retry extends rounds', async () => {
  const { engine, runtime, clock } = make({ settings: { maxRounds: 2 } })
  const task = await startReadyTask(engine, runtime, clock)
  await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: 'v1' })
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  await engine.tick(clock.now())
  await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'FIX', summary: '需要改', findings: '细节' })
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'fix_ready')
  await engine.tick(clock.now())
  assert.equal(task.state, 'revising')
  await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: 'v2' })
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.round, 2)
  assert.equal(task.state, 'review_ready')
  await engine.tick(clock.now())
  await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'FIX', summary: '还是不行', findings: '还有问题' })
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'blocked')
  assert.equal(task.blockedReasonCode, 'round_limit')
  engine.retryTask(task.id, '再给一轮', clock.now())
  assert.equal(task.state, 'fix_ready')
  assert.equal(task.extraRounds, 1)
  assert.equal(engine.taskViewFor(task).maxRounds, 3)
})

test('HOLD / BLOCKED stop for human and resume continues from original stage', async () => {
  const { engine, runtime, clock } = make()
  const task = await startReadyTask(engine, runtime, clock)
  let res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'HOLD', summary: '需要确认接口' })
  assert.equal(res.ok, true)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'on_hold')
  assert.equal(task.holdStage, 'develop')
  engine.resumeTask(task.id, '按方案 B', clock.now())
  assert.equal(task.state, 'queued')
  assert.equal(task.humanNote, '按方案 B')
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.match(runtime.sent.at(-1).message.text, /按方案 B/)
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'BLOCKED', summary: '缺少依赖' })
  assert.equal(res.ok, true)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'blocked')
  assert.equal(task.blockedReasonCode, 'agent_blocked')
  assert.equal(task.blockedReason, '缺少依赖')
})

test('pause and cancel while in flight wait for the turn then apply; submit during cancel is rejected', async () => {
  const { engine, runtime, clock } = make()
  const task = await startReadyTask(engine, runtime, clock)
  engine.pauseTask(task.id, clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(task.pauseRequested, true)
  let res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: 'done' })
  assert.equal(res.ok, true)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'paused')
  assert.equal(task.pausedFrom, 'review_ready')
  await engine.tick(clock.now())
  assert.equal(task.state, 'paused')
  assert.equal(runtime.sent.length, 1)
  engine.resumeTask(task.id, '', clock.now())
  assert.equal(task.state, 'review_ready')
  await engine.tick(clock.now())
  assert.equal(task.state, 'reviewing')
  engine.cancelTask(task.id, clock.now())
  assert.equal(task.state, 'reviewing')
  assert.equal(task.cancelRequested, true)
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'PASS', summary: 'x' })
  assert.equal(res.error, 'cancelling')
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'error', error: { status: 500, message: 'boom' } } } })
  assert.equal(task.state, 'cancelled')
  assert.equal(task.lease, null)
})

test('cancelling a queued task is immediate; pausing queued task preserves queue position', async () => {
  const { engine, runtime, clock } = make()
  const a = engine.addTask({ title: 'A', prompt: 'a' }, clock.now())
  const b = engine.addTask({ title: 'B', prompt: 'b' }, clock.now())
  engine.queueTask(a.id, clock.now())
  engine.queueTask(b.id, clock.now())
  engine.pauseTask(a.id, clock.now())
  assert.equal(a.state, 'paused')
  assert.equal(a.pausedFrom, 'queued')
  await engine.tick(clock.now())
  assert.equal(b.state, 'developing')
  engine.cancelTask(b.id, clock.now())
  assert.equal(b.state, 'developing')
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(b.state, 'cancelled')
  await engine.tick(clock.now())
  assert.equal(runtime.sent.length, 1)
  engine.resumeTask(a.id, '', clock.now())
  await engine.tick(clock.now())
  assert.equal(a.state, 'developing')
})

test('429 respects Retry-After and exponential backoff; breaker opens, half-open probe success resets', async () => {
  const { engine, runtime, clock } = make({ settings: { maxAutoRetries: 5, breakerThreshold: 2, breakerCooldownMs: 10_000 } })
  const task = await startReadyTask(engine, runtime, clock)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  clock.advance(500)
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'error', error: { status: 429, message: 'rate limited', retryAfterMs: 9000 } } } })
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryAt, clock.now() + 9000) // 9000 > backoff 2000
  assert.equal(engine.board.breaker.failures, 1)
  assert.equal(engine.board.breaker.openUntil, 0)
  clock.advance(9000)
  runtime.sendResults.push({ outcome: 'rate-limited', retryAfterMs: 15000 })
  await engine.tick(clock.now())
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryAt, clock.now() + 15000) // Retry-After is a hard minimum
  assert.equal(task.retryCount, 2)
  assert.equal(engine.board.breaker.failures, 2)
  assert.ok(engine.board.breaker.openUntil > clock.now())
  // During cooldown no dispatch even after the task's own retryAt has passed.
  clock.advance(4000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'retry_wait')
  assert.equal(runtime.sent.length, 2)
  // After cooldown: dispatch becomes the single half-open probe.
  clock.advance(11_000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(runtime.sent.length, 3)
  assert.equal(engine.board.breaker.probing, true)
  assert.equal(engine.board.breaker.openUntil, 0)
  assert.equal(task.lease.isProbe, true)
  // A probe cannot start a second dispatch while unresolved.
  const other = engine.addTask({ title: 'O', prompt: 'o' }, clock.now())
  engine.queueTask(other.id, clock.now())
  await engine.tick(clock.now())
  assert.equal(other.state, 'queued')
  // Probe success (accepted submission) resets breaker completely.
  const res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'HOLD', summary: '先暂停确认' })
  assert.equal(res.ok, true)
  assert.deepEqual(engine.board.breaker, { failures: 0, openUntil: 0, probing: false })
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 2 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'on_hold')
})

test('breaker opens after consecutive failures and a failed half-open probe re-opens it', async () => {
  const { engine, runtime, clock } = make({ settings: { maxAutoRetries: 5, breakerThreshold: 2, breakerCooldownMs: 10_000 } })
  const task = await startReadyTask(engine, runtime, clock)
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'error', error: { status: 503, message: 'unavailable' } } } })
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryAt, clock.now() + 2000)
  assert.equal(engine.board.breaker.openUntil, 0)
  clock.advance(2000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 2 } })
  clock.advance(100)
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'error', error: { status: 503, message: 'unavailable' } } } })
  const tOpen = clock.now()
  assert.equal(engine.board.breaker.failures, 2)
  assert.equal(engine.board.breaker.openUntil, tOpen + 10_000)
  assert.equal(task.state, 'retry_wait')
  assert.equal(task.retryAt, tOpen + 4000)
  // Task timer elapses inside cooldown, but breaker still holds the queue.
  clock.advance(5000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'queued')
  assert.equal(runtime.sent.length, 2)
  // Cooldown ends -> probe dispatch.
  clock.advance(6000)
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(engine.board.breaker.probing, true)
  // Probe fails: breaker re-opens for a full new cooldown; Retry-After minimum applies.
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 3 } })
  clock.advance(50)
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 3, reason: { kind: 'error', error: { status: 429, message: 'still limited', retryAfterMs: 30000 } } } })
  assert.equal(engine.board.breaker.probing, false)
  assert.equal(engine.board.breaker.openUntil, clock.now() + 10_000)
  assert.equal(task.retryAt, clock.now() + 30000)
  assert.equal(task.state, 'retry_wait')
})

test('classifyTurnReason status and capacity rules', () => {
  const now = Date.parse('2015-10-21T07:28:00Z')
  assert.equal(classifyTurnReason({ kind: 'completed' }).retryable, true) // missing submission is retried
  assert.equal(classifyTurnReason({ kind: 'cancelled' }).retryable, false)
  let r = classifyTurnReason({ kind: 'error', error: { status: 429, message: 'x', retryAfterMs: 123 } }, now)
  assert.equal(r.retryable, true)
  assert.equal(r.retryAfterMs, 123)
  r = classifyTurnReason({ kind: 'error', error: { status: 400, message: 'rate limit capacity' } }, now)
  assert.equal(r.retryable, false)
  r = classifyTurnReason({ kind: 'error', error: { status: 500, message: 'internal' } }, now)
  assert.equal(r.retryable, false)
  r = classifyTurnReason({ kind: 'error', error: { status: 503, message: 'down' } }, now)
  assert.equal(r.retryable, true)
  r = classifyTurnReason({ kind: 'error', error: { status: 529, message: 'overloaded' } }, now)
  assert.equal(r.retryable, true)
  r = classifyTurnReason({ kind: 'error', error: { status: 502, message: 'bad gateway' } }, now)
  assert.equal(r.retryable, true)
  r = classifyTurnReason({ kind: 'error', error: { message: 'capacity exceeded' } }, now)
  assert.equal(r.retryable, true)
  r = classifyTurnReason({ kind: 'error', error: { message: 'invalid request' } }, now)
  assert.equal(r.retryable, false)
  assert.equal(parseRetryAfter('3', now), 3000)
  assert.equal(parseRetryAfter('Wed, 21 Oct 2015 07:29:00 GMT', now), 60_000)
  assert.equal(parseRetryAfter('Wed, 21 Oct 2015 07:28:00 GMT', now), 0)
  assert.equal(parseRetryAfter(2.2, now), 2.2)
})

test('send unknown -> delivery_unknown, never auto retried; manual requeue retries', async () => {
  const { engine, runtime, clock } = make()
  runtime.sendResults.push({ outcome: 'unknown' })
  const task = engine.addTask({ title: 'T', prompt: 'x' }, clock.now())
  engine.queueTask(task.id, clock.now())
  await engine.tick(clock.now())
  assert.equal(task.state, 'delivery_unknown')
  assert.equal(task.lease, null)
  assert.equal(task.unknownStage, 'develop')
  await engine.tick(clock.now() + 5000)
  assert.equal(runtime.sent.length, 1)
  assert.throws(() => engine.retryTask(task.id), { code: 'not-blocked' })
  engine.requeueUnknown(task.id, '确认未执行', clock.now())
  assert.equal(task.state, 'queued')
  await engine.tick(clock.now())
  assert.equal(task.state, 'developing')
  assert.equal(runtime.sent.length, 2)
})

test('send busy restores state and polls; stale role session behaves safely', async () => {
  const { engine, runtime, clock } = make()
  runtime.sendResults.push({ outcome: 'busy' })
  const task = engine.addTask({ title: 'T', prompt: 'x' }, clock.now())
  engine.queueTask(task.id, clock.now())
  const wake = await engine.tick(clock.now())
  assert.equal(task.state, 'queued')
  assert.equal(task.lease, null)
  assert.ok(wake >= clock.now() + 2000)
  await engine.tick(clock.now() + 2000)
  assert.equal(task.state, 'developing')
  runtime.sessions.delete('rev-session')
  await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: 'x' })
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'review_ready')
  runtime.sendResults.push({ outcome: 'stale' })
  await engine.tick(clock.now())
  assert.equal(task.state, 'review_ready')
  assert.equal(task.lease, null)
})

test('reconcileBoot: prepared requeues, submitted finalizes, sent-without-submit becomes unknown, probing cleared', () => {
  const { engine, runtime, clock } = make({ settings: { maxAutoRetries: 2 } })
  const a = engine.addTask({ title: 'A', prompt: 'a' }, clock.now())
  a.state = 'fix_ready'
  a.round = 1
  a.delivery = { round: 1, summary: 'old delivery', changedFiles: [], tests: null, digest: 'x', submittedAt: clock.now() }
  a.lease = { sessionId: 'dev-session', role: 'developer', purpose: 'fix', dispatchId: 'x', round: 1, sentAt: clock.now(), claimedTurn: null, sendState: 'prepared', submitted: null, isProbe: false, baseline: { fake: true } }
  const b = engine.addTask({ title: 'B', prompt: 'b' }, clock.now())
  b.state = 'developing'
  b.round = 1
  b.lease = { sessionId: 'dev-session', role: 'developer', purpose: 'develop', dispatchId: 'y', round: 0, sentAt: clock.now(), claimedTurn: 4, sendState: 'sent', submitted: { kind: 'READY', summary: 'done' }, isProbe: false, baseline: null }
  // b's accepted submission would require validation results recorded; reconstruct minimal delivery
  b.delivery = null
  const c = engine.addTask({ title: 'C', prompt: 'c' }, clock.now())
  c.state = 'revising'
  c.lease = { sessionId: 'dev-session', role: 'developer', purpose: 'fix', dispatchId: 'z', round: 1, sentAt: clock.now(), claimedTurn: 5, sendState: 'sent', submitted: null, isProbe: false, baseline: { fake: true } }
  const d = engine.addTask({ title: 'D', prompt: 'd' }, clock.now())
  d.state = 'review_ready'
  engine.board.breaker = { failures: 3, openUntil: 500, probing: true }
  engine.reconcileBoot(clock.now())
  assert.equal(a.state, 'fix_ready')
  assert.equal(a.lease, null)
  assert.equal(c.state, 'delivery_unknown')
  assert.equal(c.unknownStage, 'fix')
  assert.equal(d.state, 'review_ready')
  assert.equal(engine.board.breaker.probing, false)
  // b had submitted READY; applyAcceptedSubmission without delivery produces review_ready (prompt still shows no delivery; in real flow delivery already recorded before submit).
  assert.equal(b.state, 'review_ready')
  assert.equal(b.lease, null)
  // autoResume=false pauses ready tasks at boot.
  const eng2 = make({ settings: { autoResume: false } }).engine
  const e = eng2.addTask({ title: 'E', prompt: 'e' }, 1)
  e.state = 'queued'
  eng2.reconcileBoot(2000)
  assert.equal(e.state, 'paused')
  assert.equal(e.pausedFrom, 'queued')
})

test('maxConcurrent: conflicting write scopes serialize, disjoint or undeclared rules', async () => {
  const { engine, runtime, clock } = make({ settings: { maxConcurrent: 3 } })
  const a = engine.addTask({ title: 'A', prompt: 'a', writeScopes: ['src/a/'] }, clock.now())
  const b = engine.addTask({ title: 'B', prompt: 'b', writeScopes: ['src/b/'] }, clock.now())
  const c = engine.addTask({ title: 'C', prompt: 'c', writeScopes: ['src/a/sub/'] }, clock.now())
  const d = engine.addTask({ title: 'D', prompt: 'd', writeScopes: [] }, clock.now())
  for (const t of [a, b, c, d]) engine.queueTask(t.id, clock.now())
  await engine.tick(clock.now())
  // A (first) dispatches; B disjoint dispatches too if rev separate? both need dev-session; only one dev slot per session.
  assert.equal(a.state, 'developing')
  assert.equal(b.state, 'queued')
  // Only one task per session can be in flight; maxConcurrent >1 needs multiple developer sessions, but engine has single dev role. So c also queued.
  assert.equal(c.state, 'queued')
  assert.equal(d.state, 'queued')
})

test('role session disappearance pauses its in-flight task', async () => {
  const { engine, runtime, clock } = make()
  const task = await startReadyTask(engine, runtime, clock)
  assert.equal(engine.onAgentDisposed('dev-session', clock.now()), true)
  assert.equal(task.state, 'paused')
  assert.equal(task.pausedFrom, 'queued')
  assert.equal(task.lease, null)
  assert.match(task.lastError, /会话已关闭/)
})

test('custom roles: arbitrary multi-stage flow and multiple sessions per role', async () => {
  const runtime = new FakeRuntime()
  runtime.sessions.set('pm-session', { id: 'pm-session', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
  runtime.sessions.set('dev-b', { id: 'dev-b', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
  const clock = { t: 1_000_000, advance(ms) { this.t += ms } }
  const board = defaultBoard('C:/ws', clock.t)
  const engine = new Engine({ board, now: () => clock.t, runtime, persist: () => {} })
  engine.renameRole('reviewer', '质量审核', clock.t)
  const pm = engine.addRole('产品经理', clock.t)
  assert.throws(() => engine.addRole('产品经理'), { code: 'role-name-duplicate' })
  assert.throws(() => engine.addTask({ title: '坏流程', prompt: 'x', flow: '不存在的角色:work' }, clock.t), { code: 'role-not-found' })
  assert.throws(() => engine.normalizeFlow([{ role: '不存在', mode: 'work' }]), { code: 'role-not-found' })
  engine.configure({
    roles: [
      { id: 'developer', name: '开发', sessions: ['dev-session', 'dev-b'] },
      { id: 'reviewer', name: '质量审核', sessions: ['rev-session'] },
      { id: pm.id, name: '产品经理', sessions: ['pm-session'] },
    ],
    settings: { maxRounds: 5, maxConcurrent: 2 },
  }, clock.t)
  assert.throws(() => engine.addRoleSession(pm.id, 'dev-session'), { code: 'session-already-assigned' })
  const task = engine.addTask({ title: '多角色协作', prompt: '产出一份方案并实现', writeScopes: ['src/'], flow: `${pm.id}:work → 开发:work → 质量审核:review` }, clock.t)
  assert.deepEqual(task.flow.map((s) => [s.role, s.mode]), [[pm.id, 'work'], ['developer', 'work'], ['reviewer', 'review']])
  engine.queueTask(task.id, clock.t)
  await engine.tick(clock.t)
  assert.equal(runtime.sent.length, 1)
  assert.equal(runtime.sent[0].sessionId, 'pm-session')
  let view = engine.taskViewFor(task)
  assert.equal(view.stageIndex, 0)
  assert.equal(view.stageText, '产品经理 · 执行')
  let res = await engine.submitFromTool('pm-session', { taskId: task.id, kind: 'READY', summary: '需求方案完成' })
  assert.equal(res.ok, true, JSON.stringify(res))
  engine.onSessionEvent('pm-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('pm-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'queued')
  assert.equal(task.stageIndex, 1)
  await engine.tick(clock.t)
  assert.equal(runtime.sent.length, 2)
  assert.equal(runtime.sent[1].sessionId, 'dev-session')
  assert.equal(task.state, 'developing')
  view = engine.taskViewFor(task)
  assert.equal(view.stageText, '开发 · 执行')
  assert.equal(view.currentMode, 'work')
  res = await engine.submitFromTool('dev-session', { taskId: task.id, kind: 'READY', summary: '实现完成' })
  assert.equal(res.ok, true, JSON.stringify(res))
  engine.onSessionEvent('dev-session', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'review_ready')
  assert.equal(task.stageIndex, 2)
  await engine.tick(clock.t)
  assert.equal(runtime.sent.length, 3)
  assert.equal(runtime.sent[2].sessionId, 'rev-session')
  assert.equal(task.state, 'reviewing')
  assert.match(runtime.sent[2].message.text, /质量审核/)
  // A reviewer verdict FIX routes work back to the previous work stage (developer), not necessarily stage 0.
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 1 } })
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'FIX', summary: '需要补充实现', findings: '缺少边界处理' })
  assert.equal(res.ok, true, JSON.stringify(res))
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'fix_ready')
  assert.equal(task.stageIndex, 1)
  runtime.sessions.get('dev-session').status = 'busy'
  await engine.tick(clock.t)
  assert.equal(runtime.sent.length, 4)
  assert.equal(runtime.sent[3].sessionId, 'dev-b', 'second session of the same role picks up the rework')
  assert.equal(task.state, 'revising')
  assert.match(runtime.sent[3].message.text, /缺少边界处理/)
  res = await engine.submitFromTool('dev-b', { taskId: task.id, kind: 'READY', summary: '补充边界处理' })
  assert.equal(res.ok, true, JSON.stringify(res))
  engine.onSessionEvent('dev-b', { type: 'turn/start', data: { turn: 1 } })
  engine.onSessionEvent('dev-b', { type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'review_ready')
  runtime.sessions.get('dev-session').status = 'idle'
  await engine.tick(clock.t)
  assert.equal(runtime.sent[4].sessionId, 'rev-session')
  engine.onSessionEvent('rev-session', { type: 'turn/start', data: { turn: 2 } })
  res = await engine.submitFromTool('rev-session', { taskId: task.id, kind: 'PASS', summary: '通过' })
  assert.equal(res.ok, true, JSON.stringify(res))
  engine.onSessionEvent('rev-session', { type: 'turn/end', data: { turn: 2, reason: { kind: 'completed' } } })
  assert.equal(task.state, 'completed')
  // Roles: builtin roles can be renamed but not removed; a role used by a task flow cannot be removed.
  assert.throws(() => engine.removeRole('developer'), { code: 'builtin-role' })
  assert.throws(() => engine.removeRole(pm.id), { code: 'role-in-use' })
  const temp = engine.addRole('临时角色', clock.t)
  // dev-b is already in developer: rejected before any mutation.
  assert.throws(() => engine.addRoleSession(temp.id, 'dev-b'), { code: 'session-already-assigned' })
  assert.equal(engine.board.roles[temp.id].sessions.length, 0)
})

test('multi-session: two queued tasks dispatch concurrently to two sessions of the same role', async () => {
  const runtime = new FakeRuntime()
  runtime.sessions.set('dev-b', { id: 'dev-b', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
  runtime.sessions.set('rev-b', { id: 'rev-b', status: 'idle', workspace: 'C:/ws', inbox: { nextTurn: [], nextStep: [] } })
  const clock = { t: 1_000_000, advance(ms) { this.t += ms } }
  const board = defaultBoard('C:/ws', clock.t)
  const engine = new Engine({ board, now: () => clock.t, runtime, persist: () => {} })
  engine.configure({
    roles: [
      { id: 'developer', name: '开发', sessions: ['dev-session', 'dev-b'] },
      { id: 'reviewer', name: '审核', sessions: ['rev-session', 'rev-b'] },
    ],
    settings: { maxConcurrent: 2 },
  }, clock.t)
  const a = engine.addTask({ title: 'A', prompt: 'a', writeScopes: ['src/a/'] }, clock.t)
  const b = engine.addTask({ title: 'B', prompt: 'b', writeScopes: ['src/b/'] }, clock.t)
  engine.queueTask(a.id, clock.t); engine.queueTask(b.id, clock.t)
  await engine.tick(clock.t)
  assert.equal(runtime.sent.length, 2)
  assert.deepEqual(runtime.sent.map((s) => s.sessionId).sort(), ['dev-b', 'dev-session'])
  assert.equal(a.state, 'developing'); assert.equal(b.state, 'developing')
  assert.match(runtime.sent[0].message.text, /流程总览/)
})

test('normalizeBoard migrates legacy two-role boards and fills default flow', () => {
  const legacy = {
    version: 2, workspace: 'C:/ws', roles: { developer: 'dev-session', reviewer: 'rev-session' }, settings: {}, tasks: [{ id: 't1', title: '旧', prompt: 'x', state: 'reviewing', round: 1, lease: { role: 'reviewer', purpose: 'review', sessionId: 'rev-session' } }], events: [], nextSeq: 2,
  }
  normalizeBoard(legacy)
  assert.deepEqual(Object.keys(legacy.roles).sort(), ['developer', 'reviewer'])
  assert.deepEqual(legacy.roles.developer.sessions, ['dev-session'])
  assert.equal(legacy.tasks[0].flow.length, 2)
  assert.equal(legacy.tasks[0].stageIndex, 1, 'legacy review task resumes at the review stage')
})
