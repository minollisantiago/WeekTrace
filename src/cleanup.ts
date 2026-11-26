import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { CalendarError } from './errors.ts'

const generated = /^\d{4}-\d{2}-\d{2}(?:_to_\d{4}-\d{2}-\d{2})?\.(?:html|md)$/

export async function cleanup({ dataDir = path.join(os.homedir(), '.calendar'), dryRun = false,
  now = Date.now() }: { dataDir?: string; dryRun?: boolean; now?: number } = {}) {
  const directory = path.join(path.resolve(dataDir), 'weeks')
  const result = { directory, dryRun, retentionDays: 14, candidates: [] as string[], deleted: [] as string[], errors: [] as string[] }
  try {
    const info = await fs.lstat(directory).catch(cause => {
      if ((cause as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw cause
    })
    if (!info) return result
    if (!info.isDirectory() || await fs.realpath(directory) !== directory) {
      return new CalendarError({ reason: 'Refusing cleanup of a redirected or non-directory reports folder.' })
    }
    const groups = new Map<string, { file: string; mtime: number }[]>()
    for (const name of (await fs.readdir(directory)).sort()) {
      if (!generated.test(name)) continue
      const file = path.join(directory, name)
      const stat = await fs.lstat(file)
      if (!stat.isFile()) continue
      const key = name.replace(/\.(html|md)$/, '')
      groups.set(key, [...groups.get(key) ?? [], { file, mtime: stat.mtimeMs }])
    }
    // Always retain the most recently generated report, even after an offline spell.
    const newest = [...groups.entries()].sort((a, b) =>
      Math.max(...b[1].map(f => f.mtime)) - Math.max(...a[1].map(f => f.mtime)))[0]?.[0]
    const cutoff = now - 14 * 24 * 60 * 60 * 1000
    for (const [key, files] of groups) {
      if (key === newest || files.some(f => f.mtime >= cutoff)) continue
      for (const { file, mtime } of files) {
        result.candidates.push(file)
        if (dryRun) continue
        try {
          const current = await fs.lstat(file)
          if (!current.isFile() || current.mtimeMs !== mtime) {
            result.errors.push(`Skipped changed file: ${file}`)
            continue
          }
          await fs.unlink(file)
          result.deleted.push(file)
        } catch (cause) {
          result.errors.push(`Cannot delete ${file}: ${String(cause)}`)
        }
      }
    }
    return result
  } catch (cause) {
    return new CalendarError({ reason: 'Report cleanup failed; remaining files are retained.', cause })
  }
}
