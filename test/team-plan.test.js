import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  ROLE_TARGET_MAX,
  TOTAL_SESSIONS_MAX,
  MAX_IN_FLIGHT,
  STAGES_MAX,
  TASKS_MAX,
  PLAN_MODES,
  OUTPUT_TYPES,
  canonicalJson,
  planTeam,
  validateReport,
  reportDigest,
} from '../lib/team-plan.js'

function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex')
}

function clone(value) {
  return structuredClone(value)
}

function codes(result) {
  return result.errors.map((error) => error.code)
}

function hasError(result, code, path) {
  return result.errors.some((error) => error.code === code && (path === undefined || error.path === path))
}

function assertInvalid(result, code, path) {
  assert.equal(result.ok, false)
  assert.equal(result.plan, null)
  assert.equal(result.digest, null)
  assert.equal(result.summary, null)
  assert.ok(result.errors.length > 0)
  if (code !== undefined) assert.ok(hasError(result, code, path), `expected ${code}${path ? ` at ${path}` : ''}, got ${JSON.stringify(result.errors)}`)
}

function examplePlan() {
  return {
    requestId: 'feature-42-v1',
    controller: { session: 'caller', responsibility: '产品经理' },
    team: [
      { key: 'fe', name: '前端', target: 3 },
      { key: 'be', name: '后端', target: 3 },
      { key: 'qa', name: 'QA', target: 3 },
      { key: 'int', name: '集成', target: 1 },
    ],
    limits: { maxWorkers: 10, maxInFlight: 6 },
    brief: { goal: '完成订单查询', acceptance: '空结果及错误均有明确提示' },
    tasks: [
      {
        key: 'api',
        goal: '实现查询接口',
        scopes: ['src/api/orders'],
        stages: [
          { role: 'be', mode: 'work', output: 'git' },
          { role: 'qa', mode: 'review' },
        ],
      },
      {
        key: 'page',
        goal: '实现查询页',
        scopes: ['src/ui/orders'],
        stages: [
          { role: 'fe', mode: 'work', output: 'git' },
          { role: 'qa', mode: 'review' },
        ],
      },
      {
        key: 'check',
        dependsOn: ['api', 'page'],
        goal: '对同一集成版本执行联调并提交测试报告',
        stages: [{ role: 'int', mode: 'work', output: 'report' }],
      },
    ],
  }
}

function singleRolePlan(options = {}) {
  const plan = {
    requestId: 'req-1',
    team: [{ key: 'dev', name: '开发', target: options.target ?? 2 }],
    brief: { goal: '交付功能', acceptance: '验收通过' },
    tasks: [{
      key: 'task',
      goal: '完成工作',
      stages: options.stages ?? [{ role: 'dev', mode: 'work' }],
    }],
  }
  if (options.limits !== undefined) plan.limits = options.limits
  return plan
}

function reverseKeys(value) {
  if (Array.isArray(value)) return value.map(reverseKeys)
  if (value !== null && typeof value === 'object') {
    const result = {}
    for (const key of Object.keys(value).reverse()) result[key] = reverseKeys(value[key])
    return result
  }
  return value
}

test('constants and canonicalJson contract', () => {
  assert.equal(ROLE_TARGET_MAX, 50)
  assert.equal(TOTAL_SESSIONS_MAX, 50)
  assert.equal(MAX_IN_FLIGHT, 32)
  assert.equal(STAGES_MAX, 16)
  assert.equal(TASKS_MAX, 100)
  assert.deepEqual(PLAN_MODES, ['provision', 'lazy'])
  assert.deepEqual(OUTPUT_TYPES, ['git', 'report'])

  const input = {
    z: null,
    a: { d: undefined, c: [3, undefined, { y: 1, x: 2 }] },
    '10': 'ten',
    '2': 'two',
    b: undefined,
    n: Number.NaN,
  }
  assert.equal(
    canonicalJson(input),
    '{"10":"ten","2":"two","a":{"c":[3,null,{"x":2,"y":1}]},"n":null,"z":null}',
  )
  assert.equal(canonicalJson({ b: 1, a: 2 }), '{"a":2,"b":1}')
  assert.equal(canonicalJson([{ b: 1, a: 2 }, [2, 1]]), '[{"a":2,"b":1},[2,1]]')
  assert.equal(canonicalJson({ a: undefined }), '{}')
  assert.equal(canonicalJson([undefined, null]), '[null,null]')
  assert.equal(canonicalJson(undefined), 'null')
})

