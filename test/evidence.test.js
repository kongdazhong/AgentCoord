import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  EvidenceError, gitHead, gitAvailable, snapshotWorkspace, changedSince, normalizeScopes,
  pathWithin, scopeViolations, scopesOverlap, tasksConflict, digestEvidence,
} from '../lib/evidence.js'

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8', windowsHide: true })
}

function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'ac-ev-'))
  git(dir, 'init', '-q')
  git(dir, 'config', 'user.email', 'test@example.com')
  git(dir, 'config', 'user.name', 'Test')
  writeFileSync(join(dir, 'a.txt'), 'one\n')
  writeFileSync(join(dir, 'keep.txt'), 'keep\n')
  git(dir, 'add', '.')
  git(dir, 'commit', '-q', '-m', 'init')
  return dir
}

test('scopes: normalize, containment, violations and overlap', () => {
  assert.deepEqual(normalizeScopes('src, src/ , docs\\* ,  web/*'), ['src', 'docs', 'web'])
  assert.deepEqual(normalizeScopes(['a/b', 'a/b', 'c']), ['a/b', 'c'])
  assert.throws(() => normalizeScopes('C:/abs'), (e) => e instanceof EvidenceError && e.code === 'invalid-scope')
  assert.throws(() => normalizeScopes('/abs'), (e) => e.code === 'invalid-scope')
  assert.throws(() => normalizeScopes('a/../b'), (e) => e.code === 'invalid-scope')
  assert.equal(pathWithin('src/deep/file.ts', 'src'), true)
  assert.equal(pathWithin('src2/file.ts', 'src'), false)
  assert.equal(pathWithin('Docs/A.md', 'docs'), true)
  assert.deepEqual(scopeViolations(['src/x', 'docs/y'], ['src', 'docs']), [])
  assert.deepEqual(scopeViolations(['src/x', 'other/y'], ['src']), ['other/y'])
  assert.deepEqual(scopeViolations(['anything'], []), [])
  assert.equal(scopesOverlap(['src/a'], ['src']), true)
  assert.equal(scopesOverlap(['src'], ['docs']), false)
  assert.equal(tasksConflict({ writeScopes: ['src'] }, { writeScopes: ['docs'] }), false)
  assert.equal(tasksConflict({ writeScopes: ['src/a'] }, { writeScopes: ['src'] }), true)
  assert.equal(tasksConflict({ writeScopes: [] }, { writeScopes: ['src'] }), true)
})

test('snapshot tracks dirty/untracked files by content and computes changedSince', () => {
  const dir = repo()
  try {
    assert.equal(gitAvailable(dir), true)
    assert.equal(gitHead(dir).length, 40)
    const clean = snapshotWorkspace(dir)
    assert.equal(clean.files.size, 0)

    const base = snapshotWorkspace(dir)
    writeFileSync(join(dir, 'a.txt'), 'two\n')
    mkdirSync(join(dir, 'src'), { recursive: true })
    writeFileSync(join(dir, 'src', 'new.js'), 'export const x = 1\n')
    const after = snapshotWorkspace(dir)
    assert.deepEqual([...after.files.keys()].sort(), ['a.txt', 'src/new.js'])
    assert.deepEqual(changedSince(base, after), ['a.txt', 'src/new.js'])

    // A second snapshot with identical content reports no change.
    writeFileSync(join(dir, 'a.txt'), 'two\n')
    const again = snapshotWorkspace(dir)
    assert.deepEqual(changedSince(base, again), ['a.txt', 'src/new.js'])
    assert.deepEqual(changedSince(after, again), [])

    // Restoring a file to its baseline content removes it from the change set.
    writeFileSync(join(dir, 'a.txt'), 'one\n')
    const reverted = snapshotWorkspace(dir)
    assert.deepEqual([...reverted.files.keys()].sort(), ['src/new.js'])
    assert.deepEqual(changedSince(base, reverted), ['src/new.js'])

    // A commit between baseline and delivery is visible as a new HEAD.
    git(dir, 'add', '.')
    git(dir, 'commit', '-q', '-m', 'change')
    const committed = snapshotWorkspace(dir)
    assert.notEqual(committed.head, base.head)
    assert.equal(committed.files.size, 0)
    // Commit removes working-tree changes; the HEAD mismatch is what validation must catch.
    assert.deepEqual(changedSince(base, committed), [])
  } finally { rmSync(dir, { recursive: true, force: true }) }
})

test('snapshot rejects non-git directories and content digests are stable', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ac-nogit-'))
  try {
    assert.equal(gitAvailable(dir), false)
    assert.throws(() => snapshotWorkspace(dir), (e) => e instanceof EvidenceError && e.code === 'not-a-git-workspace')
  } finally { rmSync(dir, { recursive: true, force: true }) }
  assert.equal(digestEvidence({ a: 1, b: 'x' }), digestEvidence({ a: 1, b: 'x' }))
  assert.notEqual(digestEvidence({ a: 1 }), digestEvidence({ a: 2 }))
  assert.match(digestEvidence({ a: 1 }), /^[0-9a-f]{16}$/)
})
