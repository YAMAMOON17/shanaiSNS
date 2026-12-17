import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { APIError, ValidationError } from 'payload'

const fixture = { user: null, invitations: [], claims: [], formal: [], fixed: [], devReads: 0 }
globalThis.devInviteFixture = fixture
const stub = code => ({ shortCircuit: true, url: `data:text/javascript,${encodeURIComponent(code)}` })
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'server-only') return stub('')
    if (specifier === '@/lib/app-auth' || specifier === './app-auth') return stub('export const getMemberPayload = async () => globalThis.devInviteFixture.payload; export const memberAuth = { current: () => { if (globalThis.devInviteFixture.sessionError) throw globalThis.devInviteFixture.sessionError; return globalThis.devInviteFixture.user; } };')
    if (specifier === '@/lib/member-mail') return stub('export const mailLink = () => ""')
    if (specifier === '@/lib/dev-invitation-policy' && context.parentURL?.endsWith('?payload-bundle')) {
      return next(new URL('../src/lib/dev-invitation-policy.ts?payload-bundle', import.meta.url).href, context)
    }
    if (['./member-auth-policy', './dev-invitation-policy', './member-status'].includes(specifier)) return next(`${specifier}.ts`, context)
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
    return next(specifier, context)
  },
})

const { POST } = await import('../src/app/(frontend)/account-api/route.ts')
const { DevelopmentFixedRoles, DevelopmentInvitations, DevelopmentInviteClaims } = await import('../src/collections/DevelopmentInvitations.ts')
const { DevelopmentFixedRoles: BundledFixedRoles } = await import('../src/collections/DevelopmentInvitations.ts?payload-bundle')
const { resolveMemberStatus } = await import('../src/lib/member-status.ts')
const { memberView } = await import('../src/lib/member-records.ts')
const { devFixedClaim, devFixedRead, devInviteClaim, hashDevelopmentCode } = await import('../src/lib/dev-invitation-policy.ts')
const { developmentInvitationsEnabled } = await import('../src/lib/member-auth-policy.ts')

const admin = { id: 'administrator', collection: 'admins' }
const alice = { id: 'alice', collection: 'users', email: 'alice@example.invalid', _verified: false }
const bob = { id: 'bob', collection: 'users', email: 'bob@example.invalid', _verified: false }
const code = () => `dev.${randomBytes(32).toString('base64url')}`
const configs = {
  'development-invitations': [DevelopmentInvitations, fixture.invitations],
  'development-invite-claims': [DevelopmentInviteClaims, fixture.claims],
  'development-fixed-roles': [DevelopmentFixedRoles, fixture.fixed],
  'invitation-claims': [{ access: { read: () => true } }, fixture.formal],
}
const matches = (row, where = {}) => Object.entries(where).every(([key, cond]) => row[key] === cond.equals)
const req = ({ user, context = {} }) => ({ user, context, payload: fixture.payload })
fixture.payload = {
  async find(options) {
    assert.equal(options.overrideAccess, false)
    const [config, rows] = configs[options.collection]
    if (options.collection.startsWith('development-')) fixture.devReads++
    const read = await config.access.read({ req: req(options) })
    if (!read) throw new APIError('Denied', 403)
    return { docs: rows.filter(row => matches(row, read === true ? {} : read) && matches(row, options.where)) }
  },
  async count(options) { return { totalDocs: (await this.find(options)).docs.length } },
  async create(options) {
    assert.equal(options.overrideAccess, false)
    const [config, rows] = configs[options.collection]
    if (!config.access.create({ req: req(options) })) throw new APIError('Denied', 403)
    const row = await config.hooks.beforeChange[0]({ req: req(options), operation: 'create', data: options.data })
    // Mimic the schema's atomic constraints; the real DB is not used by this test.
    for (const field of config.fields.filter(field => field.unique)) if (rows.some(saved => saved[field.name] === row[field.name])) throw new APIError('Duplicate', 409)
    rows.push({ id: `fixture-${rows.length + 1}`, ...row })
    return rows.at(-1)
  },
  async update(options) {
    assert.equal(options.overrideAccess, false)
    const [config, rows] = configs[options.collection]
    const access = config.access.update({ req: req(options) })
    const row = rows.find(row => row.id === options.id && access && matches(row, access === true ? {} : access))
    if (!row) throw new APIError('Denied', 403)
    return Object.assign(row, await config.hooks.beforeChange[0]({ req: req(options), operation: 'update', data: options.data }))
  },
}