test('design document example passes verbatim and normalizes to the expected contract', () => {
  const result = planTeam(examplePlan())
  assert.equal(result.ok, true, JSON.stringify(result.errors))
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.warnings, [])
  assert.deepEqual(result.plan, {
    requestId: 'feature-42-v1',
    name: 'feature-42-v1',
    mode: 'lazy',
    controller: { responsibility: '产品经理' },
    team: [
      { key: 'fe', name: '前端', target: 3 },
      { key: 'be', name: '后端', target: 3 },
      { key: 'qa', name: 'QA', target: 3 },
      { key: 'int', name: '集成', target: 1 },
    ],
    limits: { maxWorkers: 10, maxInFlight: 6 },
    brief: { goal: '完成订单查询', acceptance: '空结果及错误均有明确提示' },
    tasks: [
      {
        key: 'api',
        title: 'api',
        goal: '实现查询接口',
        acceptance: '',
        priority: 'normal',
        dependsOn: [],
        writeScopes: ['src/api/orders'],
        resources: [],
        stages: [
          { role: 'be', mode: 'work', output: 'git', resources: [] },
          { role: 'qa', mode: 'review', output: null, resources: [] },
        ],
      },
      {
        key: 'page',
        title: 'page',
        goal: '实现查询页',
        acceptance: '',
        priority: 'normal',
        dependsOn: [],
        writeScopes: ['src/ui/orders'],
        resources: [],
        stages: [
          { role: 'fe', mode: 'work', output: 'git', resources: [] },
          { role: 'qa', mode: 'review', output: null, resources: [] },
        ],
      },
      {
        key: 'check',
        title: 'check',
        goal: '对同一集成版本执行联调并提交测试报告',
        acceptance: '',
        priority: 'normal',
        dependsOn: ['api', 'page'],
        writeScopes: [],
        resources: [],
        stages: [
          { role: 'int', mode: 'work', output: 'report', resources: [] },
        ],
      },
    ],
  })
  assert.deepEqual(result.summary, {
    roles: 4,
    tasks: 3,
    workers: 10,
    maxWorkers: 10,
    maxInFlight: 6,
    outputs: { git: 2, report: 1 },
  })
  assert.match(result.digest, /^[0-9a-f]{64}$/)
  assert.equal(result.digest, sha256(canonicalJson(result.plan)))
})

test('digest is stable across object-key order and repeated calls', () => {
  const first = planTeam(examplePlan())
  const second = planTeam(reverseKeys(examplePlan()))
  assert.equal(first.ok, true)
  assert.equal(second.ok, true)
  assert.deepEqual(first.plan, second.plan)
  assert.equal(first.digest, second.digest)
  assert.equal(first.digest, planTeam(examplePlan()).digest)

  const changed = examplePlan()
  changed.tasks[0].priority = 'high'
  assert.notEqual(first.digest, planTeam(changed).digest)
})

test('top-level defaults trim strings, ignore controller.session, and validate mode', () => {
  const plan = singleRolePlan()
  plan.requestId = '  req-trimmed  '
  plan.controller = { session: 'caller', responsibility: '  产品经理  ' }
  plan.mode = 'provision'
  const result = planTeam(plan)
  assert.equal(result.ok, true, JSON.stringify(result.errors))
  assert.equal(result.plan.requestId, 'req-trimmed')
  assert.equal(result.plan.name, 'req-trimmed')
  assert.equal(result.plan.mode, 'provision')
  assert.deepEqual(result.plan.controller, { responsibility: '产品经理' })
  assert.equal('session' in result.plan.controller, false)

  const defaults = planTeam(singleRolePlan())
  assert.equal(defaults.ok, true)
  assert.equal(defaults.plan.mode, 'lazy')
  assert.deepEqual(defaults.plan.controller, { responsibility: '' })

  const badMode = singleRolePlan()
  badMode.mode = 'eager'
  assertInvalid(planTeam(badMode), 'invalid-plan-mode', 'mode')
})

