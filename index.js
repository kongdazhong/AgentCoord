/**
 * AgentCoord 3.1 — DSH host adapter.
 *
 * The host owns persistence and the thin DSH integration:
 *   - slash command `/agentcoord {json}` for the UI panel
 *   - tool `agentcoord_submit` for durable structured READY/HOLD/PASS/FIX submissions
 *   - session/agent events drive the turn-end transition and scheduler wakeups
 *   - evidence/test validation before a READY becomes reviewable, plus
 *     team-plan validation, DSH session auto-provisioning and delivery drift checks
 *
 * Everything task-related lives in lib/engine.js and is testable without DSH.
 */
import { createHash, randomUUID } from 'node:crypto'
import { realpathSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, isAbsolute, resolve } from 'node:path'
import { spawn } from 'node:child_process'
import { Engine, defaultBoard, ensurePresetRoles } from './lib/engine.js'
import { JsonStore } from './lib/store.js'
import { planTeam, validateReport, reportDigest } from './lib/team-plan.js'
import {
  snapshotWorkspace, changedSince, digestEvidence, scopeViolations, pathWithin, EvidenceError,
} from './lib/evidence.js'

export const name = 'agentcoord'
export const inject = ['agents', 'workingDirectory', 'workspaceRegistry', 'commands', 'sessionTitle', 'tools']

const VERSION = '3.2.0'
const BOOT_ID = randomUUID()
const PROFILE = process.env.DSH_PROFILE || 'desktop'
if (!/^[a-zA-Z0-9_-][a-zA-Z0-9_.-]{0,79}$/.test(PROFILE)) throw new Error('Invalid DSH_PROFILE')
const STATE_DIR = join(homedir(), '.agentcoord', 'v2', PROFILE)

function canonicalWorkspace(input) {
  if (typeof input !== 'string' || !input || !isAbsolute(input)) return null
  try {
    if (!statSync(input).isDirectory()) return null
    return realpathSync.native(input)
  } catch {
    return null
  }
}

function canonicalKey(root) {
  return root.replace(/\\/g, '/').toLowerCase()
}

function boardFile(root) {
  const hash = createHash('sha256').update(canonicalKey(root)).digest('hex').slice(0, 16)
  return join(STATE_DIR, `board-${hash}.json`)
}

function inboxEmpty(agent) {
  const inbox = agent?.inbox
  return !inbox || ((inbox.nextTurn?.length || 0) === 0 && (inbox.nextStep?.length || 0) === 0)
}

function shortId(id) {
  return typeof id === 'string' ? id.slice(0, 8) : ''
}

function errorReply(error) {
  if (error && error.code && error.message && error.code !== 'ERR_INVALID_ARG_TYPE') {
    return { ok: false, error: error.code, message: error.message }
  }
  return { ok: false, error: 'error', message: String(error?.message || error || '未知错误') }
}

function cleanError(error) {
  return String(error?.message || error || '').replace(/\s+/g, ' ').slice(0, 400)
}

function hashOfSnapshot(snapshot, path) {
  if (!snapshot || !snapshot.files) return undefined
  if (snapshot.files instanceof Map) return snapshot.files.get(path)
  return snapshot.files[path]
}

