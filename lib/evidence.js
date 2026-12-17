import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, statSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'

const MAX_DIRTY_FILES = 5000
const HASH_BYTES_LIMIT = 8 * 1024 * 1024

export class EvidenceError extends Error {
  constructor(code, message) {
    super(message || code)
    this.code = code
  }
}

function normalizePath(value) {
  return String(value).replace(/\\/g, '/').replace(/^\.\//, '')
}

function gitArgs(workspace, args, maxBuffer = 8 * 1024 * 1024) {
  return execFileSync('git', ['-C', workspace, ...args], {
    encoding: 'utf8',
    maxBuffer,
    windowsHide: true,
    timeout: 30000,
  })
}

export function gitHead(workspace) {
  try { return gitArgs(workspace, ['rev-parse', 'HEAD']).trim() || null } catch { return null }
}

export function gitAvailable(workspace) {
  try { return gitArgs(workspace, ['rev-parse', '--is-inside-work-tree']).trim() === 'true' } catch { return false }
}

function hashWorkspacePath(workspace, rel) {
  const absolute = resolve(workspace, rel)
  const root = resolve(workspace)
  const inside = relative(root, absolute)
  if (inside.startsWith('..') || isAbsolute(inside)) return 'outside'
  try {
    const stat = statSync(absolute)
    if (!stat.isFile()) return stat.isDirectory() ? 'dir' : 'other'
    if (stat.size > HASH_BYTES_LIMIT) return `big:${stat.size}:${Math.trunc(stat.mtimeMs)}`
    const buffer = readFileSync(absolute)
    return 'sha256:' + createHash('sha256').update(buffer).digest('hex')
  } catch {
    return 'missing'
  }
}

/** Snapshot of every path git reports as dirty or untracked, with content identities. */
export function snapshotWorkspace(workspace) {
  if (!gitAvailable(workspace)) throw new EvidenceError('not-a-git-workspace', '工作区不是可用的 Git 仓库，无法验证真实代码变更')
  const raw = gitArgs(workspace, ['status', '--porcelain=v1', '-z', '--untracked-files=all'], 32 * 1024 * 1024)
  const tokens = raw.split('\0')
  const files = new Map()
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]
    if (!token) continue
    if (token.length < 4) continue
    const status = token.slice(0, 2)
    let rel = normalizePath(token.slice(3))
    // In -z mode a rename/copy entry is followed by the original path token.
    if (status.includes('R') || status.includes('C')) i += 1
    if (!rel) continue
    files.set(rel, hashWorkspacePath(workspace, rel))
    if (files.size > MAX_DIRTY_FILES) throw new EvidenceError('too-many-artifacts', `工作区未提交文件超过 ${MAX_DIRTY_FILES} 个，无法可靠验证交付`)
  }
  return { head: gitHead(workspace), files, capturedAt: Date.now() }
}

/** Paths whose content identity differs from the dispatch-time baseline. */
export function changedSince(baseline, current) {
  const changed = []
  const keys = new Set([...baseline.files.keys(), ...current.files.keys()])
  for (const key of keys) {
    if (baseline.files.get(key) !== current.files.get(key)) changed.push(key)
  }
  return changed.sort()
}

export function normalizeScopes(input) {
  const values = Array.isArray(input) ? input : String(input ?? '').split(/[,\n]/)
  const out = []
  for (const raw of values) {
    let scope = normalizePath(String(raw).trim())
    if (!scope) continue
    if (isAbsolute(scope) || /^[A-Za-z]:/.test(scope)) throw new EvidenceError('invalid-scope', `写入范围必须是工作区内的相对路径：${raw}`)
    while (scope.endsWith('/*')) scope = scope.slice(0, -2)
    scope = scope.replace(/\/+$/, '')
    if (scope.split('/').includes('..')) throw new EvidenceError('invalid-scope', `写入范围不能包含 ..：${raw}`)
    if (!scope) throw new EvidenceError('invalid-scope', `写入范围无效：${raw}`)
    if (!out.includes(scope)) out.push(scope)
  }
  return out
}

/** Case-insensitive prefix containment (safe on Windows; on POSIX harmless for typical projects). */
export function pathWithin(file, scope) {
  const f = normalizePath(file).toLowerCase()
  const s = normalizePath(scope).toLowerCase().replace(/\/+$/, '')
  return f === s || f.startsWith(s + '/')
}

export function scopeViolations(changed, scopes) {
  if (!scopes || scopes.length === 0) return []
  return changed.filter((file) => !scopes.some((scope) => pathWithin(file, scope)))
}

export function scopesOverlap(a, b) {
  for (const x of a || []) for (const y of b || []) {
    if (pathWithin(x, y) || pathWithin(y, x)) return true
  }
  return false
}

/** True when two tasks' write scopes conflict, or either has no declared scope. */
export function tasksConflict(a, b) {
  const sa = a.writeScopes || []
  const sb = b.writeScopes || []
  if (sa.length === 0 || sb.length === 0) return true
  return sa.some((x) => sb.some((y) => pathWithin(x, y) || pathWithin(y, x)))
}

export function digestEvidence(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16)
}
