import { createHash } from 'node:crypto'

export const ROLE_TARGET_MAX = 50
export const TOTAL_SESSIONS_MAX = 50
export const MAX_IN_FLIGHT = 32
export const STAGES_MAX = 16
export const TASKS_MAX = 100
export const PLAN_MODES = Object.freeze(['provision', 'lazy'])
export const OUTPUT_TYPES = Object.freeze(['git', 'report'])

const KEY_PATTERN = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/
const TASK_PRIORITIES = ['low', 'normal', 'high']
const STAGE_MODES = ['work', 'review']
const PLAN_NAME_MAX = 60
const TEXT_MAX = 4000
const CONTROLLER_RESPONSIBILITY_MAX = 60
const RESOURCE_ITEM_MAX = 100
const RESOURCE_LIST_MAX = 16
const REPORT_CONTENT_MAX = 20000
const REPORT_EVIDENCE_MAX = 100
const REPORT_EVIDENCE_ITEM_MAX = 2000
const REPORT_ARTIFACTS_MAX = 100
const REPORT_ARTIFACT_ITEM_MAX = 1000

function pushError(errors, code, path, message) {
  errors.push({ code, path, message })
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

function sha256(value) {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

/**
 * Deterministic JSON serialization: object keys are emitted in sorted order,
 * arrays keep their order, undefined object fields are omitted, and undefined
 * array entries become null (matching JSON's array semantics).
 */
export function canonicalJson(value) {
  const stack = new Set()

  function serialize(input, key, inArray) {
    let current = input
    if (current !== null && (typeof current === 'object' || typeof current === 'bigint')) {
      const toJSON = current.toJSON
      if (typeof toJSON === 'function') current = toJSON.call(current, key)
    }
    if (current === null) return 'null'
    const type = typeof current
    if (type === 'string' || type === 'boolean') return JSON.stringify(current)
    if (type === 'number') return Number.isFinite(current) ? JSON.stringify(current) : 'null'
    if (type === 'bigint') throw new TypeError('Do not know how to serialize a BigInt')
    if (type === 'undefined' || type === 'function' || type === 'symbol') return undefined

    if (stack.has(current)) throw new TypeError('Converting circular structure to JSON')
    stack.add(current)
    let result
    try {
      if (Array.isArray(current)) {
        const parts = []
        for (let i = 0; i < current.length; i++) {
          const item = serialize(current[i], String(i), true)
          parts.push(item === undefined ? 'null' : item)
        }
        result = `[${parts.join(',')}]`
      } else {
        const parts = []
        for (const name of Object.keys(current).sort()) {
          const item = serialize(current[name], name, false)
          if (item !== undefined) parts.push(`${JSON.stringify(name)}:${item}`)
        }
        result = `{${parts.join(',')}}`
      }
    } finally {
      stack.delete(current)
    }
    return result
  }

  const result = serialize(value, '', false)
  return result === undefined ? 'null' : result
}

function normalizeWriteScopes(raw, path, errors) {
  if (raw === undefined) return []
  if (!Array.isArray(raw)) {
    pushError(errors, 'invalid-write-scopes', path, 'scopes 必须是字符串数组')
    return []
  }
  const scopes = []
  const seen = new Set()
  for (let i = 0; i < raw.length; i++) {
    const itemPath = `${path}[${i}]`
    if (typeof raw[i] !== 'string') {
      pushError(errors, 'invalid-write-scope', itemPath, '写入范围必须是字符串')
      continue
    }
    let value = raw[i].trim().replace(/\\/g, '/')
    while (value.startsWith('./')) value = value.slice(2)
    if (value.startsWith('/') || /^[A-Za-z]:/.test(value)) {
      pushError(errors, 'write-scope-absolute', itemPath, `写入范围必须是工作区内的相对路径：${raw[i]}`)
      continue
    }
    while (value.endsWith('/')) value = value.slice(0, -1)
    if (!value) continue
    if (value.split('/').includes('..')) {
      pushError(errors, 'write-scope-traversal', itemPath, `写入范围不能包含 .. 路径段：${raw[i]}`)
      continue
    }
    if (!seen.has(value)) {
      seen.add(value)
      scopes.push(value)
    }
  }
  return scopes
}

function normalizeResourceList(raw, path, errors) {
  if (raw === undefined) return { items: [], tooMany: false }
  if (!Array.isArray(raw)) {
    pushError(errors, 'invalid-resources', path, 'resources 必须是字符串数组')
    return { items: [], tooMany: false }
  }
  const items = []
  const seen = new Set()
  for (let i = 0; i < raw.length; i++) {
    const itemPath = `${path}[${i}]`
    if (typeof raw[i] !== 'string') {
      pushError(errors, 'invalid-resource', itemPath, 'resource 必须是字符串')
      continue
    }
    const value = raw[i].trim()
    if (!value) {
      pushError(errors, 'resource-required', itemPath, 'resource 不能为空')
      continue
    }
    if (value.length > RESOURCE_ITEM_MAX) {
      pushError(errors, 'resource-too-long', itemPath, `单个 resource 不能超过 ${RESOURCE_ITEM_MAX} 个字符`)
      continue
    }
    if (!seen.has(value)) {
      seen.add(value)
      items.push(value)
    }
  }
  const tooMany = items.length > RESOURCE_LIST_MAX
  if (tooMany) pushError(errors, 'too-many-resources', path, `每个 resources 列表最多包含 ${RESOURCE_LIST_MAX} 个资源`)
  return { items, tooMany }
}

function invalidPlanResult(errors, warnings) {
  return { ok: false, errors, warnings, plan: null, digest: null, summary: null }
}

function planTeamImpl(input) {
  const errors = []
  const warnings = []

  if (!isRecord(input)) {
    pushError(errors, 'plan-not-object', '', '团队计划必须是一个对象')
    return invalidPlanResult(errors, warnings)
  }

  // requestId
  let requestId = ''
  if (input.requestId === undefined) {
    pushError(errors, 'request-id-required', 'requestId', 'requestId 必填且不能为空')
  } else if (typeof input.requestId !== 'string') {
    pushError(errors, 'invalid-request-id', 'requestId', 'requestId 必须是非空字符串')
  } else {
    requestId = input.requestId.trim()
    if (!requestId) {
      pushError(errors, 'request-id-required', 'requestId', 'requestId 必填且不能为空')
    } else if (requestId.length > 120) {
      pushError(errors, 'request-id-too-long', 'requestId', 'requestId 不能超过 120 个字符')
    }
  }

  // name (defaults to requestId)
  let name = ''
  if (input.name === undefined) {
    name = requestId
    if (name && name.length > PLAN_NAME_MAX) {
      pushError(errors, 'name-too-long', 'name', `name 默认取 requestId，但不能超过 ${PLAN_NAME_MAX} 个字符`)
    }
  } else if (typeof input.name !== 'string') {
    pushError(errors, 'invalid-name', 'name', 'name 必须是字符串')
  } else {
    name = input.name.trim()
    if (!name) {
      pushError(errors, 'name-required', 'name', 'name 不能为空')
    } else if (name.length > PLAN_NAME_MAX) {
      pushError(errors, 'name-too-long', 'name', `name 不能超过 ${PLAN_NAME_MAX} 个字符`)
    }
  }

  // mode
  let mode = 'lazy'
  if (input.mode !== undefined) {
    if (typeof input.mode !== 'string' || !PLAN_MODES.includes(input.mode)) {
      pushError(errors, 'invalid-plan-mode', 'mode', `mode 只允许 ${PLAN_MODES.join(' 或 ')}`)
    } else {
      mode = input.mode
    }
  }

  // controller (session is deliberately ignored)
  let responsibility = ''
  if (input.controller !== undefined) {
    if (!isRecord(input.controller)) {
      pushError(errors, 'invalid-controller', 'controller', 'controller 必须是对象')
    } else {
      const rawResponsibility = input.controller.responsibility
      if (rawResponsibility !== undefined) {
        if (typeof rawResponsibility !== 'string') {
          pushError(errors, 'invalid-controller-responsibility', 'controller.responsibility', 'controller.responsibility 必须是字符串')
        } else {
          responsibility = rawResponsibility.trim()
          if (responsibility.length > CONTROLLER_RESPONSIBILITY_MAX) {
            pushError(errors, 'controller-responsibility-too-long', 'controller.responsibility', `controller.responsibility 不能超过 ${CONTROLLER_RESPONSIBILITY_MAX} 个字符`)
          }
        }
      }
    }
  }

  // team
  const team = []
  const declaredRoles = new Set()
  const roleTargets = new Map()
  const seenTeamNames = new Set()
  let targetSum = 0

  if (input.team === undefined) {
    pushError(errors, 'team-required', 'team', 'team 必填且至少包含 1 个角色')
  } else if (!Array.isArray(input.team)) {
    pushError(errors, 'invalid-team', 'team', 'team 必须是数组')
  } else {
    if (input.team.length === 0) pushError(errors, 'team-required', 'team', 'team 至少包含 1 个角色')
    if (input.team.length > ROLE_TARGET_MAX) pushError(errors, 'team-too-many', 'team', `team 最多包含 ${ROLE_TARGET_MAX} 个角色`)

    for (let i = 0; i < input.team.length; i++) {
      const raw = input.team[i]
      const base = `team[${i}]`
      if (!isRecord(raw)) {
        pushError(errors, 'invalid-team-entry', base, '团队角色必须是对象')
        continue
      }

      let key = ''
      let keyValid = false
      if (typeof raw.key !== 'string' || !KEY_PATTERN.test(raw.key)) {
        pushError(errors, 'invalid-team-key', `${base}.key`, '角色 key 必须匹配 ^[A-Za-z][A-Za-z0-9_-]{0,31}$')
      } else {
        key = raw.key
        keyValid = true
        if (declaredRoles.has(key)) pushError(errors, 'duplicate-team-key', `${base}.key`, `角色 key 重复：${key}`)
        else declaredRoles.add(key)
      }

      let displayName = ''
      if (typeof raw.name !== 'string') {
        pushError(errors, 'invalid-team-name', `${base}.name`, '角色 name 必须是非空字符串')
      } else {
        displayName = raw.name.trim()
        if (!displayName) pushError(errors, 'team-name-required', `${base}.name`, '角色 name 不能为空')
        else if (displayName.length > PLAN_NAME_MAX) pushError(errors, 'team-name-too-long', `${base}.name`, `角色 name 不能超过 ${PLAN_NAME_MAX} 个字符`)
      }
      if (displayName) {
        const lower = displayName.toLowerCase()
        if (seenTeamNames.has(lower)) pushError(errors, 'duplicate-team-name', `${base}.name`, `角色 name 重复（忽略大小写）：${displayName}`)
        else seenTeamNames.add(lower)
      }

      let description = ''
      if (raw.description !== undefined) {
        if (typeof raw.description !== 'string') {
          pushError(errors, 'invalid-role-description', `${base}.description`, '角色 description 必须是字符串')
        } else {
          description = raw.description.trim()
          if (description.length > 2000) pushError(errors, 'role-description-too-long', `${base}.description`, '角色 description 不能超过 2000 个字符')
        }
      }

      let target = 0
      let targetValid = false
      if (!Number.isInteger(raw.target) || raw.target < 1 || raw.target > ROLE_TARGET_MAX) {
        pushError(errors, 'invalid-role-target', `${base}.target`, `角色 target 必须是 1 到 ${ROLE_TARGET_MAX} 之间的整数`)
      } else {
        target = raw.target
        targetValid = true
        targetSum += target
      }

      if (keyValid && !roleTargets.has(key)) roleTargets.set(key, targetValid ? target : 0)
      const teamEntry = { key, name: displayName, target }
      if (description) teamEntry.description = description
      team.push(teamEntry)
    }
  }

  if (targetSum > TOTAL_SESSIONS_MAX) {
    pushError(errors, 'total-target-exceeded', 'team', `所有角色的 target 总和不能超过 ${TOTAL_SESSIONS_MAX}`)
  }

  // limits
  let rawLimits = null
  if (input.limits !== undefined) {
    if (!isRecord(input.limits)) pushError(errors, 'invalid-limits', 'limits', 'limits 必须是对象')
    else rawLimits = input.limits
  }

  const minimumWorkers = targetSum > 0 ? targetSum : 1
  let maxWorkers = minimumWorkers
  if (rawLimits && rawLimits.maxWorkers !== undefined) {
    if (!Number.isInteger(rawLimits.maxWorkers)) {
      pushError(errors, 'invalid-max-workers', 'limits.maxWorkers', 'maxWorkers 必须是整数')
    } else {
      maxWorkers = rawLimits.maxWorkers
      if (maxWorkers < minimumWorkers) pushError(errors, 'max-workers-too-small', 'limits.maxWorkers', `maxWorkers 不能小于总 target ${minimumWorkers}`)
      if (maxWorkers > ROLE_TARGET_MAX) pushError(errors, 'max-workers-too-large', 'limits.maxWorkers', `maxWorkers 不能超过 ${ROLE_TARGET_MAX}`)
    }
  } else if (maxWorkers > ROLE_TARGET_MAX) {
    pushError(errors, 'max-workers-too-large', 'limits.maxWorkers', `maxWorkers 默认取总 target，不能超过 ${ROLE_TARGET_MAX}`)
  }

  const effectiveMaxWorkers = Math.min(ROLE_TARGET_MAX, Math.max(1, maxWorkers))
  const defaultInFlight = Math.min(effectiveMaxWorkers, 6)
  let maxInFlight = defaultInFlight
  if (rawLimits && rawLimits.maxInFlight !== undefined) {
    if (!Number.isInteger(rawLimits.maxInFlight)) {
      pushError(errors, 'invalid-max-in-flight', 'limits.maxInFlight', 'maxInFlight 必须是整数')
    } else {
      maxInFlight = rawLimits.maxInFlight
      if (maxInFlight < 1) pushError(errors, 'max-in-flight-out-of-range', 'limits.maxInFlight', 'maxInFlight 必须至少为 1')
      if (maxInFlight > MAX_IN_FLIGHT) pushError(errors, 'max-in-flight-too-large', 'limits.maxInFlight', `maxInFlight 不能超过 ${MAX_IN_FLIGHT}`)
      if (maxInFlight > effectiveMaxWorkers) pushError(errors, 'max-in-flight-exceeds-max-workers', 'limits.maxInFlight', 'maxInFlight 不能超过 maxWorkers')
    }
  }

  // brief
  let briefGoal = ''
  let briefAcceptance = ''
  if (input.brief === undefined) {
    pushError(errors, 'brief-required', 'brief', 'brief 必填')
  } else if (!isRecord(input.brief)) {
    pushError(errors, 'invalid-brief', 'brief', 'brief 必须是对象')
  } else {
    const rawGoal = input.brief.goal
    if (rawGoal === undefined) {
      pushError(errors, 'brief-goal-required', 'brief.goal', 'brief.goal 必填且不能为空')
    } else if (typeof rawGoal !== 'string') {
      pushError(errors, 'invalid-brief-goal', 'brief.goal', 'brief.goal 必须是非空字符串')
    } else {
      briefGoal = rawGoal.trim()
      if (!briefGoal) pushError(errors, 'brief-goal-required', 'brief.goal', 'brief.goal 必填且不能为空')
      else if (briefGoal.length > TEXT_MAX) pushError(errors, 'brief-goal-too-long', 'brief.goal', `brief.goal 不能超过 ${TEXT_MAX} 个字符`)
    }

    const rawAcceptance = input.brief.acceptance
    if (rawAcceptance === undefined) {
      pushError(errors, 'brief-acceptance-required', 'brief.acceptance', 'brief.acceptance 必填且不能为空')
    } else if (typeof rawAcceptance !== 'string') {
      pushError(errors, 'invalid-brief-acceptance', 'brief.acceptance', 'brief.acceptance 必须是非空字符串')
    } else {
      briefAcceptance = rawAcceptance.trim()
      if (!briefAcceptance) pushError(errors, 'brief-acceptance-required', 'brief.acceptance', 'brief.acceptance 必填且不能为空')
      else if (briefAcceptance.length > TEXT_MAX) pushError(errors, 'brief-acceptance-too-long', 'brief.acceptance', `brief.acceptance 不能超过 ${TEXT_MAX} 个字符`)
    }
  }

  // tasks
  const tasks = []
  const taskInfos = []
  const taskKeys = new Set()
  const firstTaskByKey = new Map()

  if (input.tasks === undefined) {
    pushError(errors, 'tasks-required', 'tasks', 'tasks 必填且至少包含 1 个任务')
  } else if (!Array.isArray(input.tasks)) {
    pushError(errors, 'invalid-tasks', 'tasks', 'tasks 必须是数组')
  } else {
    if (input.tasks.length === 0) pushError(errors, 'tasks-required', 'tasks', 'tasks 至少包含 1 个任务')
    if (input.tasks.length > TASKS_MAX) pushError(errors, 'tasks-too-many', 'tasks', `tasks 最多包含 ${TASKS_MAX} 个任务`)

    for (let i = 0; i < input.tasks.length; i++) {
      const raw = input.tasks[i]
      const base = `tasks[${i}]`
      if (!isRecord(raw)) {
        pushError(errors, 'invalid-task', base, '任务必须是对象')
        continue
      }

      let key = ''
      let keyValid = false
      if (typeof raw.key !== 'string' || !KEY_PATTERN.test(raw.key)) {
        pushError(errors, 'invalid-task-key', `${base}.key`, '任务 key 必须匹配 ^[A-Za-z][A-Za-z0-9_-]{0,31}$')
      } else {
        key = raw.key
        keyValid = true
        if (taskKeys.has(key)) {
          pushError(errors, 'duplicate-task-key', `${base}.key`, `任务 key 重复：${key}`)
        } else {
          taskKeys.add(key)
        }
      }

      let title = key
      if (raw.title !== undefined) {
        if (typeof raw.title !== 'string') {
          pushError(errors, 'invalid-task-title', `${base}.title`, '任务 title 必须是字符串')
        } else {
          const trimmedTitle = raw.title.trim()
          if (trimmedTitle) title = trimmedTitle
        }
      }

      let goal = ''
      if (raw.goal === undefined) {
        pushError(errors, 'task-goal-required', `${base}.goal`, '任务 goal 必填且不能为空')
      } else if (typeof raw.goal !== 'string') {
        pushError(errors, 'invalid-task-goal', `${base}.goal`, '任务 goal 必须是非空字符串')
      } else {
        goal = raw.goal.trim()
        if (!goal) pushError(errors, 'task-goal-required', `${base}.goal`, '任务 goal 必填且不能为空')
        else if (goal.length > TEXT_MAX) pushError(errors, 'task-goal-too-long', `${base}.goal`, `任务 goal 不能超过 ${TEXT_MAX} 个字符`)
      }

      let acceptance = ''
      if (raw.acceptance !== undefined) {
        if (typeof raw.acceptance !== 'string') {
          pushError(errors, 'invalid-task-acceptance', `${base}.acceptance`, '任务 acceptance 必须是字符串')
        } else {
          acceptance = raw.acceptance.trim()
          if (acceptance.length > TEXT_MAX) pushError(errors, 'task-acceptance-too-long', `${base}.acceptance`, `任务 acceptance 不能超过 ${TEXT_MAX} 个字符`)
        }
      }

      let priority = 'normal'
      if (raw.priority !== undefined) {
        if (typeof raw.priority !== 'string' || !TASK_PRIORITIES.includes(raw.priority)) {
          pushError(errors, 'invalid-task-priority', `${base}.priority`, `任务 priority 只允许 ${TASK_PRIORITIES.join('/')}`)
        } else {
          priority = raw.priority
        }
      }

      const dependsOn = []
      if (raw.dependsOn !== undefined) {
        if (!Array.isArray(raw.dependsOn)) {
          pushError(errors, 'invalid-depends-on', `${base}.dependsOn`, 'dependsOn 必须是字符串数组')
        } else {
          const seenDependencies = new Set()
          for (let j = 0; j < raw.dependsOn.length; j++) {
            const dependency = raw.dependsOn[j]
            if (typeof dependency !== 'string') {
              pushError(errors, 'invalid-dependency', `${base}.dependsOn[${j}]`, '依赖项必须是任务 key 字符串')
              continue
            }
            if (!seenDependencies.has(dependency)) {
              seenDependencies.add(dependency)
              dependsOn.push(dependency)
            }
          }
        }
      }

      // A normalized plan (returned by team-plan and re-submitted by the UI on
      // apply) carries writeScopes; author input uses the shorter scopes key.
      // Normalizing the normalized plan must be a fixed point so the digest
      // checked by team-apply cannot disagree with the preview digest.
      const rawScopes = raw.scopes !== undefined ? raw.scopes : raw.writeScopes
      const writeScopes = normalizeWriteScopes(rawScopes, `${base}.${raw.scopes !== undefined ? 'scopes' : 'writeScopes'}`, errors)
      const taskResources = normalizeResourceList(raw.resources, `${base}.resources`, errors)
      const stages = []

      if (raw.stages === undefined) {
        pushError(errors, 'stages-required', `${base}.stages`, '任务至少包含 1 个阶段')
      } else if (!Array.isArray(raw.stages)) {
        pushError(errors, 'invalid-stages', `${base}.stages`, 'stages 必须是数组')
      } else {
        if (raw.stages.length === 0) pushError(errors, 'stages-required', `${base}.stages`, '任务至少包含 1 个阶段')
        if (raw.stages.length > STAGES_MAX) pushError(errors, 'stages-too-many', `${base}.stages`, `每个任务最多包含 ${STAGES_MAX} 个阶段`)

        let sawWork = false
        const workRolesBefore = new Set()
        for (let j = 0; j < raw.stages.length; j++) {
          const rawStage = raw.stages[j]
          const stageBase = `${base}.stages[${j}]`
          if (!isRecord(rawStage)) {
            pushError(errors, 'invalid-stage', stageBase, '阶段必须是对象')
            continue
          }

          const role = typeof rawStage.role === 'string' ? rawStage.role : ''
          if (!role || !declaredRoles.has(role)) {
            pushError(errors, 'unknown-role', `${stageBase}.role`, role ? `未声明的角色：${role}` : '阶段必须声明已存在的角色 key')
          }

          let stageMode = 'work'
          let modeValid = true
          if (rawStage.mode !== undefined) {
            if (STAGE_MODES.includes(rawStage.mode)) stageMode = rawStage.mode
            else {
              modeValid = false
              pushError(errors, 'invalid-stage-mode', `${stageBase}.mode`, "阶段 mode 只允许 'work' 或 'review'")
            }
          }

          let output = null
          if (stageMode === 'review') {
            output = null
          } else if (rawStage.output === undefined) {
            output = 'git'
          } else if (OUTPUT_TYPES.includes(rawStage.output)) {
            output = rawStage.output
          } else {
            pushError(errors, 'invalid-stage-output', `${stageBase}.output`, "work 阶段的 output 只允许 'git' 或 'report'")
            output = 'git'
          }

          const stageResources = normalizeResourceList(rawStage.resources, `${stageBase}.resources`, errors).items
          stages.push({ role, mode: stageMode, output, resources: stageResources })

          if (modeValid && stageMode === 'review') {
            if (!sawWork) pushError(errors, 'review-without-input', `${stageBase}.mode`, '审核阶段前必须有 work 阶段作为输入')
            if (workRolesBefore.has(role) && roleTargets.has(role) && roleTargets.get(role) < 2) {
              pushError(errors, 'self-review-impossible', `${stageBase}.role`, `角色 ${role} 的 target 小于 2，不能自审自己的交付`)
            }
          }
          if (modeValid && stageMode === 'work') {
            sawWork = true
            workRolesBefore.add(role)
          }
        }
      }

      // A task's resources are the task-level resources followed by every stage's resources.
      const mergedResources = []
      const seenResources = new Set()
      for (const item of taskResources.items) {
        if (!seenResources.has(item)) {
          seenResources.add(item)
          mergedResources.push(item)
        }
      }
      for (const stage of stages) {
        for (const item of stage.resources) {
          if (!seenResources.has(item)) {
            seenResources.add(item)
            mergedResources.push(item)
          }
        }
      }
      if (mergedResources.length > RESOURCE_LIST_MAX && !taskResources.tooMany) {
        pushError(errors, 'too-many-resources', `${base}.resources`, `任务与阶段合并后的 resources 不能超过 ${RESOURCE_LIST_MAX} 个`)
      }

      tasks.push({ key, title, goal, acceptance, priority, dependsOn, writeScopes, resources: mergedResources, stages })
      const info = { index: i, key, dependsOn }
      taskInfos.push(info)
      if (keyValid && !firstTaskByKey.has(key)) firstTaskByKey.set(key, info)
    }
  }

  // dependency existence and self-dependency checks
  for (const info of taskInfos) {
    for (let j = 0; j < info.dependsOn.length; j++) {
      const dependency = info.dependsOn[j]
      const path = `tasks[${info.index}].dependsOn[${j}]`
      if (info.key && dependency === info.key) {
        pushError(errors, 'self-dependency', path, `任务 ${info.key} 不能依赖自身`)
      } else if (!taskKeys.has(dependency)) {
        pushError(errors, 'dependency-not-found', path, `依赖的任务不存在：${dependency}`)
      }
    }
  }

  // Kahn's algorithm: any node left with nonzero indegree participates in, or is blocked by, a cycle.
  const indegree = new Map()
  const adjacency = new Map()
  for (const key of firstTaskByKey.keys()) {
    indegree.set(key, 0)
    adjacency.set(key, [])
  }
  for (const [key, info] of firstTaskByKey) {
    for (const dependency of info.dependsOn) {
      if (dependency === key || !firstTaskByKey.has(dependency)) continue
      adjacency.get(dependency).push(key)
      indegree.set(key, indegree.get(key) + 1)
    }
  }
  const queue = []
  for (const [key, degree] of indegree) if (degree === 0) queue.push(key)
  let visited = 0
  for (let q = 0; q < queue.length; q++) {
    const key = queue[q]
    visited += 1
    for (const next of adjacency.get(key)) {
      const degree = indegree.get(next) - 1
      indegree.set(next, degree)
      if (degree === 0) queue.push(next)
    }
  }
  if (visited < firstTaskByKey.size) {
    const remaining = [...firstTaskByKey.keys()].filter((key) => indegree.get(key) > 0)
    const firstInfo = remaining.map((key) => firstTaskByKey.get(key)).sort((a, b) => a.index - b.index)[0]
    pushError(errors, 'dependency-cycle', `tasks[${firstInfo.index}].dependsOn`, `任务依赖图存在环（涉及：${remaining.join('、')}）`)
  }

  if (errors.length > 0) return invalidPlanResult(errors, warnings)

  const outputs = { git: 0, report: 0 }
  for (const task of tasks) {
    for (const stage of task.stages) {
      if (stage.mode === 'work') outputs[stage.output] += 1
    }
  }

  const normalizedPlan = {
    requestId,
    name,
    mode,
    controller: { responsibility },
    team,
    limits: { maxWorkers, maxInFlight },
    brief: { goal: briefGoal, acceptance: briefAcceptance },
    tasks,
  }
  const digest = sha256(canonicalJson(normalizedPlan))
  const summary = {
    roles: team.length,
    tasks: tasks.length,
    workers: targetSum,
    maxWorkers,
    maxInFlight,
    outputs,
  }
  return { ok: true, errors, warnings, plan: normalizedPlan, digest, summary }
}

export function planTeam(input) {
  try {
    return planTeamImpl(input)
  } catch {
    return invalidPlanResult(
      [{ code: 'plan-validation-failed', path: '', message: '计划校验过程中发生意外错误' }],
      [],
    )
  }
}

function validateReportImpl(input) {
  const errors = []
  if (!isRecord(input)) {
    pushError(errors, 'report-not-object', '', '报告必须是一个对象')
    return { ok: false, errors, report: { content: '', evidence: [], artifacts: [] } }
  }

  let content = ''
  if (input.content === undefined) {
    pushError(errors, 'content-required', 'content', 'content 必填且必须是非空字符串')
  } else if (typeof input.content !== 'string') {
    pushError(errors, 'invalid-content', 'content', 'content 必须是非空字符串')
  } else {
    content = input.content.trim()
    if (!content) pushError(errors, 'content-required', 'content', 'content 必填且不能为空')
    else if (content.length > REPORT_CONTENT_MAX) pushError(errors, 'content-too-long', 'content', `content 不能超过 ${REPORT_CONTENT_MAX} 个字符`)
  }

  const evidence = []
  if (input.evidence === undefined) {
    pushError(errors, 'evidence-required', 'evidence', 'evidence 必填且至少包含 1 项证据')
  } else if (!Array.isArray(input.evidence)) {
    pushError(errors, 'invalid-evidence', 'evidence', 'evidence 必须是字符串数组')
  } else {
    if (input.evidence.length === 0) pushError(errors, 'evidence-required', 'evidence', 'evidence 至少包含 1 项证据')
    if (input.evidence.length > REPORT_EVIDENCE_MAX) pushError(errors, 'too-many-evidence', 'evidence', `evidence 最多包含 ${REPORT_EVIDENCE_MAX} 项`)
    for (let i = 0; i < input.evidence.length; i++) {
      const item = input.evidence[i]
      if (typeof item !== 'string') {
        pushError(errors, 'invalid-evidence-item', `evidence[${i}]`, '证据项必须是非空字符串')
        evidence.push('')
        continue
      }
      const value = item.trim()
      evidence.push(value)
      if (!value) pushError(errors, 'evidence-item-required', `evidence[${i}]`, '证据项不能为空')
      else if (value.length > REPORT_EVIDENCE_ITEM_MAX) pushError(errors, 'evidence-item-too-long', `evidence[${i}]`, `单项证据不能超过 ${REPORT_EVIDENCE_ITEM_MAX} 个字符`)
    }
  }

  const artifacts = []
  if (input.artifacts !== undefined) {
    if (!Array.isArray(input.artifacts)) {
      pushError(errors, 'invalid-artifacts', 'artifacts', 'artifacts 必须是字符串数组')
    } else {
      if (input.artifacts.length > REPORT_ARTIFACTS_MAX) pushError(errors, 'too-many-artifacts', 'artifacts', `artifacts 最多包含 ${REPORT_ARTIFACTS_MAX} 项`)
      for (let i = 0; i < input.artifacts.length; i++) {
        const item = input.artifacts[i]
        if (typeof item !== 'string') {
          pushError(errors, 'invalid-artifact', `artifacts[${i}]`, '产物路径必须是非空字符串')
          artifacts.push('')
          continue
        }
        const value = item.trim()
        artifacts.push(value)
        if (!value) pushError(errors, 'artifact-required', `artifacts[${i}]`, '产物路径不能为空')
        else if (value.length > REPORT_ARTIFACT_ITEM_MAX) pushError(errors, 'artifact-too-long', `artifacts[${i}]`, `单个产物路径不能超过 ${REPORT_ARTIFACT_ITEM_MAX} 个字符`)
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    report: { content, evidence, artifacts },
  }
}

export function validateReport(input) {
  try {
    return validateReportImpl(input)
  } catch {
    return {
      ok: false,
      errors: [{ code: 'report-validation-failed', path: '', message: '报告校验过程中发生意外错误' }],
      report: { content: '', evidence: [], artifacts: [] },
    }
  }
}

export function reportDigest(report) {
  const normalized = validateReport(report).report
  return sha256(canonicalJson({
    content: normalized.content,
    evidence: normalized.evidence,
    artifacts: normalized.artifacts,
  }))
}
