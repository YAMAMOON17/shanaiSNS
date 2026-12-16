import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { acceptsMemberAction, adminTransition, directoryVisibility, eligibleScopes, isCommunityAccount, memberTransition, membershipPair } from '../src/lib/community-policy.ts'

test('candidate, offered and employee scopes do not overlap outside shared cohort', () => {
  const affiliation = { suspended: false, department: 'sales', cohort: '2027' }
  const scopes = status => eligibleScopes(status, affiliation).map(({ kind, scope }) => scope ? `${kind}:${scope}` : kind)
  assert.deepEqual(scopes('CANDIDATE'), ['candidate'])
  assert.deepEqual(scopes('OFFERED'), ['offered', 'cohort:2027'])
  assert.deepEqual(scopes('EMPLOYEE'), ['department:sales', 'cohort:2027', 'hobby'])
  assert.deepEqual(eligibleScopes('EMPLOYEE', { suspended: false }).map(s => s.kind), ['hobby'])
  assert.deepEqual(eligibleScopes('EMPLOYEE', { ...affiliation, suspended: true }), [])
})

test('withdrawn, unverified, unonboarded and non-app actors cannot act', () => {
  const user = { collection: 'users', _verified: true, onboarded: true }
  assert.equal(isCommunityAccount(user), true)
  for (const actor of [null, { ...user, withdrawnAt: '2026-01-01' }, { ...user, collection: 'admins' }, { ...user, _verified: false }, { ...user, onboarded: false }]) {
    assert.ok(!isCommunityAccount(actor))
  }
  const intent = Symbol('membership action')
  assert.ok(acceptsMemberAction(user, intent, intent))
  assert.ok(!acceptsMemberAction(user, 'membership action', intent))
  assert.ok(!acceptsMemberAction(user, Symbol('membership action'), intent))
})

test('private communities are active-member only and accept only an invitation', () => {
  assert.equal(directoryVisibility.privateStatus, 'active')
  assert.equal(directoryVisibility.blockedStatus, 'suspended')
  assert.equal(memberTransition('open', 'private', 'join'), null)
  assert.equal(memberTransition('invite', 'private', 'join', 'pending'), null)
  assert.equal(memberTransition('invite', 'private', 'join', 'invited'), 'active')
})

test('pair keys are deterministic and duplicate or suspended joins do not change state', () => {
  assert.equal(membershipPair('dept', 'person'), membershipPair('dept', 'person'))
  assert.notEqual(membershipPair('dept', 'person'), membershipPair('dept', 'other'))
  assert.notEqual(membershipPair('a', 'b,c'), membershipPair('a,b', 'c'))
  assert.equal(memberTransition('open', 'directory', 'join'), 'active')
  assert.equal(memberTransition('approval', 'directory', 'join'), 'pending')
  for (const state of ['active', 'pending', 'suspended']) assert.equal(memberTransition('open', 'directory', 'join', state), null)
  assert.equal(memberTransition('open', 'directory', 'leave', 'suspended'), null)
  assert.equal(memberTransition('approval', 'directory', 'leave', 'pending'), 'left')
})

test('review transition rules permit approval, rejection and suspension', () => {
  for (const state of ['active', 'rejected', 'suspended']) assert.ok(adminTransition('pending', state))
  assert.ok(!adminTransition(undefined, 'pending'))
  assert.ok(!adminTransition('suspended', 'active'))
})
