import type { Payload, PayloadRequest } from 'payload'
import type { User } from '@/payload-types'
import type { MemberStatus } from './member-view'
import { developmentInvitationsEnabled } from './member-auth-policy'
import { devStatusRead } from './dev-invitation-policy'

export async function resolveMemberStatus(payload: Payload, user: User, options: { req?: PayloadRequest; includeDevelopment?: boolean } = {}): Promise<MemberStatus> {
  const query = { overrideAccess: false as const, user, depth: 0, limit: 2, where: { owner: { equals: user.id } } }
  // Preserve the outer request's identity, access context, and transaction.
  const withReq = () => options.req ? { req: { ...options.req, context: {}, query: {}, payloadDataLoader: undefined } } : {}
  const [formal, development] = await Promise.all([
    user._verified === true ? payload.find({ ...query, ...withReq(), collection: 'invitation-claims' }) : { docs: [] },
    options.includeDevelopment !== false && developmentInvitationsEnabled()
      ? payload.find({ ...query, ...withReq(), collection: 'development-invite-claims', context: { devIntent: devStatusRead } })
      : { docs: [] },
  ])
  const targets = new Set([...formal.docs, ...development.docs].map(row => row.target))
  return targets.has('EMPLOYEE') ? 'EMPLOYEE' : targets.has('OFFERED') ? 'OFFERED' : 'CANDIDATE'
}
