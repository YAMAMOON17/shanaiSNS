import 'server-only'
import { getMemberPayload, memberAuth } from './app-auth'
import type { MemberView } from './member-view'
import { resolveMemberStatus } from './member-status'

export type MemberUser = NonNullable<Awaited<ReturnType<typeof memberAuth.current>>>

export async function memberView(user: MemberUser): Promise<MemberView> {
  const payload = await getMemberPayload()
  const status = await resolveMemberStatus(payload, user)
  return { id: String(user.id), name: user.name, email: user.email ?? '', bio: user.bio ?? '', onboarded: !!user.onboarded, status }
}