test('rejects missing requestId, brief, and stages without stopping at the first error', () => {
  const noRequestId = examplePlan()
  delete noRequestId.requestId
  const r1 = planTeam(noRequestId)
  assertInvalid(r1, 'request-id-required', 'requestId')

  const noBrief = examplePlan()
  delete noBrief.brief
  const r2 = planTeam(noBrief)
  assertInvalid(r2, 'brief-required', 'brief')

  const noStages = examplePlan()
  delete noStages.tasks[0].stages
  const r3 = planTeam(noStages)
  assertInvalid(r3, 'stages-required', 'tasks[0].stages')

  const multiple = examplePlan()
  delete multiple.requestId
  delete multiple.brief
  multiple.team[0].target = 0
  multiple.tasks[0].stages[0].role = 'ghost'
  const r4 = planTeam(multiple)
  assertInvalid(r4)
  for (const path of ['requestId', 'brief', 'team[0].target', 'tasks[0].stages[0].role']) {
    assert.ok(r4.errors.some((error) => error.path === path), `missing error for ${path}`)
  }
  assert.ok(r4.errors.length >= 4)
  for (const error of r4.errors) {
    assert.deepEqual(Object.keys(error).sort(), ['code', 'message', 'path'])
    assert.match(error.code, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/)
    assert.equal(typeof error.path, 'string')
    assert.equal(typeof error.message, 'string')
  }
})

test('review stages require a preceding work stage', () => {
  const firstReview = singleRolePlan({
    target: 1,
    stages: [{ role: 'dev', mode: 'review', output: 'git' }],
  })
  const r1 = planTeam(firstReview)
  assertInvalid(r1, 'review-without-input', 'tasks[0].stages[0].mode')

  const leadingReviews = singleRolePlan({
    target: 1,
    stages: [
      { role: 'dev', mode: 'review' },
      { role: 'dev', mode: 'review' },
    ],
  })
  const r2 = planTeam(leadingReviews)
  assertInvalid(r2, 'review-without-input')
  assert.equal(r2.errors.filter((error) => error.code === 'review-without-input').length, 2)
})

test('same-role review requires target >= 2; different roles work with target 1', () => {
  const targetOne = singleRolePlan({
    target: 1,
    stages: [
      { role: 'dev', mode: 'work' },
      { role: 'dev', mode: 'review' },
    ],
  })
  const r1 = planTeam(targetOne)
  assertInvalid(r1, 'self-review-impossible', 'tasks[0].stages[1].role')
  assert.equal(hasError(r1, 'review-without-input'), false)

  const targetTwo = singleRolePlan({
    target: 2,
    stages: [
      { role: 'dev', mode: 'work' },
      { role: 'dev', mode: 'review' },
    ],
  })
  const r2 = planTeam(targetTwo)
  assert.equal(r2.ok, true, JSON.stringify(r2.errors))
  assert.equal(r2.plan.tasks[0].stages[1].output, null)
  assert.deepEqual(r2.summary, {
    roles: 1,
    tasks: 1,
    workers: 2,
    maxWorkers: 2,
    maxInFlight: 2,
    outputs: { git: 1, report: 0 },
  })

  const crossRole = singleRolePlan({
    target: 1,
    stages: [
      { role: 'dev', mode: 'work' },
      { role: 'qa', mode: 'review' },
    ],
  })
  crossRole.team.push({ key: 'qa', name: 'QA', target: 1 })
  const r3 = planTeam(crossRole)
  assert.equal(r3.ok, true, JSON.stringify(r3.errors))
  assert.deepEqual(r3.plan.limits, { maxWorkers: 2, maxInFlight: 2 })
})

