#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse, stringify } from 'yaml'

const repoRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
)
const apiRoot = path.join(repoRoot, 'apps', 'api')
const generatedRoot = path.join(apiRoot, 'internal', 'db', 'sqlc')
const generatedPrefix = 'internal/db/sqlc/'

function snapshot(dir, prefix = '') {
  const result = new Map()
  if (!existsSync(dir)) return result
  for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) =>
    a.name.localeCompare(b.name),
  )) {
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name
    const absolute = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      for (const [key, value] of snapshot(absolute, relative)) {
        result.set(key, value)
      }
    } else if (entry.isFile()) {
      const hash = createHash('sha256')
        .update(readFileSync(absolute))
        .digest('hex')
      result.set(relative, hash)
    }
  }
  return result
}

function fail(message) {
  console.error(message)
  process.exitCode = 1
}

const configPath = path.join(apiRoot, 'sqlc.yaml')
const config = parse(readFileSync(configPath, 'utf8'))
const tempDir = mkdtempSync(path.join(apiRoot, '.sqlc-check-'))
const tempConfig = path.join(apiRoot, `.sqlc-check-${process.pid}.yaml`)
const tempOutput = path.join(tempDir, 'sqlc')

try {
  for (const block of config.sql ?? []) {
    const out = block?.gen?.go?.out
    if (typeof out !== 'string' || !out.startsWith(generatedPrefix)) {
      throw new Error(`unexpected sqlc output path: ${out}`)
    }
    block.gen.go.out = path.relative(
      apiRoot,
      path.join(tempOutput, out.slice(generatedPrefix.length)),
    )
  }
  writeFileSync(tempConfig, stringify(config))
  const result = spawnSync(
    'go',
    [
      'run',
      'github.com/sqlc-dev/sqlc/cmd/sqlc@v1.29.0',
      'generate',
      '-f',
      path.basename(tempConfig),
    ],
    { cwd: apiRoot, stdio: 'inherit' },
  )
  if (result.status !== 0) {
    fail('sqlc generation into a clean directory failed.')
  } else {
    const goRoot = spawnSync('go', ['env', 'GOROOT'], {
      cwd: apiRoot,
      encoding: 'utf8',
    })
    const gofmt = path.join(goRoot.stdout.trim(), 'bin', 'gofmt')
    if (existsSync(gofmt)) {
      const formatted = spawnSync(gofmt, ['-w', tempOutput], {
        cwd: apiRoot,
        stdio: 'inherit',
      })
      if (formatted.status !== 0) fail('gofmt on clean sqlc output failed.')
    }
    const expected = snapshot(tempOutput)
    const actual = snapshot(generatedRoot)
    const differences = []
    for (const [file, hash] of actual) {
      if (!expected.has(file)) differences.push(`stale: ${file}`)
      else if (expected.get(file) !== hash) differences.push(`changed: ${file}`)
    }
    for (const file of expected.keys()) {
      if (!actual.has(file)) differences.push(`missing: ${file}`)
    }
    if (differences.length > 0) {
      for (const difference of differences) console.error(difference)
      fail(
        'sqlc output does not match a clean regeneration; run api:sqlc and commit the generated files.',
      )
    } else if (process.exitCode !== 1) {
      console.log(
        'sqlc clean regeneration matches generated files exactly: no missing, stale or changed files.',
      )
    }
  }
} finally {
  rmSync(tempDir, { recursive: true, force: true })
  rmSync(tempConfig, { force: true })
}