const request = data => POST(new Request('http://fixture.invalid/account-api', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1' }, body: JSON.stringify(data),
}))
const issue = (raw, target, recipient, user = admin) => fixture.payload.create({
  collection: 'development-invitations', overrideAccess: false, user,
  data: { issuanceCode: raw, target, recipient, expiresAt: new Date(Date.now() + 60_000).toISOString() },
})

test('development invite issuance, redemption, member roles and production isolation (in-memory Payload)', async t => {
  const previous = { ...process.env }
  for (const key of ['NODE_ENV', 'MEMBER_DEV_INVITATIONS', 'MEMBER_DEV_FIXED_INVITATIONS', 'MEMBER_EMAIL_VERIFICATION']) {
    t.after(() => { if (previous[key] === undefined) delete process.env[key]; else process.env[key] = previous[key] })
  }
  process.env.NODE_ENV = 'development'
  process.env.MEMBER_DEV_INVITATIONS = 'enabled'
  delete process.env.MEMBER_DEV_FIXED_INVITATIONS
  delete process.env.MEMBER_EMAIL_VERIFICATION

  const offered = code(), employee = code(), expired = code()
  await assert.rejects(issue(offered, 'OFFERED', null, alice), { status: 403 })
  const created = await issue(offered, 'OFFERED', ' ALICE@EXAMPLE.INVALID ')
  assert.equal(created.codeDigest, hashDevelopmentCode(offered))
  assert.ok(!JSON.stringify(created).includes(offered))
  assert.equal(created.recipient, alice.email)
  const employeeInvite = await issue(employee, 'EMPLOYEE', null)
  await issue(expired, 'OFFERED', null)
  fixture.invitations.at(-1).expiresAt = new Date(0).toISOString()

  assert.equal((await request({ action: 'claimInvite', code: offered })).status, 401)
  fixture.user = bob
  assert.equal((await request({ action: 'claimInvite', code: offered })).status, 403)
  await assert.rejects(fixture.payload.find({ user: bob, overrideAccess: false, collection: 'development-invitations' }), { status: 403 })
  fixture.user = alice
  assert.equal(await resolveMemberStatus(fixture.payload, alice), 'CANDIDATE')
  assert.equal((await request({ action: 'claimInvite', code: expired })).status, 400)
  assert.equal((await request({ action: 'claimInvite', code: offered, owner: bob.id, target: 'EMPLOYEE' })).status, 400)
  assert.deepEqual(await (await request({ action: 'checkInvite', code: offered })).json(), { ok: true, target: 'OFFERED' })
  assert.equal(fixture.claims.length, 0)
  assert.deepEqual(await (await request({ action: 'claimInvite', code: offered })).json(), { ok: true, target: 'OFFERED' })
  assert.equal(fixture.claims[0].owner, alice.id)
  assert.equal(await resolveMemberStatus(fixture.payload, alice), 'OFFERED')
  assert.equal((await request({ action: 'claimInvite', code: offered })).status, 409)

  // Even an internal call cannot set the owner or role from submitted fields.
  const claimData = await DevelopmentInviteClaims.hooks.beforeChange[0]({
    operation: 'create', data: { invitation: employeeInvite.id, owner: bob.id, target: 'OFFERED' },
    req: req({ user: alice, context: { devIntent: devInviteClaim, devCodeDigest: hashDevelopmentCode(employee) } }),
  })
  assert.equal(claimData.owner, alice.id)
  assert.equal(claimData.target, 'EMPLOYEE')

  const parallel = await Promise.all([1, 2].map(() => request({ action: 'claimInvite', code: employee })))
  assert.deepEqual(parallel.map(response => response.status).sort(), [200, 409])
  assert.equal(fixture.claims.filter(row => row.invitation === employeeInvite.id).length, 1)
  assert.equal(await resolveMemberStatus(fixture.payload, alice), 'EMPLOYEE')
  assert.equal(await resolveMemberStatus(fixture.payload, bob), 'CANDIDATE')

  for (const [environment, flag, verification] of [
    ['production', 'enabled', 'optional'],
    ['development', '', 'optional'],
    ['development', 'enabled', 'required'],
  ]) {
    process.env.NODE_ENV = environment
    process.env.MEMBER_DEV_INVITATIONS = flag
    process.env.MEMBER_EMAIL_VERIFICATION = verification
    assert.equal(developmentInvitationsEnabled(), false)
    const lastReads = fixture.devReads
    assert.equal((await request({ action: 'claimInvite', code: offered })).status, 400)
    assert.equal(await resolveMemberStatus(fixture.payload, alice), 'CANDIDATE')
    await assert.rejects(issue(code(), 'EMPLOYEE', null), { status: 403 })
    assert.equal(fixture.devReads, lastReads)
  }
  fixture.formal.push({ owner: alice.id, target: 'OFFERED' })
  assert.equal(await resolveMemberStatus(fixture.payload, { ...alice, _verified: true }), 'OFFERED')
})