test('dependencies reject missing keys, self-dependencies, and cycles', () => {
  const missing = singleRolePlan()
  missing.tasks[0].dependsOn = ['ghost']
  const r1 = planTeam(missing)
  assertInvalid(r1, 'dependency-not-found', 'tasks[0].dependsOn[0]')

  const self = singleRolePlan()
  self.tasks[0].dependsOn = ['task']
  const r2 = planTeam(self)
  assertInvalid(r2, 'self-dependency', 'tasks[0].dependsOn[0]')

  const cycle = singleRolePlan()
  cycle.tasks = [
    { key: 'a', goal: 'a', dependsOn: ['b'], stages: [{ role: 'dev', mode: 'work' }] },
    { key: 'b', goal: 'b', dependsOn: ['a'], stages: [{ role: 'dev', mode: 'work' }] },
  ]
  const r3 = planTeam(cycle)
  assertInvalid(r3, 'dependency-cycle', 'tasks[0].dependsOn')

  const forward = singleRolePlan()
  forward.tasks = [
    { key: 'a', goal: 'a', dependsOn: ['b', 'b'], stages: [{ role: 'dev', mode: 'work' }] },
    { key: 'b', goal: 'b', stages: [{ role: 'dev', mode: 'work' }] },
  ]
  const r4 = planTeam(forward)
  assert.equal(r4.ok, true, JSON.stringify(r4.errors))
  assert.deepEqual(r4.plan.tasks[0].dependsOn, ['b'])
})

test('target and limit bounds are enforced', () => {
  const targetZero = planTeam(singleRolePlan({ target: 0 }))
  assertInvalid(targetZero, 'invalid-role-target', 'team[0].target')
  assert.deepEqual(codes(targetZero), ['invalid-role-target'])

  const targetTooHigh = planTeam(singleRolePlan({ target: 51 }))
  assertInvalid(targetTooHigh, 'invalid-role-target', 'team[0].target')
  assert.deepEqual(codes(targetTooHigh), ['invalid-role-target'])

  const totalTooHigh = singleRolePlan({ target: 25 })
  totalTooHigh.team.push({ key: 'qa', name: 'QA', target: 30 })
  totalTooHigh.tasks[0].stages = [{ role: 'dev', mode: 'work' }, { role: 'qa', mode: 'review' }]
  const rTotal = planTeam(totalTooHigh)
  assertInvalid(rTotal, 'total-target-exceeded', 'team')

  const inFlightTooHigh = planTeam(singleRolePlan({ target: 50, limits: { maxWorkers: 50, maxInFlight: 33 } }))
  assertInvalid(inFlightTooHigh, 'max-in-flight-too-large', 'limits.maxInFlight')
  assert.deepEqual(codes(inFlightTooHigh), ['max-in-flight-too-large'])

  const inFlightOverWorkers = planTeam(singleRolePlan({ target: 4, limits: { maxWorkers: 4, maxInFlight: 5 } }))
  assertInvalid(inFlightOverWorkers, 'max-in-flight-exceeds-max-workers', 'limits.maxInFlight')
  assert.deepEqual(codes(inFlightOverWorkers), ['max-in-flight-exceeds-max-workers'])

  const maxWorkersTooSmall = planTeam(singleRolePlan({ target: 4, limits: { maxWorkers: 3 } }))
  assertInvalid(maxWorkersTooSmall, 'max-workers-too-small', 'limits.maxWorkers')
  assert.deepEqual(codes(maxWorkersTooSmall), ['max-workers-too-small'])

  const maxWorkersTooHigh = planTeam(singleRolePlan({ target: 4, limits: { maxWorkers: 51 } }))
  assertInvalid(maxWorkersTooHigh, 'max-workers-too-large', 'limits.maxWorkers')

  const inFlightZero = planTeam(singleRolePlan({ target: 2, limits: { maxInFlight: 0 } }))
  assertInvalid(inFlightZero, 'max-in-flight-out-of-range', 'limits.maxInFlight')

  const nonInteger = planTeam(singleRolePlan({ target: 2, limits: { maxWorkers: 2.5, maxInFlight: 1.5 } }))
  assertInvalid(nonInteger)
  assert.ok(hasError(nonInteger, 'invalid-max-workers', 'limits.maxWorkers'))
  assert.ok(hasError(nonInteger, 'invalid-max-in-flight', 'limits.maxInFlight'))
})

