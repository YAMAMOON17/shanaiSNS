import { APIError } from 'payload'
import type { Access, CollectionBeforeChangeHook, CollectionConfig, Field, PayloadRequest, Where } from 'payload'
import { acceptsMemberAction, adminTransition, directoryVisibility, eligibleScopes, isCommunityAccount, kinds, memberTransition, membershipPair, participation } from '@/lib/community-policy'
import type { MemberStatus } from '@/lib/member-view'
import { developmentMemberSignup } from '@/lib/member-auth-policy'

const staff: Access = ({ req }) => req.user?.collection === 'admins'
const deny: Access = () => false
const scopedStaff = ({ req }: { req: PayloadRequest }): Where | false => req.user?.collection === 'admins' ? { managers: { equals: req.user.id } } : false
type Actor = NonNullable<PayloadRequest['user']>
// Symbols authenticate server-only context; REST and GraphQL input cannot set them.
const policyRead = Symbol('community policy read')
export const directoryRead = Symbol('community directory projection')
export const memberWrite = Symbol('community membership action')
export const rosterRead = Symbol('community roster projection')
const relate = (value: unknown): string | number | undefined => typeof value === 'string' || typeof value === 'number' ? value : value && typeof value === 'object' && 'id' in value ? relate(value.id) : undefined
const internal = (req: PayloadRequest) => req.context.communityIntent === policyRead
// Payload mutates the supplied request when creating a Local API request.
// Copy it so internal permissions and acting users never escape to the caller.
const opts = (req: PayloadRequest, user: Actor | null | undefined = req.user) => ({
  req: { ...req, context: {}, query: {}, payloadDataLoader: undefined },
  user: user ?? undefined, overrideAccess: false as const, depth: 0,
})
const policyOpts = (req: PayloadRequest, user: Actor | null | undefined = req.user) => ({ ...opts(req, user), context: { communityIntent: policyRead } })
const stamp: CollectionBeforeChangeHook = ({ data, operation, req }) => {
  if (req.user?.collection !== 'admins') return data
  return { ...data, ...(operation === 'create' && { createdBy: req.user.id }), updatedBy: req.user.id }
}
const tracking: Field[] = ['createdBy', 'updatedBy'].map(name => ({ name, type: 'relationship', relationTo: 'admins', maxDepth: 0, admin: { readOnly: true }, access: {
  read: ({ req }) => req.user?.collection === 'admins', create: () => false, update: () => false,
} }))
const state: Field = { name: 'state', type: 'select', options: ['active', 'archived'], required: true, defaultValue: 'active', index: true }
const masters = { create: staff, update: staff, delete: deny, read: (({ req }) => internal(req) || req.user?.collection === 'admins') as Access }
const baseAdmin = { group: 'コミュニティ運用', useAsTitle: 'name' }

export const Departments: CollectionConfig = {
  slug: 'departments', labels: { singular: '部署', plural: '部署マスター' }, admin: baseAdmin, timestamps: true,
  access: masters, hooks: { beforeChange: [stamp] },
  fields: [{ name: 'name', type: 'text', required: true, maxLength: 100 }, { name: 'code', type: 'text', required: true, unique: true, maxLength: 40 }, state, ...tracking],
}
export const Cohorts: CollectionConfig = {
  slug: 'cohorts', labels: { singular: '同期', plural: '同期マスター' }, admin: baseAdmin, timestamps: true,
  access: masters, hooks: { beforeChange: [stamp] },
  fields: [{ name: 'name', type: 'text', required: true, maxLength: 100 }, { name: 'year', type: 'number', required: true, unique: true, min: 1900, max: 2200, validate: (value: unknown) => (typeof value === 'number' && Number.isInteger(value) && value >= 1900 && value <= 2200) || '1900〜2200の整数を入力してください。' }, state, ...tracking],
}
// Separate record so the existing auth collection and user IDs never change.
export const CommunityAffiliations: CollectionConfig = {
  slug: 'community-affiliations', labels: { singular: '会員所属', plural: '会員所属・利用停止' },
  admin: { group: baseAdmin.group, defaultColumns: ['user', 'department', 'cohort', 'state'] }, timestamps: true,
  access: masters, hooks: { beforeChange: [stamp] },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', maxDepth: 0, required: true, unique: true, access: { update: () => false } },
    { name: 'department', type: 'relationship', relationTo: 'departments', maxDepth: 0 },
    { name: 'cohort', type: 'relationship', relationTo: 'cohorts', maxDepth: 0 },
    { name: 'state', type: 'select', required: true, defaultValue: 'approved', options: ['approved', 'unassigned', 'suspended'] },
    ...tracking,
  ],
}

