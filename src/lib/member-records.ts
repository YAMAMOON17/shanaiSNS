import 'server-only'
import { getMemberPayload, memberAuth } from './app-auth'
import type { MemberView, MemberStatus } from './member-view'

export type MemberUser = NonNullable<Awaited<ReturnType<typeof memberAuth.current>>>

export async function memberView(user: MemberUser): Promise<MemberView> {
  const payload = await getMemberPayload()
  const { docs } = user._verified === true ? await payload.find({ collection: 'invitation-claims', user, overrideAccess: false, depth: 0, limit: 2 }) : { docs: [] }
  const status: MemberStatus = docs.some(doc => doc.target === 'EMPLOYEE') ? 'EMPLOYEE' : docs.some(doc => doc.target === 'OFFERED') ? 'OFFERED' : 'CANDIDATE'
  return { id: String(user.id), name: user.name, email: user.email ?? '', bio: user.bio ?? '', onboarded: !!user.onboarded, status }
}