test('limits default to total target and min(maxWorkers, 6)', () => {
  const small = planTeam(singleRolePlan({ target: 2 }))
  assert.equal(small.ok, true)
  assert.deepEqual(small.plan.limits, { maxWorkers: 2, maxInFlight: 2 })

  const large = planTeam(singleRolePlan({ target: 10 }))
  assert.equal(large.ok, true)
  assert.deepEqual(large.plan.limits, { maxWorkers: 10, maxInFlight: 6 })

  const explicitWorkers = planTeam(singleRolePlan({ target: 2, limits: { maxWorkers: 10 } }))
  assert.equal(explicitWorkers.ok, true)
  assert.deepEqual(explicitWorkers.plan.limits, { maxWorkers: 10, maxInFlight: 6 })
})

test('stages normalize defaults, review outputs, and work output types', () => {
  const defaults = planTeam(singleRolePlan({ target: 2, stages: [{ role: 'dev' }] }))
  assert.equal(defaults.ok, true, JSON.stringify(defaults.errors))
  assert.equal(defaults.plan.tasks[0].stages[0].mode, 'work')
  assert.equal(defaults.plan.tasks[0].stages[0].output, 'git')

  const review = planTeam(singleRolePlan({
    target: 2,
    stages: [
      { role: 'dev', mode: 'work' },
      { role: 'dev', mode: 'review', output: 'report' },
      { role: 'dev', mode: 'review', output: 'not-an-output-type' },
    ],
  }))
  assert.equal(review.ok, true, JSON.stringify(review.errors))
  assert.equal(review.plan.tasks[0].stages[0].mode, 'work')
  assert.equal(review.plan.tasks[0].stages[0].output, 'git')
  assert.equal(review.plan.tasks[0].stages[1].output, null)
  assert.equal(review.plan.tasks[0].stages[2].output, null)
  assert.deepEqual(review.summary.outputs, { git: 1, report: 0 })

  const reports = planTeam(singleRolePlan({
    target: 2,
    stages: [
      { role: 'dev', mode: 'work', output: 'report' },
      { role: 'dev', mode: 'work', output: 'report' },
    ],
  }))
  assert.equal(reports.ok, true, JSON.stringify(reports.errors))
  assert.deepEqual(reports.summary.outputs, { git: 0, report: 2 })

  const invalidWorkOutput = singleRolePlan({
    target: 2,
    stages: [{ role: 'dev', mode: 'work', output: 'bogus' }],
  })
  assertInvalid(planTeam(invalidWorkOutput), 'invalid-stage-output', 'tasks[0].stages[0].output')
})

test('scopes normalize separators, prefixes, suffixes and duplicates; reject unsafe paths', () => {
  const normalized = singleRolePlan()
  normalized.tasks[0].scopes = [
    '  src/api/  ',
    './src/api',
    'docs//',
    './docs',
    'src\\win\\',
    '   ',
  ]
  const r = planTeam(normalized)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.deepEqual(r.plan.tasks[0].writeScopes, ['src/api', 'docs', 'src/win'])

  for (const [scope, code] of [
    ['../secret', 'write-scope-traversal'],
    ['a/../b', 'write-scope-traversal'],
    ['..\\secret', 'write-scope-traversal'],
    ['/etc/passwd', 'write-scope-absolute'],
    ['C:/temp', 'write-scope-absolute'],
    ['./C:\\temp', 'write-scope-absolute'],
  ]) {
    const plan = singleRolePlan()
    plan.tasks[0].scopes = [scope]
    const result = planTeam(plan)
    assertInvalid(result, code, 'tasks[0].scopes[0]')
  }

  const nonArray = singleRolePlan()
  nonArray.tasks[0].scopes = 'src/api'
  assertInvalid(planTeam(nonArray), 'invalid-write-scopes', 'tasks[0].scopes')
})

