import type { MemberStatus } from './member-view'

export const kinds = ['candidate', 'offered', 'cohort', 'department', 'hobby'] as const
export type CommunityKind = typeof kinds[number]
export const participation = ['invited', 'pending', 'active', 'rejected', 'left', 'suspended'] as const
export type Participation = typeof participation[number]
export type JoinMode = 'open' | 'approval' | 'invite'

export function isCommunityAccount(user: { collection?: string; _verified?: boolean | null; withdrawnAt?: string | null; onboarded?: boolean | null } | null | undefined, development = false) {
  return user?.collection === 'users' && !user.withdrawnAt && (development || (user._verified === true && user.onboarded === true))
}

export function eligibleKinds(status: MemberStatus): CommunityKind[] {
  return status === 'CANDIDATE' ? ['candidate'] : status === 'OFFERED' ? ['offered', 'cohort'] : ['department', 'cohort', 'hobby']
}

export function eligibleScopes<Id extends string | number>(status: MemberStatus, affiliation: { suspended: boolean; department?: Id; cohort?: Id }) {
  if (affiliation.suspended) return []
  return eligibleKinds(status).flatMap((kind): { kind: CommunityKind; scope?: Id }[] => {
    const scope = kind === 'department' ? affiliation.department : kind === 'cohort' ? affiliation.cohort : undefined
    return (kind === 'department' || kind === 'cohort') && scope === undefined ? [] : [{ kind, scope }]
  })
}

export const directoryVisibility = { listed: 'directory', privateStatus: 'active', blockedStatus: 'suspended' } as const

export function acceptsMemberAction(user: Parameters<typeof isCommunityAccount>[0], intent: unknown, serverIntent: symbol, development = false) {
  return isCommunityAccount(user, development) && intent === serverIntent
}

export function membershipPair(community: string | number, user: string | number) {
  return JSON.stringify([community, user])
}

export function memberTransition(mode: JoinMode, visibility: 'directory' | 'private', action: 'join' | 'leave', state?: Participation): Participation | null {
  if (action === 'leave') return state === 'active' || state === 'pending' ? 'left' : null
  if (state === 'active' || state === 'pending' || state === 'suspended') return null
  if (mode === 'invite') return state === 'invited' ? 'active' : null
  if (visibility === 'private') return null
  return mode === 'approval' ? 'pending' : 'active'
}

export function adminTransition(previous: Participation | undefined, next: Participation) {
  if (!previous) return next === 'invited' || next === 'active'
  if (previous === next) return true
  const allowed: Record<Participation, Participation[]> = {
    invited: ['active', 'rejected', 'suspended'],
    pending: ['active', 'rejected', 'suspended'],
    active: ['suspended'],
    rejected: ['invited', 'suspended'],
    left: ['invited', 'suspended'],
    suspended: ['invited', 'rejected'],
  }
  return allowed[previous].includes(next)
}
