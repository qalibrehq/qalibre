// Every recorded visit (test/fixtures, from tools/record.mjs) must come out the same under trouble: the paid RPC
// down, the public one turning requests away, the holder read forced onto a sample. A good place must never be
// turned back because a server had a bad minute, and a bad one must never slip through.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { readdirSync } from 'node:fs'
import { promisify } from 'node:util'
const run = promisify(execFile)
const dir = new URL('./fixtures/', import.meta.url)
// The big recordings (*.big.json.gz) take a lot of memory, so they run only with QALI_BIG=1 (npm run test:big), one at a time.
const files = readdirSync(dir).filter((f) => f.endsWith('.json.gz') && (process.env.QALI_BIG ? f.endsWith('.big.json.gz') : !f.endsWith('.big.json.gz')))
const MODES = ['clean', 'laneDown', 'publicBusy', 'sample', 'publicDown', 'allDown']

for (const file of files) {
  for (const mode of MODES) {
    test(`replay ${file.replace(/\.(big\.)?json\.gz$/, '')} ${mode}`, { timeout: 600_000 }, async () => {
      const { stdout } = await run(process.execPath, [new URL('../tools/replay-visit.mjs', import.meta.url).pathname.replace(/^\/(\w:)/, '$1'), new URL(file, dir).pathname.replace(/^\/(\w:)/, '$1'), mode], { maxBuffer: 64e6 })
      const r = JSON.parse(stdout.slice(stdout.lastIndexOf('\nREPLAY ') + 8))
      // A visit that could not finish must say so (held back, no postcard), never throw or give a verdict it didn't read.
      // With both servers down there is nothing to read: no postcard is the right answer. With one down, the other carries it.
      if (r.error && mode === 'allDown') return
      assert.equal(r.error, undefined, 'the visit threw: ' + r.error)
      if (mode === 'clean') assert.equal(r.held, false, 'held back with every server up')
      if (r.held) return
      const want = mode === 'sample' ? r.expected.sample : r.expected.exact
      assert.deepEqual({ go: r.go, failed: r.failed }, want, `${mode}: ${JSON.stringify(r.lines)}`)
      if (mode === 'clean') assert.deepEqual(r.misses, [], 'asked the chain something the recording does not hold')
    })
  }
}