test('task and stage resources are trimmed, validated, merged, and capped', () => {
  const plan = singleRolePlan({
    target: 2,
    stages: [
      { role: 'dev', mode: 'work', resources: ['api', ' ui ', 'api'] },
      { role: 'dev', mode: 'review', resources: ['browser', 'review-kit'] },
    ],
  })
  plan.tasks[0].resources = [' browser ', 'api', 'browser']
  const r = planTeam(plan)
  assert.equal(r.ok, true, JSON.stringify(r.errors))
  assert.deepEqual(r.plan.tasks[0].resources, ['browser', 'api', 'ui', 'review-kit'])
  assert.deepEqual(r.plan.tasks[0].stages[0].resources, ['api', 'ui'])
  assert.deepEqual(r.plan.tasks[0].stages[1].resources, ['browser', 'review-kit'])

  const tooMany = singleRolePlan()
  tooMany.tasks[0].resources = Array.from({ length: 17 }, (_, i) => `r${i}`)
  assertInvalid(planTeam(tooMany), 'too-many-resources', 'tasks[0].resources')

  const mergedTooMany = singleRolePlan({
    target: 2,
    stages: [{ role: 'dev', mode: 'work', resources: Array.from({ length: 9 }, (_, i) => `s${i}`) }],
  })
  mergedTooMany.tasks[0].resources = Array.from({ length: 8 }, (_, i) => `t${i}`)
  assertInvalid(planTeam(mergedTooMany), 'too-many-resources', 'tasks[0].resources')

  const badItems = singleRolePlan({
    target: 2,
    stages: [{ role: 'dev', mode: 'work', resources: ['x'.repeat(101), '   ', 5] }],
  })
  badItems.tasks[0].resources = ['']
  const bad = planTeam(badItems)
  assertInvalid(bad)
  assert.ok(hasError(bad, 'resource-required', 'tasks[0].resources[0]'))
  assert.ok(hasError(bad, 'resource-too-long', 'tasks[0].stages[0].resources[0]'))
  assert.ok(hasError(bad, 'resource-required', 'tasks[0].stages[0].resources[1]'))
  assert.ok(hasError(bad, 'invalid-resource', 'tasks[0].stages[0].resources[2]'))
})

test('team names and keys are unique; duplicate task keys are rejected', () => {
  const duplicateTeam = singleRolePlan({ target: 1 })
  duplicateTeam.team = [
    { key: 'dev', name: 'Developer', target: 1 },
    { key: 'dev', name: 'developer', target: 1 },
  ]
  const r1 = planTeam(duplicateTeam)
  assertInvalid(r1, 'duplicate-team-key', 'team[1].key')
  assert.ok(hasError(r1, 'duplicate-team-name', 'team[1].name'))

  const duplicateTask = singleRolePlan()
  duplicateTask.tasks.push({ key: 'task', goal: '重复', stages: [{ role: 'dev', mode: 'work' }] })
  assertInvalid(planTeam(duplicateTask), 'duplicate-task-key', 'tasks[1].key')
})

test('invalid non-object plans never throw and invalid plans return null outputs', () => {
  for (const input of [null, undefined, [], 'plan', 42, true, () => {}]) {
    let result
    assert.doesNotThrow(() => { result = planTeam(input) })
    assertInvalid(result, 'plan-not-object', '')
    assert.deepEqual(result.warnings, [])
  }

  const throwing = {}
  Object.defineProperty(throwing, 'requestId', { get() { throw new Error('boom') } })
  let result
  assert.doesNotThrow(() => { result = planTeam(throwing) })
  assertInvalid(result, 'plan-validation-failed', '')
})

test('validateReport normalizes valid reports and ignores extra fields', () => {
  const input = {
    content: '  已完成查询  ',
    evidence: ['  日志  ', '测试结果'],
    artifacts: [' out/report.md '],
    extra: 'ignored',
    session: 'caller',
  }
  const result = validateReport(input)
  assert.equal(result.ok, true)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(result.report, {
    content: '已完成查询',
    evidence: ['日志', '测试结果'],
    artifacts: ['out/report.md'],
  })

  const omittedArtifacts = validateReport({ content: 'ok', evidence: ['e'] })
  assert.equal(omittedArtifacts.ok, true)
  assert.deepEqual(omittedArtifacts.report, { content: 'ok', evidence: ['e'], artifacts: [] })
})

test('validateReport rejects missing or empty evidence', () => {
  for (const input of [{ content: 'ok' }, { content: 'ok', evidence: [] }]) {
    const result = validateReport(input)
    assert.equal(result.ok, false)
    assert.ok(hasError(result, 'evidence-required', 'evidence'))
    assert.deepEqual(result.report.evidence, [])
    assert.deepEqual(result.report.artifacts, [])
  }

  const missingContent = validateReport({ evidence: ['e'] })
  assert.equal(missingContent.ok, false)
  assert.ok(hasError(missingContent, 'content-required', 'content'))
  assert.equal(missingContent.report.content, '')
})

