import { createHash } from 'node:crypto'
import type { MemberStatus } from './member-view'

export const devCodePattern = /^dev\.[A-Za-z0-9_-]{43}$/
export const devInviteLookup = Symbol('development invitation lookup')
export const devInviteClaim = Symbol('development invitation redemption')
export const devStatusRead = Symbol('effective development membership')
// Payload shares its cached collection config across Next.js server bundles.
// Keep the fixed-code intents identical across module instances, but not JSON-representable.
export const devFixedRead = Symbol.for('member-app.development.fixed-role.read')
export const devFixedClaim = Symbol.for('member-app.development.fixed-role.claim')
export const hashDevelopmentCode = (code: string) => createHash('sha256').update(code).digest('hex')
export const memberRank = { CANDIDATE: 0, OFFERED: 1, EMPLOYEE: 2 } satisfies Record<MemberStatus, number>

// Temporary test fixtures, not secrets or production invitation codes.
export function fixedInviteTarget(code: unknown) {
  switch (code) {
    case 'senkou': return 'CANDIDATE'
    case 'naiteisha': return 'OFFERED'
    case 'shain': return 'EMPLOYEE'
    default: return null
  }
}

export function inviteProblem(invite: { expiresAt: string; recipient?: string | null }, email: string, now = Date.now()) {
  const expiry = Date.parse(invite.expiresAt)
  if (!Number.isFinite(expiry) || expiry <= now) return 'expired'
  if (invite.recipient && invite.recipient !== email.trim().toLowerCase()) return 'recipient'
  return null
}