async function eligibility(req: PayloadRequest, user: Actor | null | undefined = req.user): Promise<Where | false> {
  if (user?.collection !== 'users' || !isCommunityAccount(user, developmentMemberSignup())) return false
  const [claims, affiliations] = await Promise.all([
    user._verified === true ? req.payload.find({ ...opts(req, user), collection: 'invitation-claims', limit: 2, where: { owner: { equals: user.id } } }) : { docs: [] },
    req.payload.find({ ...policyOpts(req, user), collection: 'community-affiliations', limit: 1, where: { user: { equals: user.id } } }),
  ])
  const affiliation = affiliations.docs[0]
  if (affiliation?.state === 'suspended') return false
  const status: MemberStatus = claims.docs.some(d => d.target === 'EMPLOYEE') ? 'EMPLOYEE' : claims.docs.some(d => d.target === 'OFFERED') ? 'OFFERED' : 'CANDIDATE'
  const department = affiliation?.state === 'approved' ? relate(affiliation.department) : undefined
  const cohort = affiliation?.state === 'approved' ? relate(affiliation.cohort) : undefined
  const [departmentActive, cohortActive] = await Promise.all([
    department === undefined ? false : req.payload.count({ ...policyOpts(req, user), collection: 'departments', where: { id: { equals: department }, state: { equals: 'active' } } }).then(r => r.totalDocs > 0),
    cohort === undefined ? false : req.payload.count({ ...policyOpts(req, user), collection: 'cohorts', where: { id: { equals: cohort }, state: { equals: 'active' } } }).then(r => r.totalDocs > 0),
  ])
  const types: Where[] = eligibleScopes(status, { suspended: false, department: departmentActive ? department : undefined, cohort: cohortActive ? cohort : undefined }).map(({ kind, scope }): Where => {
    if (kind === 'department' || kind === 'cohort') return { kind: { equals: kind }, [kind]: { equals: scope } }
    return { kind: { equals: kind } }
  })
  return { and: [{ state: { equals: 'active' } }, { or: types }] }
}

const directory: Access = async ({ req }) => {
  if (internal(req)) return true
  if (req.user?.collection === 'admins') return scopedStaff({ req })
  if (req.context.communityIntent !== directoryRead) return false
  const allowed = await eligibility(req)
  if (!allowed || !req.user) return false
  const { listed, privateStatus, blockedStatus } = directoryVisibility
  const { docs } = await req.payload.find({ ...policyOpts(req), collection: 'community-members', pagination: false, where: { user: { equals: req.user.id }, status: { in: [privateStatus, blockedStatus] } } })
  const active = docs.filter(d => d.status === privateStatus).map(d => relate(d.community))
  const suspended = docs.filter(d => d.status === blockedStatus).map(d => relate(d.community))
  return { and: [allowed, { or: [{ visibility: { equals: listed } }, ...(active.length ? [{ id: { in: active } }] : [])] }, ...(suspended.length ? [{ id: { not_in: suspended } }] : [])] }
}

