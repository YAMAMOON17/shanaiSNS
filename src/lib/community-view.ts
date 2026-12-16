import type { CommunityKind, JoinMode, Participation } from './community-policy'

export interface CommunityView {
  id: string
  slug: string
  kind: CommunityKind
  name: string
  description: string
  cover: string
  notice: string
  joinMode: JoinMode
  membership: Participation | null
}

export interface DirectoryView {
  groups: CommunityView[]
  invitations: string[]
}

export interface RosterView {
  members: { id: string; name: string; self: boolean }[]
  count: number
  hasNextPage: boolean
}
