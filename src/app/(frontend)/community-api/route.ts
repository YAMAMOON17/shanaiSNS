import { createPayloadRequest } from 'payload'
import { memberAuth, getMemberPayload } from '@/lib/app-auth'
import { directoryRead, memberWrite, ownMemberships, rosterRead } from '@/collections/Community'
import type { CommunityView, DirectoryView, RosterView } from '@/lib/community-view'
import { membershipPair } from '@/lib/community-policy'
import { developmentMemberSignup } from '@/lib/member-auth-policy'

const json = (value: object, status = 200) => Response.json(value, { status, headers: { 'Cache-Control': 'private, no-store' } })
const fail = (error: string, status: number) => json({ error }, status)
const unavailable = () => fail('コミュニティを利用できません。参加条件をご確認ください。', 404)
const validKey = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 150 && !/[\s/#?]/.test(value)

export async function GET(request: Request) {
  try {
    const user = await memberAuth.current()
    if (!user || (!user.onboarded && !developmentMemberSignup())) return fail('ログインが必要です。', 401)
    const payload = await getMemberPayload()
    const req = await createPayloadRequest({ payload, user })
    const query = new URL(request.url).searchParams
    const slug = query.get('roster')
    const listOpts = { user, overrideAccess: false as const }
    const directoryOpts = { ...listOpts, context: { communityIntent: directoryRead } }
    if (slug !== null) {
      if (!validKey(slug)) return unavailable()
      const page = Number(query.get('page') ?? '1')
      if (!Number.isSafeInteger(page) || page < 1) return fail('ページを確認してください。', 400)
      const { docs: [group] } = await payload.find({ ...directoryOpts, collection: 'communities', where: { slug: { equals: slug } }, limit: 1, depth: 0, select: { slug: true } })
      if (!group) return unavailable()
      const mine = (await ownMemberships(req)).find(row => row.community === group.id)
      if (mine?.status !== 'active') return unavailable()
      const rows = await payload.find({
        ...listOpts, collection: 'community-members', context: { communityIntent: rosterRead, rosterCommunity: group.id },
        depth: 0, page, limit: 30, sort: 'createdAt', select: { alias: true },
      })
      const result: RosterView = {
        members: rows.docs.map(row => ({ id: row.id, name: row.alias ?? 'メンバー', self: mine.id === row.id })),
        count: rows.totalDocs, hasNextPage: rows.hasNextPage,
      }
      return json(result)
    }
    const [groups, memberships] = await Promise.all([
      payload.find({ ...directoryOpts, collection: 'communities', pagination: false, sort: 'name', depth: 1, select: { slug: true, kind: true, name: true, description: true, notice: true, cover: true, joinMode: true } }),
      ownMemberships(req),
    ])
    const byGroup = new Map(memberships.map(row => [row.community, row.status]))
    const result: DirectoryView = {
      groups: groups.docs.map((group): CommunityView => ({
        id: group.id, slug: group.slug, kind: group.kind, name: group.name, description: group.description,
        notice: byGroup.get(group.id) === 'active' ? group.notice ?? '' : '', cover: typeof group.cover === 'object' ? group.cover?.url ?? '' : '',
        joinMode: group.joinMode, membership: byGroup.get(group.id) ?? null,
      })),
      invitations: memberships.filter(row => row.status === 'invited').map(row => row.id),
    }
    return json(result)
  } catch {
    return fail('コミュニティを読み込めませんでした。時間をおいてお試しください。', 503)
  }
}

export async function POST(request: Request) {
  if (request.headers.get('x-community-request') !== '1' || request.headers.get('sec-fetch-site') === 'cross-site') return fail('操作を受け付けられません。', 403)
  const input: unknown = await request.json().catch(() => null)
  if (!input || typeof input !== 'object' || Array.isArray(input)) return fail('入力を確認してください。', 400)
  const { action, slug, invitation } = input as Record<string, unknown>
  if (Object.keys(input).some(key => !['action', 'slug', 'invitation'].includes(key)) ||
    (action !== 'join' && action !== 'leave') ||
    (invitation !== undefined ? action !== 'join' || slug !== undefined || !validKey(invitation) : !validKey(slug))) return fail('入力を確認してください。', 400)
  try {
    const user = await memberAuth.current()
    if (!user || (!user.onboarded && !developmentMemberSignup())) return fail('ログインが必要です。', 401)
    const payload = await getMemberPayload()
    const req = await createPayloadRequest({ payload, user })
    const context = { communityIntent: memberWrite, communityAction: action }
    const memberships = await ownMemberships(req)
    let row = invitation === undefined ? undefined : memberships.find(m => m.id === invitation && m.status === 'invited')
    let community = typeof row?.community === 'string' ? row.community : undefined
    if (invitation === undefined) {
      const { docs: [group] } = await payload.find({ collection: 'communities', user, overrideAccess: false, context: { communityIntent: directoryRead }, depth: 0, limit: 1, where: { slug: { equals: slug } }, select: { slug: true } })
      community = group?.id
      row = memberships.find(m => m.community === community)
    }
    if (!community || (!row && action === 'leave')) return unavailable()
    const opts = { user, overrideAccess: false as const, depth: 0, context }
    if (row && action === 'join' && (row.status === 'active' || row.status === 'pending')) return json({ membership: row.status })
    const saved = row
      ? await payload.update({ ...opts, collection: 'community-members', id: row.id, data: { status: row.status } })
      : await payload.create({ ...opts, collection: 'community-members', data: { community, user: user.id, status: 'pending', membershipKey: membershipPair(community, user.id) } })
    return json({ membership: saved.status })
  } catch (error) {
    const status = typeof error === 'object' && error && 'status' in error ? error.status : undefined
    if (status === 403 || status === 404) return unavailable()
    if (status === 400 || status === 409) return fail('参加状態を変更できませんでした。一覧を更新してご確認ください。', 409)
    return fail('参加状態を保存できませんでした。時間をおいてお試しください。', 503)
  }
}
