import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { test } from 'node:test'
import { ValidationError } from 'payload'

const source = name => `data:text/javascript,${encodeURIComponent(name)}`
const state = { calls: [], current: null, duplicate: false }
globalThis.memberAuthFixture = state

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === '@/lib/app-auth') return { shortCircuit: true, url: source(`
      const state = globalThis.memberAuthFixture
      export const getMemberPayload = async () => ({ create: async options => {
        state.calls.push(['create', options])
        if (state.duplicate) throw state.duplicate
      } })
      export const memberAuth = {
        current: async () => state.current,
        authenticate: async (...credentials) => {
          state.calls.push(['authenticate', ...credentials])
          if (credentials[1] !== 'development-test-password') throw new Error('incorrect credentials')
          return { token: 'mock-payload-session-token' }
        },
        start: async token => state.calls.push(['start', token]),
        end: async () => state.calls.push(['end']),
      }
    `) }
    if (['@/lib/member-mail', '@/lib/member-records'].includes(specifier)) {
      return { shortCircuit: true, url: source('export const mailLink = () => ""; export const memberView = () => ({ status: "CANDIDATE" })') }
    }
    if (specifier === './member-auth-policy' || specifier === './dev-invitation-policy') return next(`${specifier}.ts`, context)
    if (specifier.startsWith('@/')) return next(new URL(`../src/${specifier.slice(2)}.ts`, import.meta.url).href, context)
    return next(specifier, context)
  },
})

const { POST } = await import('../src/app/(frontend)/account-api/route.ts')
const { Users, InvitationClaims } = await import('../src/collections/Members.ts')
const { developmentRegistration, memberOperation } = await import('../src/lib/member-auth-policy.ts')
const { isCommunityAccount } = await import('../src/lib/community-policy.ts')
const email = 'dev-fixture@example.invalid'
const password = 'development-test-password'
const registration = { action: 'register', email: ` ${email.toUpperCase()} `, password, terms: true, privacy: true }
const request = data => POST(new Request('http://fixture.invalid/account-api', {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1' }, body: JSON.stringify(data),
}))
test('account routes with simulated Payload persistence', async t => {
  const oldEnv = process.env.NODE_ENV
  const oldVerification = process.env.MEMBER_EMAIL_VERIFICATION
  t.after(() => {
    if (oldEnv === undefined) delete process.env.NODE_ENV
    else process.env.NODE_ENV = oldEnv
    if (oldVerification === undefined) delete process.env.MEMBER_EMAIL_VERIFICATION
    else process.env.MEMBER_EMAIL_VERIFICATION = oldVerification
  })
  process.env.NODE_ENV = 'development'
  delete process.env.MEMBER_EMAIL_VERIFICATION
  const result = await request(registration)
  assert.equal(result.status, 200)
  assert.deepEqual(await result.json(), { ok: true, signedIn: true })
  const create = state.calls[0][1]
  assert.equal(create.disableVerificationEmail, true)
  assert.equal(create.overrideAccess, false)
  assert.equal(create.data.email, email)
  assert.ok(!('_verified' in create.data))
  assert.deepEqual(state.calls.slice(1), [['authenticate', email, password], ['start', 'mock-payload-session-token']])

  const [prepare] = Users.hooks.beforeChange
  const req = { user: null, context: create.context }
  assert.equal(Users.access.create({ req }), true)
  assert.equal(prepare({ data: {}, operation: 'create', req }).onboarded, true)
  assert.equal(Users.access.create({ req: { ...req, context: { memberOperation: true } } }), false)
  assert.equal(prepare({ data: {}, operation: 'create', req: { ...req, context: memberOperation } }).onboarded, undefined)

  state.calls.length = 0
  for (const injected of [{ id: 'another-user' }, { status: 'EMPLOYEE' }, { _verified: true }, { onboarded: true }]) {
    assert.equal((await request({ ...registration, ...injected })).status, 400)
  }
  assert.equal(state.calls.length, 0)
  state.duplicate = new ValidationError({ errors: [{ path: 'email', message: 'already registered' }] })
  assert.equal((await request(registration)).status, 409)
  assert.deepEqual(state.calls.map(([action]) => action), ['create'])
  state.duplicate = false
  state.calls.length = 0

  assert.equal((await request({ action: 'login', email, password: 'wrong-password' })).status, 401)
  assert.deepEqual(state.calls.map(([action]) => action), ['authenticate'])
  state.calls.length = 0
  assert.equal((await request({ action: 'login', email, password })).status, 200)
  assert.equal((await request({ action: 'logout' })).status, 200)
  assert.deepEqual(state.calls.map(([action]) => action), ['authenticate', 'start', 'end'])
  assert.equal((await request({ action: 'profile' })).status, 401)

  const unverifiedMember = { id: 'test', collection: 'users', _verified: false, onboarded: true }
  assert.equal(isCommunityAccount(unverifiedMember, true), true)
  assert.equal(isCommunityAccount({ ...unverifiedMember, withdrawnAt: '2026-01-02' }, true), false)
  const claim = InvitationClaims.hooks.beforeValidate[0]
  assert.throws(() => claim({ data: {}, req: { user: unverifiedMember, context: { inviteClaim: true } } }), { status: 403 })

  for (const [mode, setting] of [['production', 'skip'], ['development', 'required']]) {
    process.env.NODE_ENV = mode
    process.env.MEMBER_EMAIL_VERIFICATION = setting
    state.calls.length = 0
    assert.equal((await request(registration)).status, 400)
    const response = await request({ ...registration, name: 'Registered member', confirmation: password })
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true })
    assert.deepEqual(state.calls.map(([action]) => action), ['create'])
    assert.equal(state.calls[0][1].disableVerificationEmail, false)
    assert.equal(prepare({ data: {}, operation: 'create', req: { ...req, context: { ...memberOperation, registration: developmentRegistration } } }).onboarded, undefined)
  }
})