test('fixed codes switch only the authenticated test account and are rejected in production', async t => {
  t.mock.method(console, 'error', () => {})
  // Next.js can load a separate config module instance into Payload's shared cache.
  configs['development-fixed-roles'][0] = BundledFixedRoles
  t.after(() => { configs['development-fixed-roles'][0] = DevelopmentFixedRoles })
  const env = { ...process.env }
  for (const key of ['NODE_ENV', 'MEMBER_DEV_INVITATIONS', 'MEMBER_DEV_FIXED_INVITATIONS', 'MEMBER_EMAIL_VERIFICATION']) {
    t.after(() => { if (env[key] === undefined) delete process.env[key]; else process.env[key] = env[key] })
  }
  process.env.NODE_ENV = 'development'
  delete process.env.MEMBER_DEV_INVITATIONS
  delete process.env.MEMBER_EMAIL_VERIFICATION
  delete process.env.MEMBER_DEV_FIXED_INVITATIONS
  // Model profile data and local activity under the same existing account ID.
  const account = { ...alice, id: 'fixed-test-account', name: 'Existing member', bio: 'Existing profile', _verified: true, onboarded: true }
  fixture.formal.push({ owner: account.id, target: 'EMPLOYEE' })
  t.after(() => { fixture.formal.pop() })
  const accountBefore = structuredClone(account)
  const inviteHistoryBefore = structuredClone({ invites: fixture.invitations, claims: fixture.claims, formal: fixture.formal })
  fixture.user = account
  const claim = (code, extra = {}) => request({ action: 'claimInvite', code, ...extra })
  assert.equal((await claim('shain')).status, 400)
  process.env.MEMBER_DEV_FIXED_INVITATIONS = 'enabled'
  fixture.user = null
  assert.equal((await claim('shain')).status, 401)
  fixture.user = account
  assert.equal((await claim('shain', { owner: bob.id, target: 'OFFERED' })).status, 400)
  assert.equal((await claim('invalid-fixed-code')).status, 400)
  assert.deepEqual(await (await request({ action: 'checkInvite', code: 'shain' })).json(), { ok: true, target: 'EMPLOYEE' })
  assert.equal(fixture.fixed.length, 0)
  assert.deepEqual(await (await claim('shain')).json(), { ok: true, target: 'EMPLOYEE' })
  assert.equal(await resolveMemberStatus(fixture.payload, account), 'EMPLOYEE')
  assert.equal(await resolveMemberStatus(fixture.payload, bob), 'CANDIDATE')
  await assert.rejects(fixture.payload.find({
    collection: 'development-fixed-roles', overrideAccess: false, user: account,
    context: { devIntent: devFixedRead.description },
  }), { status: 403 })
  const rowId = fixture.fixed[0].id
  const saved = fixture.fixed[0]
  assert.equal((await claim('shain')).status, 200)
  assert.equal(fixture.fixed.length, 1)
  assert.strictEqual(fixture.fixed[0], saved)
  await assert.rejects(fixture.payload.update({
    collection: 'development-fixed-roles', overrideAccess: false, user: account, id: rowId,
    data: { target: 'OFFERED' }, context: { devIntent: devFixedClaim.description, fixedCode: 'naiteisha' },
  }), { status: 403 })
  await assert.rejects(fixture.payload.update({
    collection: 'development-fixed-roles', overrideAccess: false, user: bob, id: rowId,
    data: { target: 'OFFERED' }, context: { devIntent: devFixedClaim, fixedCode: 'naiteisha' },
  }), { status: 403 })
  for (const [code, status] of [['senkou', 'CANDIDATE'], ['naiteisha', 'OFFERED'], ['shain', 'EMPLOYEE'], ['senkou', 'CANDIDATE']]) {
    const expected = { ok: true, target: status }
    assert.deepEqual(await (await request({ action: 'checkInvite', code })).json(), expected)
    assert.deepEqual(await (await claim(code)).json(), expected)
    assert.deepEqual(fixture.fixed, [{ id: rowId, owner: account.id, target: status }])
    // Home's server-side reader uses the same saved status on reload and with a fresh login identity.
    assert.equal((await memberView(account)).status, status)
    fixture.user = null
    assert.equal((await claim(code)).status, 401)
    fixture.user = { ...account }
    assert.equal((await memberView(fixture.user)).status, status)
    assert.equal((await memberView(fixture.user)).id, account.id)
  }
  assert.deepEqual(account, accountBefore)
  assert.deepEqual({ invites: fixture.invitations, claims: fixture.claims, formal: fixture.formal }, inviteHistoryBefore)
  assert.equal(await resolveMemberStatus(fixture.payload, account, { includeDevelopment: false }), 'EMPLOYEE')

  delete process.env.MEMBER_DEV_FIXED_INVITATIONS
  assert.equal((await claim('naiteisha')).status, 400)
  assert.equal(await resolveMemberStatus(fixture.payload, account), 'EMPLOYEE')
  process.env.MEMBER_DEV_FIXED_INVITATIONS = 'enabled'
  process.env.NODE_ENV = 'production'
  // Even if both flags are accidentally supplied, the read/write paths are closed.
  process.env.MEMBER_DEV_INVITATIONS = 'enabled'
  const reads = fixture.devReads
  for (const code of ['senkou', 'shain', 'naiteisha']) {
    assert.equal((await request({ action: 'checkInvite', code })).status, 400)
    assert.equal((await claim(code)).status, 400)
  }
  assert.equal(await resolveMemberStatus(fixture.payload, account), 'EMPLOYEE')
  assert.equal(fixture.devReads, reads)
  assert.deepEqual(fixture.fixed, [{ id: rowId, owner: account.id, target: 'CANDIDATE' }])

  process.env.NODE_ENV = 'development'
  process.env.MEMBER_EMAIL_VERIFICATION = 'required'
  assert.equal((await claim('naiteisha')).status, 400)
  assert.equal(await resolveMemberStatus(fixture.payload, account), 'EMPLOYEE')
})