export function apply(ctx) {
  const entries = new Map() // canonicalKey -> entry
  const disposers = []
  let disposed = false
  let hostLastError = ''

  const archivedIds = () => {
    try { return Array.isArray(ctx.workspaceRegistry?.archivedSessionIds) ? ctx.workspaceRegistry.archivedSessionIds : [] } catch { return [] }
  }

  const agentCwd = (agent) => {
    try {
      if (!agent?.session) return null
      return ctx.workingDirectory.get(agent.session)
    } catch { return null }
  }

  const eligibleAgent = (agent, root) => {
    try {
      if (!agent?.id || !agent.session) return false
      if (agent.id !== agent.session.id) return false
      const header = agent.session.header
      if (header?.parentSession) return false
      if (header?.origin === 'subagent') return false
      if (archivedIds().includes(agent.id)) return false
      const cwd = agentCwd(agent)
      if (!cwd) return false
      return canonicalKey(canonicalWorkspace(cwd) || cwd) === canonicalKey(root)
    } catch { return false }
  }

  const getAgent = (id, root) => {
    try {
      const agent = ctx.agents.get(id)
      return eligibleAgent(agent, root) ? agent : null
    } catch { return null }
  }

  const titleOf = (agent) => {
    try { return ctx.sessionTitle.get(agent.session)?.title || '' } catch { return '' }
  }

  const sessionView = (agent, root) => {
    if (!agent) return null
    const raw = typeof agent.status === 'string' ? agent.status : 'unknown'
    const idle = raw === 'idle' && inboxEmpty(agent)
    return {
      id: agent.id,
      title: titleOf(agent).slice(0, 120) || `会话 ${shortId(agent.id)}`,
      status: idle ? 'idle' : (raw === 'idle' ? 'busy' : raw),
      rawStatus: raw,
      inboxPending: !inboxEmpty(agent),
      eligible: eligibleAgent(agent, root),
    }
  }

  const listSessions = (root) => {
    let agents = []
    try { agents = ctx.agents.list() || [] } catch { agents = [] }
    const out = []
    for (const agent of agents) {
      if (!eligibleAgent(agent, root)) continue
      const view = sessionView(agent, root)
      if (view) out.push(view)
    }
    return out
  }

  async function runCommand(command, cwd, timeoutMs = 120_000) {
    return await new Promise((resolveRun) => {
      let child
      try {
        child = spawn(command, { cwd, shell: true, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'], env: process.env })
      } catch (error) {
        resolveRun({ exitCode: null, passed: false, output: `无法启动测试命令：${cleanError(error)}`, timedOut: false })
        return
      }
      let output = ''
      let done = false
      const append = (chunk) => {
        output += chunk.toString('utf8')
        if (output.length > 32_000) output = output.slice(-24_000)
      }
      const finish = (result) => {
        if (done) return
        done = true
        clearTimeout(timer)
        resolveRun(result)
      }
      const timer = setTimeout(() => {
        try { child.kill() } catch { /* best effort */ }
        finish({ exitCode: null, passed: false, output: output + `\n[测试命令超过 ${Math.round(timeoutMs / 1000)} 秒，已终止]`, timedOut: true })
      }, timeoutMs)
      try { timer.unref?.() } catch { /* ignore */ }
      child.stdout?.on('data', append)
      child.stderr?.on('data', append)
      child.on('error', (error) => finish({ exitCode: null, passed: false, output: output + `\n${cleanError(error)}`, timedOut: false }))
      child.on('close', (code, signal) => finish({ exitCode: code, passed: code === 0, output: signal ? output + `\n[信号 ${signal}]` : output, timedOut: false }))
    })
  }

  function makeRuntime(root) {
    return {
      getSession(id) {
        const agent = getAgent(id, root)
        if (!agent) return null
        return {
          id,
          workspace: root,
          status: typeof agent.status === 'string' ? agent.status : 'unknown',
          inbox: {
            nextTurn: Array.isArray(agent.inbox?.nextTurn) ? agent.inbox.nextTurn : [],
            nextStep: Array.isArray(agent.inbox?.nextStep) ? agent.inbox.nextStep : [],
          },
        }
      },

      send(sessionId, message) {
        const target = getAgent(sessionId, root)
        if (!target) return { outcome: 'stale' }
        if (target.status !== 'idle' || !inboxEmpty(target)) return { outcome: 'busy' }
        let outcome
        try {
          outcome = target.followup({
            role: 'user',
            id: message.id,
            source: { kind: 'agentcoord' },
            content: [{ type: 'text', text: message.text }],
          })
        } catch {
          return { outcome: 'unknown' }
        }
        if (outcome && typeof outcome === 'object') {
          // Only an explicit 429 with notSent=true proves the message never left
          // the host. Anything else without a status may already be delivered.
          if (outcome.status === 429 && outcome.notSent === true) {
            let retryAfterMs = Number.isFinite(outcome.retryAfterMs) ? outcome.retryAfterMs : 0
            if (!retryAfterMs) {
              const header = outcome.headers?.['retry-after'] ?? outcome.headers?.['Retry-After']
              retryAfterMs = Number(header) > 0 ? Math.ceil(Number(header) * 1000) : 0
            }
            return { outcome: 'rate-limited', retryAfterMs }
          }
          if (outcome.status === undefined) return { outcome: 'sent' }
          if (['busy', 'stale', 'blocked', 'budget', 'cancelled'].includes(outcome.status)) return { outcome: outcome.status }
          return { outcome: 'unknown' }
        }
        if (typeof outcome === 'string') {
          if (outcome === 'sent' || ['busy', 'stale', 'blocked', 'cancelled'].includes(outcome)) return { outcome }
          return { outcome: 'unknown' }
        }
        return { outcome: 'sent' }
      },

      snapshotWorkspace(workspace) {
        return snapshotWorkspace(workspace)
      },

      async validateDelivery({ task, lease, summary }) {
        const baseRoot = task.workspace || root
        if (!lease.baseline) {
          return { ok: false, code: 'no-baseline', message: '没有派发时的代码变更基线，无法验证交付' }
        }
        const before = snapshotWorkspace(baseRoot)
        if ((lease.baseline.head || null) !== (before.head || null)) {
          return {
            ok: false,
            code: 'head-changed',
            message: '任务期间 Git HEAD 发生变化（出现提交/重置/切换）。AgentCoord 只接受工作区中的未提交改动；请保持原 HEAD，用 git reset --soft 等方式恢复为未提交状态后重新提交。',
            changedFiles: changedSince(lease.baseline, before).slice(0, 200),
          }
        }
        const scopes = task.writeScopes || []
        const classify = (snap) => {
          const all = changedSince(lease.baseline, snap)
          if (scopes.length === 0) return { all, changed: all, violations: [] }
          const board = entries.get(canonicalKey(baseRoot))?.engine?.board
          const otherLocks = Object.values(board?.locks?.writes || {}).filter((l) => l && l.taskId !== task.id)
          const otherHashes = []
          for (const other of board?.tasks || []) {
            if (!other || other.id === task.id) continue
            for (const d of other.deliveries || []) {
              if (Array.isArray(d?.fileHashes)) for (const entry of d.fileHashes) otherHashes.push(entry)
            }
          }
          const foreignCovered = (file) => {
            if (otherLocks.some((l) => (l.writeScopes || []).some((scope) => pathWithin(file, scope)))) return true
            return otherHashes.some((entry) => entry.path === file && entry.hash === hashOfSnapshot(snap, file))
          }
          const changed = all.filter((file) => scopes.some((scope) => pathWithin(file, scope)))
          const outside = all.filter((file) => !scopes.some((scope) => pathWithin(file, scope)))
          // 共享工作区里可能有其它未纳入 AgentCoord 的会话在同时改文件。
          // 对 AgentCoord 托管团队任务：写范围是“本任务交付物归属边界”，
          // 范围外且不能归因于其它受管任务的文件不进入本次交付，也不阻断；
          // 交付仍只包含（且只校验）写范围内的真实改动。非团队任务保留严格
          // 写范围检查，避免旧接口使用者误以为越界改动能被接受。
          const ignored = task.teamId ? outside : []
          const violations = task.teamId ? [] : outside.filter((file) => !foreignCovered(file))
          return { all, changed, violations, ignored }
        }
        // Concurrent tasks in one team have disjoint writeScopes. A task's
        // delivery must contain only its own files: foreign changes made by
        // another active task (or already accepted in another task's durable
        // delivery, whose hashes still match) belong to that task, not here.
        // Any other out-of-scope edit is still a violation.
        let { all: allChanged, changed, violations, ignored } = classify(before)
        if (violations.length) {
          return {
            ok: false,
            code: 'scope-violation',
            message: `检测到超出任务写入范围的改动：${violations.slice(0, 20).join(', ')}${violations.length > 20 ? ' …' : ''}。请撤销范围外改动后再次提交 READY。`,
            violations: violations.slice(0, 200),
            changedFiles: allChanged.slice(0, 200),
          }
        }
        if (changed.length === 0) {
          return { ok: false, code: 'no-changes', message: '未检测到真实代码变更（派发基线以来没有文件内容变化）；仅提交文字摘要不能进入审核。', changedFiles: [] }
        }
        let tests = null
        const settings = leaseSettings(lease, baseRoot)
        if (settings.testCommand) {
          const result = await runCommand(settings.testCommand, baseRoot)
          tests = {
            command: settings.testCommand,
            passed: result.passed,
            exitCode: result.exitCode,
            timedOut: result.timedOut,
            outputTail: result.output.slice(-4000),
          }
          if (!result.passed) {
            return {
              ok: false,
              code: 'tests-failed',
              message: `测试命令未通过（退出码 ${result.exitCode ?? '无'}）：${result.output.slice(-600) || '无输出'}`,
              tests,
              changedFiles: changed.slice(0, 200),
            }
          }
        }
        const after = snapshotWorkspace(baseRoot)
        if ((lease.baseline.head || null) !== (after.head || null)) {
          return { ok: false, code: 'head-changed', message: '校验期间 Git HEAD 发生变化，本次提交无效。', tests, changedFiles: changed.slice(0, 200) }
        }
        ;({ changed, violations: violations, ignored } = classify(after))
        if (changed.length === 0) {
          return { ok: false, code: 'no-changes', message: '未检测到真实代码变更，不能进入审核。', tests, changedFiles: [] }
        }
        if (violations.length) {
          return {
            ok: false,
            code: 'scope-violation',
            message: `检测到超出任务写入范围的改动：${violations.slice(0, 20).join(', ')}（含测试运行产生的改动）。`,
            violations: violations.slice(0, 200),
            tests,
            changedFiles: changed.slice(0, 200),
          }
        }
        const changedFiles = changed.slice(0, 300)
        const fileHashes = changedFiles.map((path) => ({ path, hash: hashOfSnapshot(after, path) }))
        const digest = digestEvidence({ round: (task.round || 0) + 1, summary, changedFiles, fileHashes, tests, head: after.head })
        return { ok: true, changedFiles, fileHashes, ignoredFiles: ignored.slice(0, 300), tests, head: after.head, digest }
      },

      // Called by the engine right before a reviewer is dispatched. A delivery
      // that changed after it was accepted must never be reviewed as if it were
      // still the same artifact.
      verifyDelivery({ task, delivery }) {
        if (!delivery) return { ok: false, code: 'delivery-drift', message: '没有可审核的交付' }
        if (delivery.outputType === 'report') {
          const checked = validateReport(delivery.report)
          if (!checked.ok) return { ok: false, code: 'delivery-drift', message: '交付报告结构校验失败：' + (checked.message || '') }
          if (reportDigest(checked.report) !== delivery.digest) return { ok: false, code: 'delivery-drift', message: '交付报告摘要与审核对象不一致' }
          return { ok: true }
        }
        if (!Array.isArray(delivery.fileHashes) || delivery.fileHashes.length === 0) {
          // Legacy 2.x delivery without content hashes cannot be re-verified;
          // leave it reviewable instead of blocking already-running tasks.
          return { ok: true, legacy: true }
        }
        try {
          const baseRoot = task.workspace || root
          const current = snapshotWorkspace(baseRoot)
          if ((delivery.head || null) !== (current.head || null)) {
            return { ok: false, code: 'delivery-drift', message: '交付后 Git HEAD 发生变化' }
          }
          for (const entry of delivery.fileHashes) {
            if (hashOfSnapshot(current, entry.path) !== entry.hash) {
              return { ok: false, code: 'delivery-drift', message: `交付文件在审核前发生变化：${entry.path}` }
            }
          }
          return { ok: true }
        } catch (error) {
          return { ok: false, code: 'delivery-drift', message: `无法确认交付内容未被改动：${cleanError(error)}` }
        }
      },
    }
  }

  function leaseSettings(lease, workspace) {
    const entry = entries.get(canonicalKey(workspace))
    return entry?.engine?.settings || { testCommand: '' }
  }

  function breakerView(board, now) {
    const b = board.breaker || { failures: 0, openUntil: 0, probing: false }
    const threshold = board.settings.breakerThreshold
    const cooling = b.openUntil > now
    return {
      failures: b.failures || 0,
      threshold,
      cooldownMs: board.settings.breakerCooldownMs,
      openUntil: b.openUntil || 0,
      open: cooling || ((b.failures || 0) >= threshold && !b.probing),
      cooling,
      probing: !!b.probing,
      statusLabel: b.probing ? '半开探针中' : cooling ? '熔断冷却中' : (b.failures || 0) >= threshold ? '等待半开探针' : '正常',
    }
  }

  function viewFor(entry, callerId, now) {
    if (entry.error) return { ok: false, error: 'state-unreadable', message: entry.error, workspace: entry.workspace }
    const board = entry.engine.board
    const sessions = listSessions(entry.workspace)
    const byId = new Map(sessions.map((s) => [s.id, s]))
    let live = []
    try { live = ctx.agents.list() || [] } catch { live = [] }
    const roleView = (id) => {
      if (!id) return null
      const info = byId.get(id)
      if (info) return info
      let title = ''
      try { const agent = ctx.agents.get(id); if (agent) title = titleOf(agent) } catch { /* missing */ }
      return { id, title: title.slice(0, 120) || `会话 ${shortId(id)}`, status: 'offline', rawStatus: 'missing', inboxPending: false, eligible: false }
    }
    // The composer dock is intentionally per-session. Only an explicitly
    // pinned control session and sessions bound to any board role are relevant
    // to this board; all other conversations stay clean.
    const roleEntries = Object.values(board.roles || {})
    const showDock = callerId === board.uiSessionId ||
      roleEntries.some((role) => Array.isArray(role.sessions) && role.sessions.includes(callerId)) ||
      Object.values(board.slots || {}).some((slot) => slot.sessionId === callerId && slot.state === 'ready')
    const roles = {}
    for (const role of roleEntries) {
      roles[role.id] = {
        id: role.id,
        name: role.name,
        description: role.description || '',
        sessions: (role.sessions || []).map(roleView).filter(Boolean),
      }
    }
    const lockView = (lock) => lock ? { taskId: lock.taskId || null, sessionId: lock.sessionId || null, role: lock.role || null, at: lock.at || null } : null
    const events = (board.events || []).slice(0, 60).map((e) => ({
      ...e,
        label: ({ 'task-add': '新增', 'task-edit': '编辑', 'task-delete': '删除', 'task-archive': '归档', 'task-purge-archived': '清除归档', 'task-queue': '入队', 'task-unqueue': '退回草稿', 'task-pause': '暂停', 'pause-request': '将暂停', 'task-resume': '继续', 'task-retry': '重试', 'task-cancel': '取消', 'cancel-request': '将取消', 'role-add': '新增岗位', 'role-update': '更新岗位', 'role-rename': '重命名岗位', 'role-remove': '删除岗位', 'role-session-add': '绑定会话', 'role-session-remove': '解除绑定', submit: '提交', dispatch: '派发', 'send-rate-limited': '发送限流', 'turn-end': '回合结束', 'turn-failed': '回合失败', 'retry-wake': '重试唤醒', 'delivery-unknown': '投递未知', 'boot-requeue': '启动重排', 'boot-unknown': '启动待确认', 'boot-finalize': '启动补完', 'boot-pause': '启动暂停', setup: '配置', 'breaker-reset': '重置熔断', pause: '已暂停', resume: '继续', retry: '重试', blocked: '阻塞', 'retry-scheduled': '待重试', 'requeue-unknown': '确认重排', 'team-add': '新增团队', 'team-update': '编辑团队', 'team-delete': '删除团队', 'team-pause': '团队暂停', 'team-provision-plan': '准备创建会话', 'team-slot-ready': '会话就绪', 'team-slot-failed': '创建会话失败', 'team-slot-release': '释放会话', 'team-reject': '退回重做', 'delivery-drift': '交付漂移', 'review-drift': '审核作废' }[e.kind] || e.kind),
    }))
    return {
      ok: true,
      version: VERSION,
      boot: BOOT_ID,
      workspace: entry.workspace.replace(/\\/g, '/'),
      revision: board.revision,
      callerId,
      settings: board.settings,
      roles,
      defaultFlowText: `${board.roles.developer?.name || '开发'}:work → ${board.roles.reviewer?.name || '审核'}:review`,
      sessions,
      showDock,
      tasks: board.tasks.map((t) => entry.engine.taskViewFor(t)),
      teams: Object.values(board.teams || {}).map((t) => entry.engine.teamViewFor(t)),
      locks: {
        write: lockView(board.locks?.write),
        resources: Object.entries(board.locks?.resources || {}).map(([name, lock]) => ({ name, ...lockView(lock) })).filter((x) => x.taskId),
      },
      events,
      breaker: breakerView(board, now),
      counts: (() => {
        const visible = board.tasks.filter((t) => !t.archivedAt)
        return {
          total: visible.length,
          active: visible.filter((t) => ['developing', 'revising', 'reviewing'].includes(t.state)).length,
          waiting: visible.filter((t) => ['queued', 'fix_ready', 'review_ready', 'retry_wait'].includes(t.state)).length,
          attention: visible.filter((t) => ['blocked', 'on_hold', 'delivery_unknown', 'paused'].includes(t.state)).length,
          completed: visible.filter((t) => t.state === 'completed').length,
          archived: board.tasks.length - visible.length,
        }
      })(),
      now,
      lastHostError: entry.lastHostError || '',
      recovered: entry.recovered || false,
    }
  }

  function scheduleEntry(entry, delay = 20) {
    if (disposed || entry.error || entry.disposed) return
    const wait = Math.max(0, Math.min(60_000, Number.isFinite(delay) ? delay : 20))
    if (entry.timer) {
      if (entry.timerDelay <= wait) return
      clearTimeout(entry.timer)
      entry.timer = null
    }
    entry.timerDelay = wait
    entry.timer = setTimeout(() => {
      entry.timer = null
      entry.timerDelay = Infinity
      runEntryTimer(entry).catch(() => {})
    }, wait)
    try { entry.timer.unref?.() } catch { /* ignore */ }
  }

  // Direct agents.create does not bind an Agent preset by itself. Compose the
  // live preset mount after the caller's setup so a created role session has
  // the same tools and permissions as an ordinary session in this workspace.
  function withAgentPreset(options) {
    const originalSetup = options?.setup
    return {
      ...options,
      async setup(agentCtx, agent) {
        const result = typeof originalSetup === 'function'
          ? await originalSetup.call(this, agentCtx, agent)
          : undefined
        const presets = typeof ctx.get === 'function' ? ctx.get('agentPresets') : undefined
        if (!presets || typeof presets.mount !== 'function') {
          const error = new Error('agentcoord agent preset unavailable: agentPresets.mount service is required')
          error.code = 'agentcoord-preset-unavailable'
          throw error
        }
        await presets.mount(agentCtx)
        return result
      },
    }
  }

  // Agent lifetimes are owned by the context through which `agents.create` /
  // `agents.resume` is called. Calling through this plugin's own context
  // would dispose every team session whenever the plugin is reloaded (HMR,
  // disable/enable). Root ownership keeps team agents alive across plugin
  // reloads; plugin unload simply forgets its timers/listeners.
  function rootAgents() {
    try {
      const rootCtx = ctx.root
      const svc = rootCtx && typeof rootCtx.get === 'function' ? rootCtx.get('agents') : rootCtx?.agents
      if (svc && typeof svc.create === 'function') return svc
    } catch { /* fall back to the plugin-scoped service */ }
    return ctx.agents
  }

  // Team sessions are created headlessly on behalf of the root controller.
  // Give them the same full-access preset the root session runs under, and
  // pin approval to "never" so unattended tool calls (for example a local
  // headless browser screenshot) can never hang waiting for a human click.
  function applyManagedPermission(agent) {
    if (!agent?.session) return false
    try {
      const presets = typeof ctx.get === 'function' ? ctx.get('permissionPresets') : undefined
      if (!presets || typeof presets.set !== 'function') return false
      const names = Array.from(presets.names || [])
      const target = names.includes('danger-full-access')
        ? 'danger-full-access'
        : (names.includes('workspace-write') ? 'workspace-write' : names[0])
      if (target) presets.set(agent.session, target)
      const approval = typeof ctx.get === 'function' ? ctx.get('approval') : undefined
      if (approval && typeof approval.setPolicy === 'function') approval.setPolicy(agent, 'never')
      return true
    } catch (error) {
      hostLastError = `设置团队会话权限失败：${cleanError(error)}`
      return false
    }
  }

  async function createRoleSessions(entry, roleId, count, now) {
    const engine = entry.engine
    const role = engine.board.roles[roleId]
    if (!role) {
      const error = new Error('角色不存在')
      error.code = 'role-not-found'
      throw error
    }
    const n = Number(count)
    if (!Number.isInteger(n) || n < 1 || n > 20) {
      const error = new Error('一次可新建 1-20 个会话')
      error.code = 'invalid-count'
      throw error
    }
    if (role.sessions.length + n > 50) {
      const error = new Error(`每个角色最多 50 个会话（当前 ${role.sessions.length} 个）`)
      error.code = 'role-capacity'
      throw error
    }
    const agentsSvc = rootAgents()
    if (!agentsSvc || typeof agentsSvc.create !== 'function') {
      const error = new Error('当前 DSH 不支持自动创建会话')
      error.code = 'agents-create-unsupported'
      throw error
    }
    const presets = typeof ctx.get === 'function' ? ctx.get('agentPresets') : undefined
    if (!presets || typeof presets.mount !== 'function') {
      const error = new Error('agentcoord agent preset unavailable: agentPresets.mount service is required')
      error.code = 'agentcoord-preset-unavailable'
      throw error
    }
    const created = []
    const ids = []
    try {
      for (let i = 0; i < n; i++) {
        const sessionId = `session-${randomUUID()}`
        const options = {
          sessionId,
          meta: { cwd: entry.workspace },
          agentOptions: { provider: 'oai', model: 'deepseek-v4.1-flash' },
        }
        const createCall = () => agentsSvc.create(withAgentPreset(options))
        const handle = await (typeof agentsSvc.withoutInitiator === 'function'
          ? agentsSvc.withoutInitiator(createCall)
          : createCall())
        created.push(handle)
        const agentId = handle?.agent?.id
        if (agentId !== sessionId) {
          const error = new Error('新建会话返回的 ID 与请求不一致')
          error.code = 'role-create-failed'
          throw error
        }
        applyManagedPermission(handle.agent)
        ids.push(sessionId)
        try {
          await ctx.sessionTitle?.rename?.(handle.agent.session, `${role.name} #${role.sessions.length + i + 1}`)
        } catch { /* session title is cosmetic; session is still usable */ }
      }
      engine.addRoleSessions(roleId, ids, now)
      return ids
    } catch (error) {
      for (const handle of created) {
        try { await handle?.dispose?.() } catch { /* best effort cleanup */ }
      }
      throw error
    }
  }

  // Create one team-managed session for a planned slot. The slot is durably
  // marked "creating" first so a crash never forgets that an agent may exist.
  async function provisionManagedSlot(entry, slotKey) {
    if (disposed || entry.error || entry.disposed) return false
    const engine = entry.engine
    const slot = engine.board.slots?.[slotKey]
    if (!slot || slot.state !== 'planned') return false
    entry.provisioning = entry.provisioning || new Set()
    if (entry.provisioning.has(slotKey)) return false
    entry.provisioning.add(slotKey)
    try {
      const team = engine.board.teams?.[slot.teamId]
      const role = engine.board.roles?.[slot.roleId]
      if (!team || !role) throw new Error('团队或角色不存在')
      engine.markSlotCreating(slotKey, Date.now())
      const sessionId = slot.sessionId
      const options = {
        sessionId,
        meta: { cwd: entry.workspace },
        agentOptions: { provider: 'oai', model: 'deepseek-v4.1-flash' },
      }
      const agentsSvc = rootAgents()
      if (!agentsSvc || typeof agentsSvc.create !== 'function') throw new Error('当前 DSH 不支持自动创建会话')
      const createCall = () => agentsSvc.create(withAgentPreset(options))
      const handle = await (typeof agentsSvc.withoutInitiator === 'function'
        ? agentsSvc.withoutInitiator(createCall)
        : createCall())
      if (handle?.agent?.id !== sessionId) {
        try { await handle?.dispose?.() } catch { /* best effort */ }
        throw new Error('新建会话返回的 ID 与请求不一致')
      }
      applyManagedPermission(handle.agent)
      let title = `${role.name} #${slot.ordinal} · ${team.name}`.slice(0, 120)
      try {
        await ctx.sessionTitle?.rename?.(handle.agent.session, title)
        const actual = titleOf(handle.agent)
        if (actual) title = actual
      } catch { /* title is cosmetic */ }
      engine.markSlotReady(slotKey, { title }, Date.now())
      scheduleEntry(entry, 25)
      return true
    } catch (error) {
      try { engine.markSlotFailed(slotKey, cleanError(error), Date.now()) } catch { /* team may be gone */ }
      entry.lastHostError = `自动创建会话失败：${cleanError(error)}`
      hostLastError = entry.lastHostError
      return false
    } finally {
      entry.provisioning.delete(slotKey)
    }
  }

  // Provision planned team slots, at most 8 agents in parallel per pump.
  async function pumpTeamProvisioning(entry) {
    if (disposed || entry.error || entry.disposed) return { changed: false, pending: false }
    const engine = entry.engine
    let changed = false
    let pending = false
    for (const team of Object.values(engine.board.teams || {})) {
      if (team.paused) continue
      try {
        const status = engine.teamStatusFor(team)
        if (status === 'completed') continue
        engine.requestProvisionSlots(team.id, { all: status === 'partial' }, Date.now())
      } catch (error) {
        entry.lastHostError = cleanError(error)
        continue
      }
      const slots = engine.teamSlots(team)
      if (slots.some((s) => s.state === 'creating')) pending = true
      const planned = slots.filter((s) => s.state === 'planned').slice(0, 8)
      if (planned.length) {
        const results = await Promise.allSettled(planned.map((s) => provisionManagedSlot(entry, s.key)))
        if (results.some((r) => r.status === 'fulfilled' && r.value === true)) changed = true
        else pending = true
      }
    }
    if (changed) scheduleEntry(entry, 25)
    return { changed, pending }
  }

  // After a plugin reload the durable board still lists ready team sessions,
  // but agents created by the previous plugin generation may be gone (or the
  // process restarted). Resume those persisted DSH sessions under root
  // ownership so their conversation history and role context survive without
  // creating duplicate sessions. Unresumable slots are marked failed and can
  // be re-provisioned through the normal "补齐缺口" flow.
  async function restoreTeamSessions(entry) {
    if (disposed || entry.error || entry.disposed || entry.restoring) return
    entry.restoring = true
    try {
      const agentsSvc = rootAgents()
      const slots = Object.values(entry.engine.board.slots || {})
      for (const slot of slots) {
        if (!slot || slot.state !== 'ready' || !slot.sessionId) continue
        let live = null
        try { live = typeof ctx.agents?.get === 'function' ? ctx.agents.get(slot.sessionId) : null } catch { /* ignore */ }
        if (live && eligibleAgent(live, entry.workspace)) {
          applyManagedPermission(live)
          continue
        }
        if (typeof agentsSvc?.resume !== 'function') {
          entry.engine.markSlotFailed(slot.key, '宿主不支持恢复已有会话，可重新补齐', Date.now())
          continue
        }
        try {
          const options = withAgentPreset({ resumeSessionId: slot.sessionId, agentOptions: { provider: 'oai', model: 'deepseek-v4.1-flash' } })
          const call = () => agentsSvc.resume(options)
          const handle = await (typeof agentsSvc.withoutInitiator === 'function' ? agentsSvc.withoutInitiator(call) : call())
          if (handle?.agent?.id !== slot.sessionId) {
            try { await handle?.dispose?.() } catch { /* best effort */ }
            throw new Error('恢复会话返回的 ID 与会话记录不一致')
          }
          applyManagedPermission(handle.agent)
          entry.engine.markSlotReady(slot.key, { title: titleOf(handle.agent) || slot.title || slot.sessionId }, Date.now())
        } catch (error) {
          try { entry.engine.markSlotFailed(slot.key, cleanError(error), Date.now()) } catch { /* team may be gone */ }
          entry.lastHostError = `恢复团队会话失败：${cleanError(error)}`
        }
      }
    } catch (error) {
      entry.lastHostError = cleanError(error)
    } finally {
      entry.restoring = false
      if (!disposed && !entry.disposed) scheduleEntry(entry, 60)
    }
  }

  // Recover slots left in "creating" after a crash/host reload without ever
  // creating a duplicate session for the same planned slot.
  function recoverManagedSlots(entry) {
    const now = Date.now()
    let changed = false
    for (const slot of Object.values(entry.engine.board.slots || {})) {
      if (slot.state !== 'creating') continue
      try {
        const agent = typeof ctx.agents?.get === 'function' ? ctx.agents.get(slot.sessionId) : null
        if (agent && eligibleAgent(agent, entry.workspace)) {
          entry.engine.markSlotReady(slot.key, { title: titleOf(agent) }, now)
        } else {
          entry.engine.markSlotFailed(slot.key, '会话创建在宿主重启时中断，可重新补齐', now)
        }
        changed = true
      } catch (error) {
        entry.lastHostError = cleanError(error)
      }
    }
    return changed
  }

  async function runEntryTimer(entry) {
    if (disposed || entry.error || entry.disposed) return
    if (entry.running) { entry.again = true; return }
    entry.running = true
    entry.again = false
    try {
      const now = Date.now()
      const next = await entry.engine.tick(now)
      const provision = await pumpTeamProvisioning(entry)
      entry.lastHostError = ''
      const current = Date.now()
      if (typeof next === 'number' && Number.isFinite(next)) {
        scheduleEntry(entry, Math.max(20, next - current))
      } else if (provision.pending) {
        scheduleEntry(entry, 500)
      }
    } catch (error) {
      entry.lastHostError = cleanError(error)
      hostLastError = entry.lastHostError
      scheduleEntry(entry, 3000)
    } finally {
      entry.running = false
      if (entry.again && !disposed) { entry.again = false; scheduleEntry(entry, 20) }
    }
  }

  function createEntry(root, preloadedBoard = null, preloadedStore = null) {
    const workspace = canonicalWorkspace(root)
    if (!workspace) return null
    const key = canonicalKey(workspace)
    if (entries.has(key)) return entries.get(key)
    const store = preloadedStore || new JsonStore(boardFile(workspace))
    let board = preloadedBoard
    if (!board) {
      try { board = store.load() } catch (error) {
        const entry = { workspace, error: `状态文件损坏或无法读取（${cleanError(error)}）。已保留 .corrupt 副本，未覆盖原文件。`, store, engine: null, timer: null, timerDelay: Infinity, lastHostError: '', recovered: false }
        entries.set(key, entry)
        return entry
      }
    }
    if (!board) board = defaultBoard(workspace)
    if (!board || board.version !== 2 || typeof board.workspace !== 'string' || !Array.isArray(board.tasks)) {
      const entry = { workspace, error: '状态文件版本/结构不兼容，已停止自动加载；请备份并检查。', store, engine: null, timer: null, timerDelay: Infinity, lastHostError: '', recovered: false }
      entries.set(key, entry)
      return entry
    }
    // Keep the board rooted at the canonical current path even if the checkout moved.
    board.workspace = workspace
    // Additive preset migration: existing roles/descriptions and session bindings stay intact.
    ensurePresetRoles(board)
    const runtime = makeRuntime(workspace)
    const entry = { workspace, store, engine: null, timer: null, timerDelay: Infinity, lastHostError: '', recovered: false, running: false, again: false, provisioning: new Set() }
    const engine = new Engine({
      board, runtime, persist: () => store.save(board), bootId: BOOT_ID, now: () => Date.now(),
    })
    entry.engine = engine
    entries.set(key, entry)
    try {
      const before = JSON.stringify(board)
      board.bootId = BOOT_ID
      const hadLease = board.tasks.some((t) => t.lease)
      if (hadLease) entry.recovered = true
      try { if (recoverManagedSlots(entry)) entry.recovered = true } catch (error) { entry.lastHostError = cleanError(error) }
      store.save(board)
      if (hadLease || board.breaker?.probing) engine.reconcileBoot(Date.now())
    } catch (error) {
      entry.error = `状态保存失败：${cleanError(error)}`
      entries.set(key, entry)
    }
    return entry
  }

  function ensureEntry(root) {
    let entry = entries.get(canonicalKey(root))
    if (!entry) {
      const workspace = canonicalWorkspace(root)
      if (!workspace) return null
      entry = createEntry(workspace)
    }
    return entry || null
  }

  function bootAllBoards() {
    let files = []
    try { files = readdirSync(STATE_DIR).filter((f) => /^board-[a-f0-9]{16}\.json$/.test(f)) } catch { return }
    for (const file of files) {
      try {
        const full = join(STATE_DIR, file)
        const raw = JSON.parse(readFileSync(full, 'utf8'))
        const ws = raw?.workspace
        if (typeof ws !== 'string') continue
        const workspace = canonicalWorkspace(ws)
        if (!workspace) continue
        createEntry(workspace)
      } catch { /* unreadable board is surfaced when its workspace is opened */ }
    }
  }

  function scheduleAll(delay = 40) {
    for (const entry of entries.values()) scheduleEntry(entry, delay)
  }

  function checkRevision(entry, q) {
    if (q.revision !== undefined && Number(q.revision) !== entry.engine.board.revision) {
      return { ok: false, error: 'stale', message: '状态已更新，请刷新后重试' }
    }
    return null
  }

  async function handleCommand(caller, root, q) {
    const entry = ensureEntry(root)
    if (!entry) return { ok: false, error: 'invalid-workspace', message: '当前会话的工作区无效' }
    if (entry.error) return { ok: false, error: 'state-unreadable', message: entry.error }
    const engine = entry.engine
    const action = typeof q.action === 'string' ? q.action : (q.action === undefined ? 'view' : '')
    const now = Date.now()
    if (!['view', 'status', 'team-plan'].includes(action)) {
      const stale = checkRevision(entry, q)
      if (stale) return stale
    }
    try {
      switch (action) {
        case 'view':
        case 'status':
          return viewFor(entry, caller.id, now)
        case 'pin':
          engine.board.uiSessionId = caller.id
          entry.store.save(engine.board)
          break
        case 'unpin':
          if (engine.board.uiSessionId === caller.id) engine.board.uiSessionId = null
          entry.store.save(engine.board)
          break
        case 'setup':
        case 'settings-save': {
          const settings = q.settings && typeof q.settings === 'object' && !Array.isArray(q.settings) ? q.settings : {}
          const payload = { settings }
          if (Array.isArray(q.roles)) payload.roles = q.roles
          else if (q.developerSessionId !== undefined || q.reviewerSessionId !== undefined) {
            payload.developerSessionId = q.developerSessionId ?? engine.board.roles.developer?.sessions?.[0] ?? null
            payload.reviewerSessionId = q.reviewerSessionId ?? engine.board.roles.reviewer?.sessions?.[0] ?? null
          }
          engine.configure(payload, now)
          break
        }
        case 'role-add':
          engine.addRole(q.name, now, q.description !== undefined ? q.description : '')
          break
        case 'role-update':
          engine.updateRole(q.roleId, { name: q.name, description: q.description }, now)
          break
        case 'role-rename':
          engine.updateRole(q.roleId, { name: q.name, ...(q.description !== undefined ? { description: q.description } : {}) }, now)
          break
        case 'role-remove':
          engine.removeRole(q.roleId, now)
          break
        case 'role-add-session':
          engine.addRoleSession(q.roleId, q.sessionId, now)
          break
        case 'role-remove-session':
          engine.removeRoleSession(q.roleId, q.sessionId, now)
          break
        case 'role-create-sessions':
          await createRoleSessions(entry, q.roleId, q.count, now)
          break
        case 'task-add':
          engine.addTask({ title: q.title, prompt: q.prompt, priority: q.priority || 'normal', dependsOn: q.dependsOn || [], writeScopes: q.writeScopes || [], flow: q.flow }, now)
          break
        case 'task-update':
          engine.updateTask(q.taskId, q.patch && typeof q.patch === 'object' ? q.patch : { title: q.title, prompt: q.prompt, priority: q.priority, dependsOn: q.dependsOn, writeScopes: q.writeScopes, flow: q.flow }, now)
          break
        case 'task-delete':
          engine.deleteTask(q.taskId, now)
          break
        case 'task-queue':
          engine.queueTask(q.taskId, now)
          break
        case 'task-unqueue':
          engine.unqueueTask(q.taskId, now)
          break
        case 'task-pause':
          engine.pauseTask(q.taskId, now)
          break
        case 'task-resume':
          engine.resumeTask(q.taskId, q.note || '', now)
          break
        case 'task-retry':
          engine.retryTask(q.taskId, q.note || '', now)
          break
        case 'task-cancel':
          engine.cancelTask(q.taskId, now)
          break
        case 'task-archive':
          engine.archiveTask(q.taskId, now)
          break
        case 'task-purge-archived':
          engine.purgeArchivedTasks(now)
          break
        case 'task-requeue-unknown':
          engine.requeueUnknown(q.taskId, q.note || '', now)
          break
        case 'team-plan': {
          const checked = planTeam(q.plan)
          if (!checked.ok) {
            return {
              ok: false,
              valid: false,
              errors: checked.errors || [],
              warnings: checked.warnings || [],
              error: (checked.errors && checked.errors[0] && checked.errors[0].message) || '团队计划无效',
            }
          }
          return {
            ok: true,
            valid: true,
            plan: checked.plan,
            normalizedPlan: checked.plan,
            planDigest: checked.digest,
            digest: checked.digest,
            summary: checked.summary,
            warnings: checked.warnings || [],
          }
        }
        case 'team-apply': {
          const checked = planTeam(q.plan)
          if (!checked.ok) {
            return { ok: false, error: 'invalid-team-plan', message: ((checked.errors && checked.errors[0] && checked.errors[0].message) || '团队计划无效'), errors: checked.errors || [] }
          }
          if (q.planDigest && q.planDigest !== checked.digest) {
            return { ok: false, error: 'stale-plan', message: '团队计划内容与预览时不一致，请重新预检' }
          }
          const applied = engine.applyTeam(q.plan, { enqueue: q.enqueue === true, controllerId: caller.id }, now)
          if (q.enqueue === true) scheduleEntry(entry, 25)
          if (applied && applied.duplicate) {
            // An idempotent replay returns the existing team; view below reflects it.
          }
          break
        }
        case 'team-update':
          engine.updateTeam(q.teamId, {
            ...(q.name !== undefined ? { name: q.name } : {}),
            ...(q.brief !== undefined ? { brief: q.brief } : {}),
            ...(q.roster !== undefined ? { roster: q.roster } : {}),
          }, now)
          break
        case 'team-delete':
          engine.deleteTeam(q.teamId, now)
          break
        case 'team-pause':
          engine.pauseTeam(q.teamId, !!q.paused, now)
          break
        case 'team-provision': {
          const team = engine.board.teams?.[q.teamId]
          if (!team) return { ok: false, error: 'team-not-found', message: '团队不存在' }
          if (team.paused) return { ok: false, error: 'team-paused', message: '团队补员已暂停，请先恢复后再补齐' }
          const status = engine.teamStatusFor(team)
          engine.requestProvisionSlots(q.teamId, { all: q.all === true || status === 'partial' }, now)
          const planned = engine.teamSlots(team).filter((s) => s.state === 'planned').slice(0, 8)
          if (planned.length) {
            await Promise.allSettled(planned.map((s) => provisionManagedSlot(entry, s.key)))
          }
          break
        }
        case 'team-release-slot':
          engine.releaseSlot(q.slotKey, now)
          break
        case 'session-cancel': {
          const sid = typeof q.sessionId === 'string' ? q.sessionId : ''
          const slot = Object.values(engine.board.slots || {}).find((s) => s && s.sessionId === sid)
          if (!slot) return { ok: false, error: 'not-managed-session', message: '只能取消 AgentCoord 团队管理的会话' }
          const sc = typeof ctx.get === 'function' ? ctx.get('sessionController') : undefined
          if (!sc || typeof sc.cancel !== 'function') return { ok: false, error: 'cancel-unsupported', message: '当前 DSH 不支持取消会话回合' }
          sc.cancel({ sessionId: sid })
          break
        }
        case 'breaker-reset':
          engine.resetBreaker(now)
          break
        default:
          return { ok: false, error: 'unknown-action', message: `未知操作：${action || '(空)'}` }
      }
      const view = viewFor(entry, caller.id, Date.now())
      scheduleEntry(entry, 20)
      return view
    } catch (error) {
      if (error && error.code) return { ok: false, error: error.code, message: error.message || error.code }
      return errorReply(error)
    }
  }

  // ---- DSH command: /agentcoord {json} ----
  const commandDisposer = ctx.commands.register({
    name: 'agentcoord',
    description: 'AgentCoord 3.1 岗位与团队编排：在会话输入框输入 /agentcoord 可在当前会话显示入口；其余为 JSON 参数',
    recordInput: false,
    input: { hint: '/agentcoord  或  {"action":"view"}' },
    async handler({ agent: caller, rawInput }) {
      try {
        if (disposed) return { kind: 'error', text: JSON.stringify({ ok: false, error: 'plugin-unloaded', message: 'AgentCoord 已卸载' }) }
        if (!caller?.session) return { kind: 'error', text: JSON.stringify({ ok: false, error: 'no-caller', message: '没有调用会话' }) }
        const rootRaw = ctx.workingDirectory.get(caller.session)
        const root = canonicalWorkspace(rootRaw)
        if (!root) return { kind: 'error', text: JSON.stringify({ ok: false, error: 'invalid-workspace', message: '无法确定当前工作区' }) }
        if (!eligibleAgent(caller, root)) {
          // Ordinary sessions are still allowed while idle? Follow old rule: caller must be an eligible top-level session in this workspace.
          return { kind: 'error', text: JSON.stringify({ ok: false, error: 'not-available', message: '当前会话不可用于 AgentCoord（子代理/归档会话或工作区不匹配）' }) }
        }
        const raw = typeof rawInput === 'string' ? rawInput.trim() : ''
        if (!raw || raw.toLowerCase() === 'pin' || raw.toLowerCase() === 'setup') {
          const result = await handleCommand(caller, root, { action: 'pin' })
          if (result && result.ok) {
            return { kind: 'success', text: '已在本会话显示 AgentCoord 入口（稍等片刻出现）。先编辑岗位职责，再到「组队」选择岗位和人数创建团队。' }
          }
          return { kind: 'error', text: JSON.stringify(result) }
        }
        let q
        try {
          q = JSON.parse(raw)
        } catch {
          return { kind: 'error', text: JSON.stringify({ ok: false, error: 'invalid-json', message: '参数必须是 JSON 对象' }) }
        }
        if (!q || typeof q !== 'object' || Array.isArray(q)) return { kind: 'error', text: JSON.stringify({ ok: false, error: 'invalid-binding', message: '参数必须是 JSON 对象' }) }
        const result = await handleCommand(caller, root, q)
        return { kind: 'success', text: JSON.stringify(result) }
      } catch (error) {
        return { kind: 'error', text: JSON.stringify(errorReply(error)) }
      }
    },
  })
  if (typeof commandDisposer === 'function') disposers.push(commandDisposer)

  // ---- DSH local RPC: browser panel -> host (never written to the conversation) ----
  try {
    const web = typeof ctx.get === 'function' ? ctx.get('webServer') : null
    if (web && typeof web.register === 'function') {
      const routeDisposer = web.register({
        kind: 'prefix',
        path: '/api/agentcoord2',
        // Loopback-only panel RPC. DSH's Connection layer still enforces its
        // Host/Origin policy; callers must also be live, eligible DSH sessions
        // in the same canonical workspace.
        auth: 'anonymous',
        handler: async (req, res) => {
          const headers = { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' }
          const reply = (value, status = 200) => { res.writeHead(status, headers); res.end(JSON.stringify(value)) }
          try {
            if (disposed) return reply({ ok: false, error: 'plugin-unloaded', message: 'AgentCoord 已卸载' }, 503)
            if (req.method !== 'POST') { res.setHeader('allow', 'POST'); return reply({ ok: false, error: 'method-not-allowed', message: '只支持 POST' }, 405) }
            const chunks = []
            let size = 0
            for await (const chunk of req) {
              size += chunk.length
              if (size > 262144) return reply({ ok: false, error: 'payload-too-large', message: '请求体过大' }, 413)
              chunks.push(chunk)
            }
            let body
            try { body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') } catch { return reply({ ok: false, error: 'invalid-json', message: '请求体必须是 JSON' }, 400) }
            const callerId = typeof body?.sessionId === 'string' ? body.sessionId : ''
            const agent = callerId ? ctx.agents.get(callerId) : null
            if (!agent?.session) return reply({ ok: false, error: 'not-available', message: '当前会话不可用于 AgentCoord（不存在/已关闭）' }, 403)
            let root = null
            try { root = canonicalWorkspace(ctx.workingDirectory.get(agent.session)) } catch { root = null }
            if (!root || !eligibleAgent(agent, root)) return reply({ ok: false, error: 'not-available', message: '当前会话不可用于 AgentCoord（子代理/归档/工作区不匹配）' }, 403)
            const q = body?.query
            if (!q || typeof q !== 'object' || Array.isArray(q)) return reply({ ok: false, error: 'invalid-binding', message: 'query 必须是 JSON 对象' }, 400)
            const result = await handleCommand(agent, root, q)
            return reply(result)
          } catch (error) {
            return reply(errorReply(error), 500)
          }
        },
      })
      if (typeof routeDisposer === 'function') disposers.push(routeDisposer)
    }
  } catch (error) {
    hostLastError = `无法注册 AgentCoord 后台通道：${cleanError(error)}`
  }

  // ---- DSH tool: agentcoord_submit ----
  const submitTool = {
    name: 'agentcoord_submit',
    description: '向 AgentCoord 提交当前派发阶段的结论。只有调用这个工具才算完成交付或审核，纯聊天文本不会被采纳。执行阶段（work）使用 READY（完成交付）/ HOLD（需要人工）/ BLOCKED（无法继续）；审核阶段（review）使用 PASS（通过）/ FIX（要求修改，并在 findings 写清依据）/ HOLD / BLOCKED。如果当前阶段交付方式是报告，READY 必须在 report 字段传入符合派发消息所要求结构的 JSON 报告；如果是代码交付，READY 前宿主会自动校验真实工作区变更（及配置的测试命令），未通过会返回具体原因，可以按原因修正后再次提交。每次派发只能提交一次。提交成功后请结束本回合，不要继续修改。',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: '任务 ID（派发消息中的 UUID）' },
        kind: { type: 'string', enum: ['READY', 'HOLD', 'BLOCKED', 'PASS', 'FIX'], description: '结论类型；开发阶段：READY/HOLD/BLOCKED，审核阶段：PASS/FIX/HOLD/BLOCKED' },
        summary: { type: 'string', description: '结论摘要；READY 时为完成说明，PASS/FIX 时为审核结论' },
        findings: { type: 'string', description: '审核阶段 FIX 时需要整改的具体依据与要求（可选，但 FIX 强烈建议填写）' },
        report: { type: 'object', additionalProperties: true, description: '仅当执行阶段交付方式为报告（report）且 kind=READY 时必填：符合派发消息要求的 JSON 报告对象' },
      },
      required: ['taskId', 'kind', 'summary'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        try { return [{ type: 'text', text: JSON.stringify(value) }] } catch { return [{ type: 'text', text: String(value) }] }
      },
    },
    async execute(args, exec) {
      try {
        const agent = exec?.agent
        if (!agent?.session) return { ok: false, error: 'no-agent', message: '此工具只能在 AgentCoord 派发的助手回合中调用' }
        const rootRaw = ctx.workingDirectory.get(agent.session)
        const root = canonicalWorkspace(rootRaw)
        if (!root) return { ok: false, error: 'invalid-workspace', message: '无法确定当前工作区' }
        const entry = ensureEntry(root)
        if (!entry) return { ok: false, error: 'invalid-workspace', message: '当前工作区无效' }
        if (entry.error) return { ok: false, error: 'state-unreadable', message: entry.error }
        const result = await entry.engine.submitFromTool(agent.id, args || {})
        if (result.ok) {
          // The accepted submission is the task's terminal result for this turn:
          // ask DSH to conclude the turn so the durable turn/end transition runs
          // even if the model would otherwise keep talking.
          try { exec.concludeTurn?.() } catch { /* older host builds: prompt still asks the model to stop */ }
          scheduleEntry(entry, 15)
        }
        return result
      } catch (error) {
        return { ok: false, ...errorReply(error) }
      }
    },
  }
  try {
    const toolDisposer = ctx.tools.register(submitTool)
    if (typeof toolDisposer === 'function') disposers.push(toolDisposer)
  } catch (error) {
    hostLastError = `无法注册 agentcoord_submit 工具：${cleanError(error)}`
  }

  // ---- DSH tool: agentcoord_team (主控 Agent 自主查看岗位 / 校验 / 组建团队) ----
  const teamTool = {
    name: 'agentcoord_team',
    description: '主控 Agent 用来查看岗位（岗位只是名称和职责描述，不绑定会话或人数）、预览团队计划、或提交团队计划立即组建团队并启动任务。action=status 返回当前岗位/团队/任务概览；action=plan 校验并规范化团队计划（不产生副作用）；action=apply 应用计划：按 team[].target 为每个岗位创建对应数量的新 DSH 会话（不复用岗位旧会话），默认立即入队执行。团队计划 JSON 结构：{requestId,name,mode:"provision"|"lazy",controller:{responsibility},team:[{key,name,target,description?}],limits:{maxWorkers,maxInFlight},brief:{goal,acceptance},tasks:[{key,title?,goal,acceptance?,priority?,dependsOn?,scopes?,stages:[{role,mode:"work"|"review",output?:"git"|"report"}]}]}；team[].name 若与现有岗位名称一致则引用该岗位，description 只在新建岗位时使用。你可以根据用户需求自主决定岗位、人数、任务拆分、流程与审核角色；用户在「组队」表单里手动填写时等同于此接口。托管会话固定使用 oai/deepseek-v4.1-flash。',
    parameters: {
      type: 'object',
      properties: {
        action: { type: 'string', enum: ['status', 'plan', 'apply'], description: 'status=概览；plan=只校验计划；apply=创建团队并启动' },
        plan: { type: 'object', additionalProperties: true, description: 'action=plan/apply 时的团队计划 JSON 对象' },
        planDigest: { type: 'string', description: '可选：先 preview 得到的计划摘要，提供时会校验计划未被改动' },
        enqueue: { type: 'boolean', description: 'action=apply 时是否立即入队任务，默认 true' },
      },
      required: ['action'],
      additionalProperties: false,
    },
    output: {
      schema: { type: 'object', additionalProperties: true },
      render(_args, value) {
        try { return [{ type: 'text', text: JSON.stringify(value) }] } catch { return [{ type: 'text', text: String(value) }] }
      },
    },
    async execute(args, exec) {
      try {
        const agent = exec?.agent
        if (!agent?.session) return { ok: false, error: 'no-agent', message: '此工具只能由 AgentCoord 管理会话调用' }
        if (disposed) return { ok: false, error: 'plugin-unloaded', message: 'AgentCoord 已卸载' }
        const rootRaw = ctx.workingDirectory.get(agent.session)
        const root = canonicalWorkspace(rootRaw)
        if (!root) return { ok: false, error: 'invalid-workspace', message: '无法确定当前工作区' }
        if (!eligibleAgent(agent, root)) return { ok: false, error: 'not-available', message: '当前会话不可用于 AgentCoord 组队（仅当前工作区的普通顶层主控会话可用）' }
        const entry = ensureEntry(root)
        if (!entry) return { ok: false, error: 'invalid-workspace', message: '当前工作区无效' }
        if (entry.error) return { ok: false, error: 'state-unreadable', message: entry.error }
        const action = args && typeof args.action === 'string' ? args.action : ''
        if (action === 'status') {
          const now = Date.now()
          const view = viewFor(entry, agent.id, now)
          return {
            ok: true,
            version: VERSION,
            workspace: view.workspace,
            revision: view.revision,
            roles: Object.values(view.roles || {}).map((r) => ({ id: r.id, name: r.name, description: r.description || '' })),
            teams: (view.teams || []).map((t) => ({ id: t.id, name: t.name, status: t.status, brief: t.brief, roles: t.roles.map((r) => ({ id: r.roleId, name: r.name, target: r.target, ready: r.ready, failed: r.failed, gap: r.gap })) })),
            tasks: (view.tasks || []).filter((t) => !t.archived).map((t) => ({ id: t.id, seq: t.seq, title: t.title, state: t.state, teamId: t.teamId || null, stageText: t.stageText || '' })),
            settings: view.settings,
          }
        }
        if (action === 'plan' || action === 'apply') {
          if (!args.plan || typeof args.plan !== 'object' || Array.isArray(args.plan)) return { ok: false, error: 'invalid-team-plan', message: 'plan 必须是团队计划 JSON 对象' }
          const checked = planTeam(args.plan)
          if (!checked.ok) {
            const first = checked.errors && checked.errors[0]
            return { ok: false, error: 'invalid-team-plan', message: (first && first.message) || '团队计划无效', errors: checked.errors || [] }
          }
          if (action === 'plan') {
            return { ok: true, valid: true, plan: checked.plan, planDigest: checked.digest, summary: checked.summary, warnings: checked.warnings || [] }
          }
          if (args.planDigest && args.planDigest !== checked.digest) return { ok: false, error: 'stale-plan', message: '团队计划内容与预览时不一致，请重新调用 action=plan' }
          const enqueue = args.enqueue !== false
          const applied = entry.engine.applyTeam(args.plan, { enqueue, controllerId: agent.id }, Date.now())
          if (enqueue) scheduleEntry(entry, 25)
          return {
            ok: true,
            duplicate: !!applied.duplicate,
            message: '团队已组建' + (enqueue ? '并启动第一个任务' : '（暂未入队）'),
            teamId: applied.id,
            name: applied.name,
            mode: applied.mode,
            roles: applied.roles.map((r) => ({ id: r.roleId, name: r.name, target: r.target, description: r.description || '' })),
            slotCount: applied.slots.length,
            taskIds: applied.taskIds || [],
            warnings: applied.warnings || [],
          }
        }
        return { ok: false, error: 'unknown-action', message: 'action 只能是 status、plan 或 apply' }
      } catch (error) {
        return { ok: false, ...errorReply(error) }
      }
    },
  }
  try {
    const teamDisposer = ctx.tools.register(teamTool)
    if (typeof teamDisposer === 'function') disposers.push(teamDisposer)
  } catch (error) {
    hostLastError = `无法注册 agentcoord_team 工具：${cleanError(error)}`
  }

  // ---- DSH events -> engine ----
  const eventDisposers = []
  const on = (name, listener) => {
    try {
      const dispose = ctx.on(name, listener)
      if (typeof dispose === 'function') eventDisposers.push(dispose)
    } catch { /* event unavailable in this DSH build */ }
  }
  on('session/event', (session, event) => {
    if (disposed || !event?.type || !session?.id) return
    const type = event.type
    if (type !== 'turn/start' && type !== 'turn/end') return
    for (const entry of entries.values()) {
      if (entry.error) continue
      try {
        if (entry.engine.onSessionEvent(session.id, event)) scheduleEntry(entry, 20)
      } catch (error) {
        entry.lastHostError = cleanError(error)
      }
    }
  })
  const wakeByAgent = (agent) => {
    if (disposed) return
    if (!agent) { scheduleAll(80); return }
    for (const entry of entries.values()) {
      if (entry.error) continue
      if (eligibleAgent(agent, entry.workspace)) scheduleEntry(entry, 60)
    }
  }
  on('agent/status', (payload) => {
    const agent = payload?.agent
    const status = payload?.status
    if (status === 'idle' || status === 'disposed' || status === undefined) wakeByAgent(agent)
  })
  on('agent/created', (payload) => wakeByAgent(payload?.agent))
  on('agent/disposed', (payload) => {
    const agent = payload?.agent
    if (disposed || !agent?.id) return
    for (const entry of entries.values()) {
      if (entry.error) continue
      try {
        if (entry.engine.onAgentDisposed(agent.id)) scheduleEntry(entry, 40)
      } catch (error) { entry.lastHostError = cleanError(error) }
    }
  })

  ctx.effect(() => {
    try { bootAllBoards() } catch { /* ignore */ }
    for (const entry of entries.values()) restoreTeamSessions(entry).catch(() => {})
    scheduleAll(100)
    return () => {
      disposed = true
      for (const entry of entries.values()) {
        entry.disposed = true
        if (entry.timer) { clearTimeout(entry.timer); entry.timer = null }
        // Persist current state on unload; do not touch tasks.
        try { entry.store?.save(entry.engine.board) } catch { /* best effort */ }
      }
      for (const dispose of [...eventDisposers, ...disposers]) {
        try { dispose() } catch { /* ignore */ }
      }
    }
  })
}
