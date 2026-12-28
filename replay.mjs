import { strict as assert } from 'node:assert'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'
import { queries, requireRule } from './questions.mjs'

const root = dirname(fileURLToPath(import.meta.url))
const stage = join(root, '.work')
mkdirSync(stage, { recursive: true })
const tmp = mkdtempSync(join(stage, 'replay-'))
const env = { HOME: tmp, USERPROFILE: tmp, GROK_HOME: join(tmp, 'empty') }
for (const name of ['PATH', 'SystemRoot', 'TEMP', 'TMP', 'TMPDIR', 'WINDIR'])
  if (process.env[name]) env[name] = process.env[name]
const opts = { cwd: tmp, env, windowsHide: true }
const bin = (pkg, file) => join(root, 'node_modules', '@knolo', pkg, 'bin', file + '.mjs')
const run = (tool, ...args) => execFileSync(process.execPath, [tool, ...args],
  { ...opts, encoding: 'utf8', timeout: 30000 })
const receipt = (...args) => JSON.parse(run(bin('cli', 'knolo'), 'receipt', ...args))
const read = file => JSON.parse(readFileSync(file, 'utf8'))
const write = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n', { flag: 'wx' })
const pack = join(root, 'pack')
const out = join(tmp, 'out')
const config = join(tmp, 'mount.json')
const record = process.argv[2] === '--record'

function build() {
  const rules = join(tmp, 'rules')
  mkdirSync(rules)
  for (const name of Object.keys(queries)) {
    const path = name + '.md'
    copyFileSync(join(root, 'rules', path), join(rules, path))
  }
  const path = join(tmp, 'box.json')
  write(path, { output: out, grokHome: env.GROK_HOME, autoRebuild: false, scopes: {
    files: { roots: [rules] }, skills: { roots: [] }, memory: { roots: [] }, transcripts: { roots: [] }
  } })
  run(bin('box', 'knolo-box'), 'build', '--config', path)
  const pins = read(join(out, 'pins.json')).scopes
  assert.deepEqual(Object.keys(pins), ['files'])
  const { sha256, stateRoot } = pins.files
  const pin = { sha256, stateRoot }
  if (record) {
    mkdirSync(pack)
    mkdirSync(join(pack, 'receipts'))
    write(join(pack, 'pin.json'), pin)
  }
  assert.deepEqual(read(join(pack, 'pin.json')), pin, 'rebuilt pin changed')
  for (const file of ['files.v5', 'policy.json']) {
    const target = join(pack, file)
    if (record) copyFileSync(join(out, file), target)
    assert.deepEqual(readFileSync(join(out, file)), readFileSync(target), file)
  }
  write(config, { agentId: 'box', sessionId: 'count-once', auditDir: join(tmp, 'audit'),
    mounts: [{ id: 'files', ...pin, path: join(pack, 'files.v5'), policyPath: join(pack, 'policy.json'),
      agents: ['box'], principal: 'box:reader' }] })
  return pin
}

async function query(pin) {
  const proc = spawn(process.execPath, [bin('mcp', 'knolo-mcp'), '--config', config],
    { ...opts, stdio: ['pipe', 'pipe', 'inherit'] })
  const closed = once(proc, 'close')
  const timer = setTimeout(() => proc.kill(), 45000)
  const lines = createInterface({ input: proc.stdout })[Symbol.asyncIterator]()
  let id = 0
  const send = msg => proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n')
  async function request(method, params) {
    send({ id: ++id, method, params })
    const reply = JSON.parse((await lines.next()).value)
    assert.equal(reply.id, id)
    assert.ok(!reply.error, JSON.stringify(reply.error))
    return reply.result
  }
  async function call(name, args) {
    const res = await request('tools/call', { name, arguments: args })
    assert.ok(!res.isError, res.content[0].text)
    return JSON.parse(res.content[0].text)
  }
  const hits = {}
  try {
    await request('initialize', { protocolVersion: '2025-06-18', capabilities: {},
      clientInfo: { name: 'count-once', version: '1.0.0' } })
    send({ method: 'notifications/initialized' })
    const { results: [image] } = await call('knolo_verify', { imageId: 'files' })
    assert.equal(image.valid, true)
    assert.equal(image.byteSha256, pin.sha256)
    assert.equal(image.stateRoot, pin.stateRoot)
    for (const [name, search] of Object.entries(queries)) {
      const result = await call('knolo_search', { query: search, limit: 1 })
      const hit = result.hits[0]
      assert.equal(hit?.match, 'all', search)
      const { imageId, objectId, stateRoot } = hit
      const page = await call('knolo_get', { imageId, objectId, stateRoot })
      assert.equal(page.stateRoot, pin.stateRoot)
      assert.equal(page.objectId, objectId)
      assert.ok(page.content.startsWith('source: rules/' + name + '.md\n'))
      assert.equal(page.content.split('\n').slice(3).join('\n').trim(),
        readFileSync(join(root, 'rules', name + '.md'), 'utf8').trim())
      hits[name] = hit
    }
  } finally {
    proc.stdin.end()
    const [code] = await closed
    clearTimeout(timer)
    assert.equal(code, 0)
  }
  return hits
}

function check(name, file, objectId, pin) {
  const args = [file, '--pack', join(pack, 'files.v5')]
  const verify = receipt('verify', ...args)
  assert.equal(verify.ok, true)
  assert.equal(verify.integrity, 'record-and-replay')
  assert.equal(verify.decision, 'allow')
  assert.equal(verify.byteSha256, pin.sha256)
  assert.equal(verify.stateRoot, pin.stateRoot)
  const cite = receipt('cite', ...args)
  assert.equal(cite.version, 'knolo-verified-answer-v1')
  assert.equal(cite.pack.byteSha256, pin.sha256)
  assert.equal(cite.pack.stateRoot, pin.stateRoot)
  requireRule(name, read(file).receipt, objectId)
  return { verify, cite }
}

try {
  const pin = build()
  const hits = await query(pin)
  const outputs = {}
  for (const [name, hit] of Object.entries(hits)) {
    const bundle = join(pack, 'receipts', name + '.json')
    const fresh = join(tmp, name + '.json')
    receipt('export', hit.receiptId, '--config', config, '--out', fresh)
    check(name, fresh, hit.objectId, pin)
    if (record) copyFileSync(fresh, bundle)
    outputs[name] = check(name, bundle, hit.objectId, pin)
    console.log('OK', name, hit.objectId.slice(7, 19))
  }
  const file = join(pack, 'results.json')
  if (record) write(file, outputs)
  assert.deepEqual(read(file), outputs)
  console.log('Rebuilt image, live MCP searches, full text, fresh and saved receipts verified.')
} finally {
  if (dirname(resolve(tmp)) === stage) rmSync(tmp, { recursive: true, force: true })
}
