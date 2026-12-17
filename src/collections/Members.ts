import { createHash } from 'node:crypto'
import { APIError } from 'payload'
import type { Access, CollectionConfig, FieldAccess } from 'payload'
import { mailLink } from '@/lib/member-mail'
import { developmentMemberSignup, developmentRegistration, memberOperation } from '@/lib/member-auth-policy'

const staff: Access = ({ req }) => req.user?.collection === 'admins'
const self: Access = ({ req }) => req.user?.collection === 'users' ? { id: { equals: req.user.id } } : false
const accountOperation: FieldAccess = ({ req }) => req.context.memberOperation === memberOperation.memberOperation
const staffField: FieldAccess = ({ req }) => req.user?.collection === 'admins'
export const digest = (value: string) => createHash('sha256').update(value).digest('hex')

export const Users: CollectionConfig = {
  slug: 'users',
  admin: { useAsTitle: 'name', group: 'コミュニティ運用' },
  auth: {
    useSessions: true,
    tokenExpiration: 60 * 60 * 12,
    maxLoginAttempts: 6,
    lockTime: 10 * 60 * 1000,
    removeTokenFromResponses: true,
    verify: {
      generateEmailSubject: () => 'COMMUNITY｜メールアドレスの認証',
      generateEmailHTML: ({ token }) => `<p>COMMUNITYにようこそ。</p><p><a href="${mailLink('verify', token ?? '')}">メールアドレスを認証する</a></p><p>お心当たりがなければ、このメールは破棄してください。</p>`,
    },
    forgotPassword: {
      expiration: 60 * 60 * 1000,
      generateEmailSubject: () => 'COMMUNITY｜パスワードの再設定',
      generateEmailHTML: args => `<p><a href="${mailLink('reset', args?.token ?? '')}">パスワードを再設定する</a></p><p>リンクの有効期限は1時間です。</p>`,
    },
  },
  access: {
    admin: () => false,
    create: ({ req }) => !req.user && req.context.memberOperation === memberOperation.memberOperation,
    read: args => staff(args) || self(args),
    update: args => args.req.context.memberOperation === memberOperation.memberOperation && self(args),
    delete: () => false,
  },
  fields: [
    { name: 'name', label: '氏名', type: 'text', required: true, maxLength: 80 },
    { name: 'bio', label: '自己紹介', type: 'textarea', maxLength: 600 },
    { name: 'onboarded', type: 'checkbox', defaultValue: false, access: { create: () => false, update: accountOperation } },
    { name: 'consentAt', type: 'date', required: true, access: { create: accountOperation, update: () => false } },
    { name: 'withdrawnAt', type: 'date', access: { create: () => false, update: accountOperation } },
    { name: 'pendingEmail', type: 'email', access: { create: () => false, update: accountOperation, read: accountOperation } },
    { name: 'emailChangeDigest', type: 'text', access: { create: () => false, update: accountOperation, read: accountOperation } },
    { name: 'emailChangeExpires', type: 'date', access: { create: () => false, update: accountOperation, read: accountOperation } },
  ],
  hooks: {
    beforeChange: [({ data, operation, req }) => {
      if (operation === 'create' && developmentMemberSignup() &&
          req.context.memberOperation === memberOperation.memberOperation &&
          req.context.registration === developmentRegistration) return { ...data, onboarded: true }
      return data
    }],
    beforeLogin: [({ user }) => { if (user.withdrawnAt) throw new APIError('Account unavailable', 403); return user }],
  },
}

export const Invitations: CollectionConfig = {
  slug: 'invitations',
  labels: { singular: '招待コード', plural: '招待コード' },
  admin: { useAsTitle: 'recipient', group: 'コミュニティ運用', defaultColumns: ['recipient', 'target', 'expiresAt'] },
  access: {
    create: staff,
    read: args => staff(args) || args.req.context.inviteLookup === true,
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'recipient', label: '対象者のメールアドレス', type: 'email', required: true },
    { name: 'target', label: '対象区分', type: 'select', required: true, options: [{label:'内定者',value:'OFFERED'},{label:'社員',value:'EMPLOYEE'}] },
    { name: 'expiresAt', label: '有効期限', type: 'date', required: true, admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'issuanceCode', label: '発行コード（入力は一度のみ）', type: 'text', virtual: true, access: { create: staffField, read: () => false }, admin: { description: 'パスワード生成機などでランダムな英数字を24文字以上生成し、対象者だけに共有してください。保存後は原文を表示できません。' } },
    { name: 'codeDigest', type: 'text', required: true, unique: true, admin: { hidden: true }, access: { create: () => false, read: ({ req }) => req.context.inviteLookup === true } },
  ],
  hooks: {
    beforeValidate: [({ data, operation }) => {
      if (operation !== 'create' || !data) return data
      const raw = typeof data.issuanceCode === 'string' ? data.issuanceCode.trim() : ''
      if (!/^[a-zA-Z0-9_-]{24,96}$/.test(raw)) throw new APIError('招待コードにはランダムな英数字を24〜96文字使用してください。', 400)
      const expiry = Date.parse(data.expiresAt ?? '')
      if (!Number.isFinite(expiry) || expiry <= Date.now()) throw new APIError('未来の有効期限を指定してください。', 400)
      return { ...data, recipient: String(data.recipient ?? '').trim().toLowerCase(), codeDigest: digest(raw), issuanceCode: undefined }
    }],
  },
}

export const InvitationClaims: CollectionConfig = {
  slug: 'invitation-claims',
  labels: { singular: '招待利用履歴', plural: '招待利用履歴' },
  admin: { group: 'コミュニティ運用', defaultColumns: ['owner', 'target', 'createdAt'] },
  access: {
    create: ({ req }) => req.user?.collection === 'users' && req.context.inviteClaim === true,
    read: args => staff(args) || (args.req.context.inviteLookup === true ? true : args.req.user?.collection === 'users' ? { owner: { equals: args.req.user.id } } : false),
    update: () => false,
    delete: () => false,
  },
  fields: [
    { name: 'invitation', type: 'relationship', relationTo: 'invitations', required: true, unique: true, maxDepth: 0 },
    { name: 'owner', type: 'relationship', relationTo: 'users', required: true, index: true, maxDepth: 0 },
    { name: 'target', type: 'select', required: true, options: ['OFFERED', 'EMPLOYEE'] },
    { name: 'ownerTarget', type: 'text', required: true, unique: true, admin: { hidden: true } },
  ],
  hooks: {
    beforeValidate: [({ data, req }) => {
      if (!data || req.user?.collection !== 'users' || req.user._verified !== true || req.context.inviteClaim !== true) throw new APIError('Invalid invitation claim', 403)
      return { ...data, owner: req.user.id, ownerTarget: `${req.user.id}:${data.target}` }
    }],
    beforeChange: [async ({ data, req }) => {
      const user = req.user
      if (user?.collection !== 'users' || !user.email || user.withdrawnAt || typeof data.invitation !== 'string') throw new APIError('Invalid invitation claim', 403)
      const invitation = await req.payload.findByID({ collection: 'invitations', id: data.invitation, req, user, overrideAccess: false, context: { inviteLookup: true }, depth: 0 })
      if (invitation.recipient !== user.email.toLowerCase() || invitation.target !== data.target || Date.parse(invitation.expiresAt) <= Date.now()) throw new APIError('Invitation no longer eligible', 403)
      return data
    }],
  },
}