test('fixed claim diagnostics are allowlisted and preserve the original owner conflict', async t => {
  const env = { ...process.env }
  const originalUser = fixture.user
  const originalPayload = fixture.payload
  t.after(() => {
    fixture.user = originalUser
    fixture.payload = originalPayload
    delete fixture.sessionError
    for (const key of ['NODE_ENV', 'MEMBER_DEV_FIXED_INVITATIONS', 'MEMBER_EMAIL_VERIFICATION']) {
      if (env[key] === undefined) delete process.env[key]; else process.env[key] = env[key]
    }
  })
  process.env.NODE_ENV = 'development'
  delete process.env.MEMBER_EMAIL_VERIFICATION
  const records = []
  const capture = message => records.push(JSON.parse(message))
  t.mock.method(console, 'error', capture)
  t.mock.method(console, 'warn', capture)
  const sensitive = 'fixture-owner-id shain cookie-secret jwt-secret password-secret SELECT private_request_body'
  const row = { id: 'fixture-row', target: 'OFFERED' }
  const claim = () => request({ action: 'claimInvite', code: 'shain' })
  const ownerConflict = Object.assign(new Error(sensitive), {
    code: '23505', constraint: 'development_fixed_roles_owner_id_idx', detail: sensitive,
  })
  fixture.user = { ...alice, id: 'fixture-owner-id' }
  delete process.env.MEMBER_DEV_FIXED_INVITATIONS
  assert.equal((await claim()).status, 400)
  assert.equal(records.at(-1).stage, 'code_revalidation')
  process.env.MEMBER_DEV_FIXED_INVITATIONS = 'enabled'
  fixture.sessionError = new APIError(sensitive, 403)
  assert.equal((await claim()).status, 503)
  assert.equal(records.at(-1).stage, 'session')
  assert.equal(records.at(-1).error.status, 403)
  delete fixture.sessionError

  let reads = 0
  fixture.payload = {
    async find() { reads++; throw Object.assign(new Error(sensitive), { code: '42P01' }) },
    async create() { assert.fail('Unexpected create') },
    async update() { assert.fail('Unexpected update') },
  }
  assert.equal((await claim()).status, 503)
  assert.equal(records.at(-1).stage, 'owner_lookup')
  assert.deepEqual(records.at(-1).error.codes, ['42P01'])

  for (const error of [
    new APIError(sensitive, 409),
    Object.assign(new Error(sensitive), { code: '23505', constraint: 'unrelated_owner_idx' }),
    new ValidationError({ collection: 'development-fixed-roles', errors: [
      { path: 'owner', message: sensitive }, { path: 'target', message: sensitive }, { path: sensitive, message: sensitive },
    ] }),
  ]) {
    reads = 0
    fixture.payload.find = async () => { reads++; return { docs: [] } }
    fixture.payload.create = async () => { throw error }
    assert.equal((await claim()).status, 503)
    assert.equal(reads, 1)
    assert.equal(records.at(-1).stage, 'create')
    assert.equal(records.at(-1).error.ownerUnique, false)
  }
  assert.deepEqual(records.at(-1).error.validationFields, ['owner', 'target'])

  reads = 0
  fixture.payload.create = async () => { throw new Error(sensitive, { cause: ownerConflict }) }
  fixture.payload.find = async () => {
    if (++reads === 1) return { docs: [] }
    throw new APIError(sensitive, 403)
  }
  assert.equal((await claim()).status, 503)
  assert.equal(records.at(-1).stage, 'conflict_lookup')
  assert.equal(records.at(-1).error.status, 403)
  assert.equal(records.at(-1).initialCreateError.ownerUnique, true)
  assert.deepEqual(records.at(-1).initialCreateError.codes, ['23505'])

  reads = 0
  fixture.payload.find = async () => ({ docs: ++reads === 1 ? [] : [row] })
  fixture.payload.update = async () => { throw new APIError(sensitive, 400) }
  assert.equal((await claim()).status, 503)
  assert.equal(records.at(-1).stage, 'update')
  assert.equal(records.at(-1).initialCreateError.ownerUnique, true)
  assert.equal(records.at(-1).httpStatus, 503)

  reads = 0
  fixture.payload.create = async () => { throw new ValidationError({
    collection: 'development-fixed-roles', errors: [{ path: 'owner', message: 'Value must be unique' }],
  }) }
  fixture.payload.update = async () => {}
  assert.equal((await claim()).status, 200)
  assert.equal(reads, 2)
  assert.equal(records.at(-1).reason, 'owner_conflict_recovered')
  assert.equal(records.at(-1).httpStatus, 200)

  const serialized = JSON.stringify(records)
  for (const value of sensitive.split(' ')) assert.equal(serialized.includes(value), false)
  const logCount = records.length
  process.env.NODE_ENV = 'production'
  assert.equal((await claim()).status, 400)
  assert.equal(records.length, logCount)
})
