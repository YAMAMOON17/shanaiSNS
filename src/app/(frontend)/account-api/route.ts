import { randomBytes } from 'node:crypto'
import { en } from '@payloadcms/translations/languages/en'
import { ja } from '@payloadcms/translations/languages/ja'
import { APIError, ValidationError } from 'payload'
import type { Where } from 'payload'
import { digest } from '@/collections/Members'
import { getMemberPayload, memberAuth } from '@/lib/app-auth'
import { mailLink } from '@/lib/member-mail'
import { developmentFixedInvitationsEnabled, developmentInvitationsEnabled, developmentMemberSignup, developmentRegistration, memberOperation } from '@/lib/member-auth-policy'
import { devCodePattern, devFixedClaim, devInviteClaim, devInviteLookup, devStatusRead, fixedInviteTarget, hashDevelopmentCode, inviteProblem, memberRank } from '@/lib/dev-invitation-policy'
import { resolveMemberStatus } from '@/lib/member-status'
import type { User } from '@/payload-types'

const ok = (extra: object = {}) => Response.json({ ok: true, ...extra }, { headers: { 'Cache-Control': 'no-store' } })
const fail = (error: string, status = 400) => Response.json({ ok: false, error }, { status, headers: { 'Cache-Control': 'no-store' } })
const validEmail = (email: string) => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
const inviteLookup = { inviteLookup: true }
const registrationFields = new Set(['action', 'email', 'password', 'confirmation', 'name', 'terms', 'privacy'])
const fixedRoles = 'development-fixed-roles'
const uniqueMessages = new Set([en.translations.error.valueMustBeUnique, ja.translations.error.valueMustBeUnique])
const ownerConstraints = new Set([
  'development_fixed_roles_owner_idx', 'development_fixed_roles_owner_id_idx',
  'development_fixed_roles_owner_key', 'development_fixed_roles_owner_id_key',
])
const diagnosticCodes = new Set(['23505', '23503', '23502', '42P01', '42703', '42501', '40001', '40P01', '57014', '08006', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND'])
type FixedClaimStage = 'code_revalidation' | 'session' | 'owner_lookup' | 'create' | 'update' | 'conflict_lookup'

function errorChain(error: unknown) {
  const chain: Record<string, unknown>[] = []
  while (error && typeof error === 'object' && chain.length < 5) {
    const entry = error as Record<string, unknown>
    if (chain.includes(entry)) break
    chain.push(entry)
    error = entry.cause
  }
  return chain
}

function fixedClaimError(error: unknown) {
  const chain = errorChain(error)
  const validation = chain.find(entry => entry instanceof ValidationError) as ValidationError | undefined
  const status = chain.map(entry => entry.status).find(status => typeof status === 'number' && Number.isInteger(status) && status >= 400 && status <= 599)
  const codes = [...new Set(chain.flatMap(({ code }) => typeof code === 'string' && diagnosticCodes.has(code) ? [code] : []))]
  const ownerUnique = chain.some(({ code, constraint }) => code === '23505' && typeof constraint === 'string' && ownerConstraints.has(constraint))
    || !!(validation?.data.collection === fixedRoles && validation.data.errors.length === 1
      && validation.data.errors.every(field => field.path === 'owner' && uniqueMessages.has(field.message)))
  const validationFields = ['owner', 'target'].filter(path => validation?.data.errors.some(field => field.path === path))
  const kind = validation ? 'ValidationError' : error instanceof APIError ? 'APIError' : error instanceof TypeError ? 'TypeError' : error instanceof Error ? 'Error' : 'Unknown'
  return { kind, status, codes, validationFields, ownerUnique }
}

function logFixedClaim(stage: FixedClaimStage, httpStatus: number, details: {
  reason?: 'disabled' | 'no_session' | 'owner_conflict_recovered'
  error?: ReturnType<typeof fixedClaimError>
  initialCreateError?: ReturnType<typeof fixedClaimError>
}) {
  if (process.env.NODE_ENV !== 'development') return
  // Never log the exception, request, session or any free-form error text.
  const record = { event: 'fixed_invite_claim', stage, httpStatus, ...details }
  if (httpStatus >= 400) console.error(JSON.stringify(record))
  else console.warn(JSON.stringify(record))
}

export async function POST(request: Request) {
  if (request.headers.get('x-community-request') !== '1' || request.headers.get('sec-fetch-site') === 'cross-site') return fail('操作を受け付けられません。', 403)
  const body: unknown = await request.json().catch(() => null)
  if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('入力を確認してください。')
  const data = body as Record<string, unknown>
  const str = (key: string) => typeof data[key] === 'string' ? data[key] : ''
  const action = str('action')
  const email = str('email').trim().toLowerCase()
  const name = str('name').trim()
  const password = str('password')
  const token = str('token')
  const strongPassword = () => password.length >= 10 && password.length <= 128 && password === str('confirmation')
  const inviteAction = action === 'checkInvite' || action === 'claimInvite'
  const code = inviteAction ? str('code').trim() : ''
  let fixedClaimStage: FixedClaimStage | undefined
  let initialCreateError: ReturnType<typeof fixedClaimError> | undefined
  try {
    if (inviteAction && Object.keys(data).some(key => !['action', 'code'].includes(key))) return fail('招待フォームにない項目が含まれています。')
    const fixedTarget = fixedInviteTarget(code)
    if (fixedTarget) {
      if (action === 'claimInvite') fixedClaimStage = 'code_revalidation'
      if (!developmentFixedInvitationsEnabled()) {
        if (fixedClaimStage) logFixedClaim(fixedClaimStage, 400, { reason: 'disabled' })
        return fail('招待コードが無効です。')
      }
      if (fixedClaimStage) fixedClaimStage = 'session'
      const user = await memberAuth.current()
      if (!user?.email || user.withdrawnAt) {
        if (fixedClaimStage) logFixedClaim(fixedClaimStage, 401, { reason: 'no_session' })
        return fail('仮招待コードを利用するには、先にログインしてください。', 401)
      }
      if (action === 'claimInvite') {
        fixedClaimStage = 'owner_lookup'
        const payload = await getMemberPayload()
        const options = { collection: fixedRoles, user, overrideAccess: false, depth: 0 } as const
        const findExisting = async () => (await payload.find({
          ...options, context: { devIntent: devStatusRead }, where: { owner: { equals: user.id } }, limit: 1,
        })).docs[0]
        const context = { devIntent: devFixedClaim, fixedCode: code }
        let existing = await findExisting()
        if (!existing) {
          fixedClaimStage = 'create'
          try {
            await payload.create({ ...options, context, data: { owner: user.id, target: fixedTarget } })
          } catch (error) {
            const diagnostic = fixedClaimError(error)
            if (!diagnostic.ownerUnique) throw error
            initialCreateError = diagnostic
            fixedClaimStage = 'conflict_lookup'
            existing = await findExisting()
            if (!existing) {
              fixedClaimStage = 'create'
              initialCreateError = undefined
              throw error
            }
          }
        }
        if (existing && existing.target !== fixedTarget) {
          fixedClaimStage = 'update'
          await payload.update({ ...options, id: existing.id, context, data: { target: fixedTarget } })
        }
        if (initialCreateError) logFixedClaim(fixedClaimStage, 200, { reason: 'owner_conflict_recovered', initialCreateError })
      }
      return ok({ target: fixedTarget })
    }
    if (action === 'register') {
      const development = developmentMemberSignup()
      if (Object.keys(data).some(key => !registrationFields.has(key))) return fail('登録フォームにない項目が含まれています。')
      if (!validEmail(email) || !password.trim() || (development ? password.length < 10 || password.length > 128 : !name || name.length > 80 || !strongPassword())) {
        return fail(development ? 'メールアドレスと10〜128文字のパスワードを確認してください。' : '氏名、メールアドレス、10文字以上のパスワードを確認してください。')
      }
      if (data.terms !== true || data.privacy !== true) return fail('利用規約とプライバシーポリシーへの同意を確認してください。')
      if (await memberAuth.current()) return fail('すでにログインしています。', 409)
      const payload = await getMemberPayload()
      await payload.create({
        collection: 'users', overrideAccess: false, depth: 0,
        disableVerificationEmail: development,
        context: development ? { ...memberOperation, registration: developmentRegistration } : memberOperation,
        data: { email, password, name: development ? '新しいメンバー' : name, consentAt: new Date().toISOString() },
      })
      if (development) {
        try {
          const { token } = await memberAuth.authenticate(email, password)
          if (token) { await memberAuth.start(token); return ok({ signedIn: true }) }
        } catch { /* Account was saved; let the member retry login separately. */ }
        return fail('登録は完了しましたが、自動ログインできませんでした。ログイン画面からお試しください。', 503)
      }
      return ok()
    }
    const payload = await getMemberPayload()
    if (action === 'verify') {
      if (!/^[0-9a-f]{40}$/i.test(token)) return fail('認証リンクが無効です。')
      await payload.verifyEmail({ collection: 'users', token })
      return ok()
    }
    if (action === 'login') {
      if (!validEmail(email) || !password || password.length > 128) return fail('メールアドレスとパスワードを確認してください。')
      const result = await memberAuth.authenticate(email, password)
      if (!result.token) return fail('ログインできませんでした。', 401)
      await memberAuth.start(result.token)
      return ok()
    }
    if (action === 'forgot') {
      if (!validEmail(email)) return fail('メールアドレスを確認してください。')
      await payload.forgotPassword({ collection: 'users', overrideAccess: false, data: { email } })
      return ok()
    }
    if (action === 'reset') {
      if (!strongPassword() || token.length < 24 || token.length > 160) return fail('リンクとパスワードを確認してください。')
      await payload.resetPassword({ collection: 'users', overrideAccess: false, data: { password, token } })
      return ok()
    }
    if (action === 'logout') { await memberAuth.end(); return ok() }

    const user = await memberAuth.current()
    if (inviteAction) {
      if (devCodePattern.test(code)) {
        if (!developmentInvitationsEnabled()) return fail('招待コードが無効です。')
        if (!user?.email || user.withdrawnAt) return fail('仮招待コードを利用するには、先に登録・ログインしてください。', 401)
        const codeDigest = hashDevelopmentCode(code)
        const access = { user, overrideAccess: false as const, context: { devIntent: devInviteLookup } }
        const { docs: [invite] } = await payload.find({
          ...access, collection: 'development-invitations', where: { codeDigest: { equals: codeDigest } },
          select: { target: true, recipient: true, expiresAt: true }, depth: 0, limit: 1,
        })
        if (!invite) return fail('仮招待コードが無効です。発行した管理者にご確認ください。')
        const issue = inviteProblem(invite, user.email)
        if (issue === 'recipient') return fail('招待の宛先と、ログイン中のメールアドレスが一致しません。', 403)
        if (issue === 'expired') return fail('この仮招待コードは期限切れです。')
        const used = await payload.count({ ...access, collection: 'development-invite-claims', where: { invitation: { equals: invite.id } } })
        if (used.totalDocs) return fail('この仮招待コードは使用済みです。', 409)
        if (memberRank[invite.target] <= memberRank[await resolveMemberStatus(payload, user, { includeFixed: false })]) return fail('現在と同じ、または以前の区分には切り替えられません。', 409)
        if (action === 'claimInvite') {
          try {
            await payload.create({
              collection: 'development-invite-claims', overrideAccess: false, user, depth: 0,
              context: { devIntent: devInviteClaim, devCodeDigest: codeDigest },
              data: { invitation: invite.id, owner: user.id, target: invite.target, ownerTarget: JSON.stringify([user.id, invite.target]) },
            })
          } catch (error) {
            // The uniqueness constraint is the final arbiter when requests race.
            const consumed = await payload.count({ ...access, collection: 'development-invite-claims', where: { invitation: { equals: invite.id } } })
            const status = typeof error === 'object' && error && 'status' in error ? error.status : undefined
            if (consumed.totalDocs || error instanceof ValidationError || status === 409) return fail('この仮招待コードは使用済みか、すでに区分が切り替わっています。', 409)
            if (status === 403) return fail('仮招待コードが無効です。', 403)
            throw error
          }
        }
        return ok({ target: invite.target })
      }
      if (!/^[a-zA-Z0-9_-]{24,96}$/.test(code)) return fail('招待コードが無効です。人事から届いたコードを確認してください。')
      if (action === 'claimInvite' && !user) return fail('先にログインしてください。', 401)
      if (action === 'claimInvite' && user?._verified !== true) return fail('招待コードを連携するには、メール認証済みのアカウントでログインしてください。', 403)
      const { docs: [invite] } = await payload.find({ collection: 'invitations', overrideAccess: false, user, context: inviteLookup, depth: 0, limit: 1, where: { codeDigest: { equals: digest(code) } } })
      if (!invite) return fail('招待コードが無効です。人事から届いたコードを確認してください。')
      if (Date.parse(invite.expiresAt) <= Date.now()) return fail('この招待コードは期限切れです。人事に再発行を依頼してください。')
      const used = await payload.count({ collection: 'invitation-claims', overrideAccess: false, user, context: inviteLookup, where: { invitation: { equals: invite.id } } })
      if (used.totalDocs) return fail('この招待コードは使用済みです。', 409)
      if (user && user.email?.toLowerCase() !== invite.recipient) return fail('招待の宛先と、ログイン中のメールアドレスが一致しません。', 403)
      if (user) {
        const status = await resolveMemberStatus(payload, user, { includeDevelopment: false })
        if (memberRank[invite.target] <= memberRank[status]) return fail('現在と同じ、または以前の区分には切り替えられません。', 409)
        if (action === 'claimInvite') {
          try {
            await payload.create({ collection: 'invitation-claims', overrideAccess: false, user, depth: 0, context: { inviteClaim: true }, data: { invitation: invite.id, owner: user.id, target: invite.target, ownerTarget: `${user.id}:${invite.target}` } })
          } catch {
            return fail('コードを利用できませんでした。使用済みか、すでに区分が切り替わっている可能性があります。', 409)
          }
        }
      }
      return ok({ target: invite.target })
    }
    if (!user) return fail('ログインしてください。', 401)
    const update = async (patch: Partial<Pick<User, 'name' | 'bio' | 'onboarded' | 'withdrawnAt' | 'pendingEmail' | 'emailChangeDigest' | 'emailChangeExpires'>> & { password?: string }) => payload.update({
      collection: 'users', id: user.id, user, overrideAccess: false, depth: 0, context: memberOperation, data: patch,
    })
    if (action === 'profile') {
      const bio = str('bio').trim()
      if (!name || name.length > 80 || bio.length > 600) return fail('表示名と自己紹介の文字数を確認してください。')
      await update({ name, bio, onboarded: true })
      return ok()
    }
    if (action === 'withdraw') {
      await update({ withdrawnAt: new Date().toISOString(), pendingEmail: null, emailChangeDigest: null, emailChangeExpires: null })
      await memberAuth.end(true)
      return ok()
    }
    if (action === 'password' || action === 'emailStart') {
      const current = str('current')
      if (!current || current.length > 128 || !user.email) return fail('現在のパスワードを入力してください。')
      if (action === 'password' && !strongPassword()) return fail('新しいパスワードを10文字以上で入力し、確認欄と一致させてください。')
      if (action === 'emailStart' && (!validEmail(email) || email === user.email)) return fail('現在と異なる有効なメールアドレスを入力してください。')
      const passwordCheck = await memberAuth.authenticate(user.email, current).catch(() => null)
      if (!passwordCheck?.token) return fail('現在のパスワードが一致しません。', 403)
      if (action === 'password') {
        await update({ password })
        await memberAuth.end(true)
        return ok()
      }
      await memberAuth.revoke(passwordCheck.token)
      const secret = randomBytes(32).toString('hex')
      await update({ pendingEmail: email, emailChangeDigest: digest(secret), emailChangeExpires: new Date(Date.now() + 3600000).toISOString() })
      await payload.sendEmail({ to: email, subject: 'COMMUNITY｜メールアドレス変更の確認', html: `<p><a href="${mailLink('email-confirm', secret)}">メールアドレスの変更を確定する</a></p><p>リンクの有効期限は1時間です。変更を依頼したアカウントでログインしてから開いてください。</p>` })
      return ok()
    }
    if (action === 'emailConfirm') {
      if (!/^[0-9a-f]{64}$/.test(token)) return fail('確認リンクが無効です。')
      const where: Where = { id: { equals: user.id }, emailChangeDigest: { equals: digest(token) }, emailChangeExpires: { greater_than: new Date().toISOString() } }
      const { docs: [owner] } = await payload.find({ collection: 'users', overrideAccess: false, user, context: memberOperation, depth: 0, where, limit: 1 })
      if (!owner?.pendingEmail) return fail('この確認リンクは無効か、期限切れです。')
      const { docs } = await payload.update({ collection: 'users', overrideAccess: false, user, context: memberOperation, depth: 0, where, data: { email: owner.pendingEmail, pendingEmail: null, emailChangeDigest: null, emailChangeExpires: null } })
      if (!docs.length) return fail('メールアドレスを変更できませんでした。')
      await memberAuth.end(true)
      return ok()
    }
    return fail('操作を確認してください。')
  } catch (error) {
    if (fixedClaimStage) logFixedClaim(fixedClaimStage, 503, { error: fixedClaimError(error), initialCreateError })
    const kind = error instanceof Error ? error.constructor.name : ''
    if (action === 'login') return fail(kind === 'UnverifiedEmail' ? 'メールが未認証です。認証メールのリンクを開いてください。' : 'ログインできませんでした。入力内容やアカウントの状態を確認してください。', 401)
    if (action === 'verify' || action === 'reset') return fail('リンクが無効か、すでに使用済みです。', 400)
    if (action === 'register' && error instanceof ValidationError) {
      if (error.data.errors.some(field => field.path === 'email')) return fail('このメールアドレスはすでに登録されているか、使用できません。ログインまたはパスワード再設定をお試しください。', 409)
      return fail('登録できませんでした。入力欄を確認してください。')
    }
    return fail('操作を完了できませんでした。時間をおいて再度お試しください。', 503)
  }
}
