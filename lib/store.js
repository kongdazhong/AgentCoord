import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync, copyFileSync } from 'node:fs'
import { dirname } from 'node:path'

/** Tiny atomic JSON store with a best-effort backup of the previous good file. */
export class JsonStore {
  constructor(file) {
    this.file = file
  }

  load() {
    if (!existsSync(this.file)) return null
    try {
      const raw = readFileSync(this.file, 'utf8')
      const parsed = JSON.parse(raw)
      if (!parsed || typeof parsed !== 'object') throw new Error('not an object')
      return parsed
    } catch (error) {
      // Keep a forensic copy; a corrupt store must never be silently replaced.
      try { copyFileSync(this.file, this.file + '.corrupt-' + Date.now()) } catch { /* best effort */ }
      throw error
    }
  }

  save(state) {
    mkdirSync(dirname(this.file), { recursive: true })
    const temp = this.file + '.tmp-' + process.pid
    writeFileSync(temp, JSON.stringify(state, null, 2), 'utf8')
    if (existsSync(this.file)) {
      try { copyFileSync(this.file, this.file + '.bak') } catch { /* best effort */ }
    }
    renameSync(temp, this.file)
  }
}