export const Communities: CollectionConfig = {
  slug: 'communities', labels: { singular: 'コミュニティ', plural: 'コミュニティ' }, admin: baseAdmin, timestamps: true,
  access: { create: staff, read: directory, update: scopedStaff, delete: deny },
  hooks: { beforeChange: [async ({ data, originalDoc, req }) => {
    const value = { ...originalDoc, ...data }
    if ((value.kind === 'department') !== !!relate(value.department) || (value.kind === 'cohort') !== !!relate(value.cohort)) throw new APIError('種類に対応する部署・同期だけを指定してください。', 400)
    if (value.visibility === 'private' && (value.joinMode !== 'invite' || value.cover)) throw new APIError('非公開コミュニティは招待制にし、公開メディアを添付しないでください。', 400)
    if (!Array.isArray(value.managers) || !value.managers.length) {
      if (req.user?.collection !== 'admins') throw new APIError('管理担当者を指定してください。', 400)
      data.managers = [req.user.id]
    }
    return data
  }, stamp] },
  fields: [
    { name: 'name', type: 'text', required: true, maxLength: 100 },
    { name: 'slug', type: 'slug', useAsSlug: 'name' },
    { name: 'description', type: 'textarea', required: true, maxLength: 1000 },
    { name: 'notice', type: 'textarea', maxLength: 2000, access: { read: async ({ req, doc }) => {
      if (req.user?.collection === 'admins') return true
      if (req.user?.collection !== 'users' || doc?.id == null) return false
      const result = await req.payload.count({ ...policyOpts(req), collection: 'community-members', where: { community: { equals: doc.id }, user: { equals: req.user.id }, status: { equals: 'active' } } })
      return result.totalDocs > 0
    } } },
    { name: 'cover', type: 'upload', relationTo: 'media', maxDepth: 1, admin: { description: '公開してよい画像のみ。非公開コミュニティには指定できません。' } },
    { name: 'kind', type: 'select', required: true, options: kinds.map(value => ({ value, label: { candidate: '選考者向け', offered: '内定者向け', cohort: '同期', department: '部署', hobby: '趣味' }[value] })), index: true },
    { name: 'department', type: 'relationship', relationTo: 'departments', maxDepth: 0, index: true },
    { name: 'cohort', type: 'relationship', relationTo: 'cohorts', maxDepth: 0, index: true },
    { name: 'visibility', type: 'select', required: true, defaultValue: 'directory', options: [{ value: 'directory', label: '参加資格のある会員に表示' }, { value: 'private', label: '参加済みの会員のみ' }] },
    { name: 'joinMode', type: 'select', required: true, defaultValue: 'approval', options: [{ value: 'open', label: 'すぐ参加' }, { value: 'approval', label: '承認制' }, { value: 'invite', label: '招待制' }] },
    { name: 'managers', type: 'relationship', relationTo: 'admins', hasMany: true, maxDepth: 0, access: { read: ({ req }) => req.user?.collection === 'admins' } },
    state, ...tracking,
  ],
}

const managedMemberships = async ({ req }: { req: PayloadRequest }): Promise<Where | false> => {
  if (req.user?.collection !== 'admins') return false
  const groups = await req.payload.find({ ...opts(req), collection: 'communities', pagination: false, select: {} })
  return groups.docs.length ? { community: { in: groups.docs.map(g => g.id) } } : false
}
const transition: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const actor = req.user
  const community = relate(originalDoc?.community ?? data.community)
  const owner = relate(originalDoc?.user ?? (actor?.collection === 'users' ? actor.id : data.user))
  if (community === undefined || owner === undefined || !actor) throw new APIError('対象の情報が不足しています。', 400)
  if (originalDoc && ((data.community != null && relate(data.community) !== community) || (data.user != null && relate(data.user) !== owner))) throw new APIError('参加者やコミュニティは変更できません。', 403)
  const previous = originalDoc?.status
  async function groupFor(user: Actor) {
    const rule = await eligibility(req, user)
    if (!rule) return undefined
    return (await req.payload.find({ ...policyOpts(req, user), collection: 'communities', limit: 1, where: { and: [rule, { id: { equals: community } }] } })).docs[0]
  }
  if (actor.collection === 'admins') {
    const managed = await req.payload.count({ ...opts(req), collection: 'communities', where: { id: { equals: community } } })
    const next = data.status ?? previous
    if (!managed.totalDocs || !adminTransition(previous, next)) throw new APIError('この参加状態へは変更できません。', 403)
    if (next === 'active' || next === 'invited') {
      const user = await req.payload.findByID({ ...opts(req), collection: 'users', id: owner, showHiddenFields: true })
      if (!await groupFor({ ...user, collection: 'users' })) throw new APIError('この会員は参加資格を満たしていません。', 403)
    }
    data.status = next
    data.managedBy = actor.id
  } else {
    const action = req.context.communityAction
    if (actor.collection !== 'users' || actor.id !== owner || !acceptsMemberAction(actor, req.context.communityIntent, memberWrite, developmentMemberSignup()) || (action !== 'join' && action !== 'leave')) throw new APIError('この操作は許可されていません。', 403)
    const group = await groupFor(actor)
    if (!group && action !== 'leave') throw new APIError('このコミュニティには参加できません。', 403)
    const next = memberTransition(group?.joinMode ?? 'invite', group?.visibility ?? 'private', action, previous)
    if (!next) throw new APIError('現在の参加状態では操作できません。', 409)
    data.status = next
  }
  return { ...data, community, user: owner, membershipKey: membershipPair(community, owner), ...(!originalDoc ? { alias: `メンバー ${crypto.randomUUID().slice(0, 8)}` } : {}) }
}

