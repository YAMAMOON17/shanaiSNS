import { createHash } from 'node:crypto'
import type { MemberStatus } from './member-view'

export const devCodePattern = /^dev\.[A-Za-z0-9_-]{43}$/
export const devInviteLookup = Symbol('development invitation lookup')
export const devInviteClaim = Symbol('development invitation redemption')
export const devStatusRead = Symbol('effective development membership')
export const hashDevelopmentCode = (code: string) => createHash('sha256').update(code).digest('hex')
export const memberRank = { CANDIDATE: 0, OFFERED: 1, EMPLOYEE: 2 } satisfies Record<MemberStatus, number>

export function inviteProblem(invite: { expiresAt: string; recipient?: string | null }, email: string, now = Date.now()) {
  const expiry = Date.parse(invite.expiresAt)
  if (!Number.isFinite(expiry) || expiry <= now) return 'expired'
  if (invite.recipient && invite.recipient !== email.trim().toLowerCase()) return 'recipient'
  return null
}