test('validateReport enforces content, evidence, and artifact limits', () => {
  const emptyContent = validateReport({ content: '   ', evidence: ['e'] })
  assert.equal(emptyContent.ok, false)
  assert.ok(hasError(emptyContent, 'content-required', 'content'))

  const longContent = validateReport({ content: 'x'.repeat(20001), evidence: ['e'] })
  assert.equal(longContent.ok, false)
  assert.ok(hasError(longContent, 'content-too-long', 'content'))

  const longEvidence = validateReport({ content: 'ok', evidence: ['x'.repeat(2001)] })
  assert.equal(longEvidence.ok, false)
  assert.ok(hasError(longEvidence, 'evidence-item-too-long', 'evidence[0]'))

  const emptyEvidenceItem = validateReport({ content: 'ok', evidence: ['  '] })
  assert.equal(emptyEvidenceItem.ok, false)
  assert.ok(hasError(emptyEvidenceItem, 'evidence-item-required', 'evidence[0]'))

  const tooMuchEvidence = validateReport({ content: 'ok', evidence: Array.from({ length: 101 }, () => 'e') })
  assert.equal(tooMuchEvidence.ok, false)
  assert.ok(hasError(tooMuchEvidence, 'too-many-evidence', 'evidence'))

  const badEvidenceType = validateReport({ content: 'ok', evidence: 'e' })
  assert.equal(badEvidenceType.ok, false)
  assert.ok(hasError(badEvidenceType, 'invalid-evidence', 'evidence'))

  const badArtifactsType = validateReport({ content: 'ok', evidence: ['e'], artifacts: 'out.md' })
  assert.equal(badArtifactsType.ok, false)
  assert.ok(hasError(badArtifactsType, 'invalid-artifacts', 'artifacts'))

  const emptyArtifact = validateReport({ content: 'ok', evidence: ['e'], artifacts: ['  '] })
  assert.equal(emptyArtifact.ok, false)
  assert.ok(hasError(emptyArtifact, 'artifact-required', 'artifacts[0]'))

  const longArtifact = validateReport({ content: 'ok', evidence: ['e'], artifacts: ['x'.repeat(1001)] })
  assert.equal(longArtifact.ok, false)
  assert.ok(hasError(longArtifact, 'artifact-too-long', 'artifacts[0]'))

  const tooManyArtifacts = validateReport({
    content: 'ok',
    evidence: ['e'],
    artifacts: Array.from({ length: 101 }, () => 'a'),
  })
  assert.equal(tooManyArtifacts.ok, false)
  assert.ok(hasError(tooManyArtifacts, 'too-many-artifacts', 'artifacts'))
})

test('validateReport handles non-object input without throwing and returns defaults', () => {
  for (const input of [null, undefined, [], 'report', 42, true]) {
    let result
    assert.doesNotThrow(() => { result = validateReport(input) })
    assert.equal(result.ok, false)
    assert.deepEqual(result.report, { content: '', evidence: [], artifacts: [] })
    assert.ok(hasError(result, 'report-not-object', ''))
  }
})

test('reportDigest is stable, ignores extras, and hashes normalized fields in order', () => {
  const raw = {
    content: '  已完成查询  ',
    evidence: ['  日志  ', '测试结果'],
    artifacts: [' out/report.md '],
    extra: 'ignored',
  }
  const normalized = validateReport(raw).report
  const digest = reportDigest(raw)
  assert.match(digest, /^[0-9a-f]{64}$/)
  assert.equal(digest, sha256(canonicalJson(normalized)))
  assert.equal(digest, reportDigest({
    extra: 'also ignored',
    artifacts: normalized.artifacts,
    evidence: normalized.evidence,
    content: normalized.content,
  }))
  assert.equal(digest, reportDigest(normalized))
  assert.equal(
    reportDigest({ content: 'ok', evidence: ['e'] }),
    reportDigest({ content: 'ok', evidence: ['e'], artifacts: [] }),
  )
  assert.notEqual(digest, reportDigest({ ...normalized, content: '改变了' }))
  assert.notEqual(digest, reportDigest({ ...normalized, evidence: [...normalized.evidence].reverse() }))
})