export const CommunityMembers: CollectionConfig = {
  slug: 'community-members', labels: { singular: 'コミュニティ参加者', plural: 'コミュニティ参加者' },
  admin: { group: baseAdmin.group, defaultColumns: ['community', 'user', 'status', 'managedBy', 'updatedAt'] }, timestamps: true,
  access: {
    create: ({ req }) => req.user?.collection === 'admins' || acceptsMemberAction(req.user, req.context.communityIntent, memberWrite, developmentMemberSignup()),
    read: async ({ req }) => {
      if (internal(req)) return true
      if (req.user?.collection === 'admins') return managedMemberships({ req })
      if (!req.user || !await eligibility(req)) return false
      if (req.context.communityIntent === rosterRead) {
        const id = relate(req.context.rosterCommunity)
        if (id === undefined) return false
        const mine = await req.payload.count({ ...policyOpts(req), collection: 'community-members', where: { community: { equals: id }, user: { equals: req.user.id }, status: { equals: 'active' } } })
        const group = mine.totalDocs ? await req.payload.count({ ...opts(req), context: { communityIntent: directoryRead }, collection: 'communities', where: { id: { equals: id } } }) : null
        return group?.totalDocs ? { community: { equals: id }, status: { equals: 'active' } } : false
      }
      return req.context.communityIntent === memberWrite ? { user: { equals: req.user.id } } : false
    },
    update: async ({ req }) => req.user?.collection === 'admins' ? managedMemberships({ req }) : req.user?.collection === 'users' && req.context.communityIntent === memberWrite && await eligibility(req) ? { user: { equals: req.user.id } } : false,
    delete: deny,
  },
  hooks: { beforeChange: [transition] },
  fields: [
    { name: 'community', type: 'relationship', relationTo: 'communities', required: true, maxDepth: 0, index: true,
      access: { update: () => false, read: ({ req, siblingData }) => req.user?.collection === 'admins' || internal(req) || siblingData?.status === 'active' || req.context.communityIntent === memberWrite } },
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, maxDepth: 0, index: true,
      access: { update: () => false, read: ({ req }) => req.context.communityIntent !== rosterRead } },
    { name: 'status', type: 'select', required: true, defaultValue: 'invited', options: [...participation], index: true },
    { name: 'membershipKey', type: 'text', required: true, unique: true, admin: { hidden: true }, access: { create: () => false, update: () => false, read: () => false } },
    { name: 'alias', type: 'text', admin: { readOnly: true }, access: { create: () => false, update: () => false } },
    { name: 'managedBy', type: 'relationship', relationTo: 'admins', maxDepth: 0, admin: { readOnly: true }, access: { read: ({ req }) => req.user?.collection === 'admins', create: () => false, update: () => false } },
  ],
}

export async function ownMemberships(req: PayloadRequest) {
  if (req.user?.collection !== 'users' || !await eligibility(req)) return []
  return (await req.payload.find({ ...policyOpts(req), collection: 'community-members', pagination: false, where: { user: { equals: req.user.id } } })).docs
}
