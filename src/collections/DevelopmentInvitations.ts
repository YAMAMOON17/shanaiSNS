import { APIError } from 'payload'
import type { Access, CollectionConfig, Field, PayloadRequest } from 'payload'
import { developmentFixedInvitationsEnabled, developmentInvitationsEnabled } from '@/lib/member-auth-policy'
import { devCodePattern, devFixedClaim, devFixedRead, devInviteClaim, devInviteLookup, devStatusRead, fixedInviteTarget, hashDevelopmentCode, inviteProblem, memberRank } from '@/lib/dev-invitation-policy'
import { resolveMemberStatus } from '@/lib/member-status'

const staff: Access = ({ req }) => developmentInvitationsEnabled() && req.user?.collection === 'admins'
const deny: Access = () => false
const admin = { group: '開発用 · 仮招待', hidden: () => !developmentInvitationsEnabled() }
const target: Field = { name: 'target', label: '対象区分', type: 'select', required: true, options: [{ label: '内定者', value: 'OFFERED' }, { label: '社員', value: 'EMPLOYEE' }] }
const member = (req: PayloadRequest) => req.user?.collection === 'users' && req.user.email && !req.user.withdrawnAt ? req.user : null
const fixedWrite = (req: PayloadRequest) => developmentFixedInvitationsEnabled() && req.context.devIntent === devFixedClaim ? member(req) : null

export const DevelopmentFixedRoles: CollectionConfig = {
  slug: 'development-fixed-roles',
  admin: { hidden: true },
  access: {
    create: ({ req }) => !!fixedWrite(req),
    read: ({ req }) => {
      const user = member(req)
      return developmentFixedInvitationsEnabled() && req.context.devIntent === devFixedRead && user ? { owner: { equals: user.id } } : false
    },
    update: ({ req }) => {
      const user = fixedWrite(req)
      return user ? { owner: { equals: user.id } } : false
    },
    delete: deny,
  },
  fields: [
    { name: 'owner', type: 'relationship', relationTo: 'users', required: true, unique: true, maxDepth: 0, access: { create: () => false, update: () => false } },
    { ...target, options: [...target.options, { label: '選考中', value: 'CANDIDATE' }], access: { create: () => false, update: () => false } },
  ],
  hooks: {
    beforeChange: [({ req }) => {
      const user = fixedWrite(req)
      const role = fixedInviteTarget(req.context.fixedCode)
      if (!user || !role) throw new APIError('仮招待コードを利用できません。', 403)
      return { owner: user.id, target: role }
    }],
  },
}

export const DevelopmentInvitations: CollectionConfig = {
  slug: 'development-invitations',
  labels: { singular: '仮招待コード', plural: '仮招待コード' },
  admin: { ...admin, defaultColumns: ['target', 'recipient', 'expiresAt', 'createdAt', 'redemptions'] },
  timestamps: true,
  access: {
    create: staff,
    read: ({ req }) => developmentInvitationsEnabled() && (req.user?.collection === 'admins' || (!!member(req) && req.context.devIntent === devInviteLookup)),
    update: deny,
    delete: deny,
  },
  fields: [
    target,
    { name: 'recipient', label: '宛先メールアドレス（任意）', type: 'email' },
    { name: 'expiresAt', label: '有効期限', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'issuanceCode', label: '生成したコード（保存後は再表示不可）', type: 'text', virtual: true,
      access: { create: ({ req }) => developmentInvitationsEnabled() && req.user?.collection === 'admins', read: () => false },
      admin: { description: '分離された開発環境でのみ使用してください。開発用の生成コマンドで作ったコードを入力します。' },
    },
    { name: 'codeDigest', type: 'text', required: true, unique: true, admin: { hidden: true },
      access: { create: () => false, read: ({ req }) => developmentInvitationsEnabled() && req.context.devIntent === devInviteLookup, update: () => false },
    },
    { name: 'redemptions', label: '利用履歴（空欄は未使用）', type: 'join', collection: 'development-invite-claims', on: 'invitation' },
  ],
  hooks: {
    beforeChange: [({ data, operation, req }) => {
      if (operation !== 'create' || !developmentInvitationsEnabled() || req.user?.collection !== 'admins') throw new APIError('仮招待コードを発行できません。', 403)
      const code = typeof data.issuanceCode === 'string' ? data.issuanceCode.trim() : ''
      if (!devCodePattern.test(code)) throw new APIError('開発用の生成コマンドで作ったコードを入力してください。', 400)
      if (inviteProblem({ expiresAt: data.expiresAt }, '') === 'expired') throw new APIError('未来の有効期限を指定してください。', 400)
      const { issuanceCode: _code, ...fields } = data
      return { ...fields, codeDigest: hashDevelopmentCode(code), recipient: data.recipient?.trim().toLowerCase() || null }
    }],
  },
}

export const DevelopmentInviteClaims: CollectionConfig = {
  slug: 'development-invite-claims',
  labels: { singular: '仮招待の利用履歴', plural: '仮招待の利用履歴' },
  admin: { ...admin, defaultColumns: ['invitation', 'owner', 'target', 'createdAt'] },
  timestamps: true,
  access: {
    create: ({ req }) => developmentInvitationsEnabled() && !!member(req) && req.context.devIntent === devInviteClaim,
    read: ({ req }) => {
      if (!developmentInvitationsEnabled()) return false
      if (req.user?.collection === 'admins') return true
      const user = member(req)
      if (!user) return false
      if (req.context.devIntent === devInviteLookup) return true
      return req.context.devIntent === devStatusRead ? { owner: { equals: user.id } } : false
    },
    update: deny,
    delete: deny,
  },
  fields: [
    { name: 'invitation', label: '使用した仮招待', type: 'relationship', relationTo: 'development-invitations', required: true, unique: true, maxDepth: 0 },
    { name: 'owner', label: '使用した会員', type: 'relationship', relationTo: 'users', required: true, index: true, maxDepth: 0, access: { create: () => false, update: () => false } },
    { ...target, access: { create: () => false, update: () => false } },
    { name: 'ownerTarget', type: 'text', required: true, unique: true, hidden: true, access: { create: () => false, update: () => false, read: () => false } },
  ],
  hooks: {
    beforeChange: [async ({ data, operation, req }) => {
      const user = member(req)
      const digest = req.context.devCodeDigest
      if (operation !== 'create' || !developmentInvitationsEnabled() || !user || req.context.devIntent !== devInviteClaim ||
          typeof digest !== 'string' || !/^[0-9a-f]{64}$/.test(digest)) throw new APIError('仮招待コードを連携できません。', 403)
      const { docs: [invite] } = await req.payload.find({
        collection: 'development-invitations', user, overrideAccess: false, depth: 0, limit: 1, select: { target: true, recipient: true, expiresAt: true },
        req: { ...req, context: {}, query: {}, payloadDataLoader: undefined },
        context: { devIntent: devInviteLookup }, where: { codeDigest: { equals: digest } },
      })
      if (!invite || invite.id !== data.invitation || inviteProblem(invite, user.email ?? '')) throw new APIError('仮招待コードは無効です。', 403)
      const status = await resolveMemberStatus(req.payload, user, { req, includeFixed: false })
      if (memberRank[invite.target] <= memberRank[status]) throw new APIError('現在の区分からは切り替えられません。', 409)
      return { invitation: invite.id, owner: user.id, target: invite.target, ownerTarget: JSON.stringify([user.id, invite.target]) }
    }],
  },
}
