import fs from 'node:fs/promises'
import path from 'node:path'
import { expect, test } from 'vitest'
import { cleanup } from './cleanup.ts'
import { cli } from './commands.ts'

test('cleanup preserves evidence, recent files, newest report, symlinks and unrelated files', async () => {
  const root = path.resolve('weeks/.verification')
  await fs.mkdir(root, { recursive: true })
  const dataDir = await fs.mkdtemp(path.join(root, 'cleanup-'))
  const directory = path.join(dataDir, 'weeks')
  await fs.mkdir(directory)
  const now = Date.now()
  const old = new Date(now - 15 * 86400000)
  for (const name of ['2026-10-05.html', '2026-10-05.md', '2026-10-06_to_2026-10-12.html',
    '2026-10-19.html', '2026-10-19.md', 'notes.html', '2026-10-26.html']) {
    await fs.writeFile(path.join(directory, name), 'retained data')
    await fs.utimes(path.join(directory, name), old, old)
  }
  // A fresh companion protects its pair, and the newest report is always retained.
  await fs.utimes(path.join(directory, '2026-10-19.md'), new Date(now - 86400000), new Date(now - 86400000))
  await fs.utimes(path.join(directory, '2026-10-26.html'), new Date(now), new Date(now))
  await fs.mkdir(path.join(directory, '2026-10-12.html'))
  await fs.mkdir(path.join(dataDir, 'evidence'))
  const evidence = path.join(dataDir, 'evidence', '2026-10-05.json')
  await fs.writeFile(evidence, '{}')
  await fs.symlink(evidence, path.join(directory, '2026-10-13.html'))
  const preview = await cleanup({ dataDir, dryRun: true, now })
  if (preview instanceof Error) throw preview
  expect(preview.candidates.map(f => path.basename(f))).toEqual(['2026-10-05.html', '2026-10-05.md', '2026-10-06_to_2026-10-12.html'])
  expect(preview.deleted).toEqual([])
  const result = await cleanup({ dataDir, now })
  if (result instanceof Error) throw result
  expect(result.deleted).toEqual(preview.candidates)
  expect(result.errors).toEqual([])
  expect(await fs.readFile(evidence, 'utf8')).toBe('{}')
  expect(await fs.readdir(directory)).toEqual(expect.arrayContaining(['2026-10-19.html', '2026-10-19.md', '2026-10-26.html', 'notes.html', '2026-10-12.html', '2026-10-13.html']))
  const later = await cleanup({ dataDir, now: now + 30 * 86400000 })
  if (later instanceof Error) throw later
  expect(later.deleted.map(f => path.basename(f))).toEqual(['2026-10-19.html', '2026-10-19.md'])
  expect(await fs.readFile(path.join(directory, '2026-10-26.html'), 'utf8')).toBe('retained data')
})

test('cleanup handles absent storage and refuses redirected folders', async () => {
  const root = path.resolve('weeks/.verification')
  await fs.mkdir(root, { recursive: true })
  const dataDir = await fs.mkdtemp(path.join(root, 'cleanup-safe-'))
  expect(await cleanup({ dataDir })).toMatchObject({ deleted: [], candidates: [] })
  await fs.symlink(root, path.join(dataDir, 'weeks'))
  expect(await cleanup({ dataDir })).toBeInstanceOf(Error)
})

test('CLI exposes on-demand cleanup and dry run without report dates', async () => {
  const parsed = await cli.clone().parse(['node', 'weektrace', 'cleanup', '--dry-run', '--data-dir', '/archive'], { run: false })
  expect(parsed.options).toMatchObject({ dryRun: true, dataDir: '/archive' })
})
