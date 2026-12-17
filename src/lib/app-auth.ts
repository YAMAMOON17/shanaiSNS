import 'server-only'
import { cookies } from 'next/headers'
import { createPayloadRequest, getPayload, JWTAuthentication, loginOperation, logoutOperation } from 'payload'
import config from '@payload-config'
import { developmentMemberSignup } from './member-auth-policy'

export const getMemberPayload = () => getPayload({ config })
const cookieName = 'app-session'
const tokenHeaders = (token: string) => new Headers({ Authorization: `JWT ${token}`, DisableAutologin: 'true' })

export function createAppAuth(collection: 'users') {
  function loginCollection(payload: Awaited<ReturnType<typeof getMemberPayload>>) {
    const original = payload.collections[collection]
    // Keep Payload's registered schema, verification tokens and REST auth unchanged.
    return developmentMemberSignup() ? { ...original, config: { ...original.config, auth: { ...original.config.auth, verify: false as const } } } : original
  }
  async function authenticateToken(token: string) {
    const payload = await getMemberPayload()
    const headers = tokenHeaders(token)
    if (!developmentMemberSignup()) return { payload, ...await payload.auth({ headers }) }
    // Only the isolated app-session cookie uses this development-only config.
    // Payload still validates the JWT and checks that its server session exists.
    const scopedPayload: typeof payload = Object.create(payload)
    scopedPayload.collections = { ...payload.collections, [collection]: loginCollection(payload) }
    return { payload, ...await JWTAuthentication({ headers, payload: scopedPayload }) }
  }
  async function current() {
    const token = (await cookies()).get(cookieName)?.value
    if (!token) return null
    const { user } = await authenticateToken(token)
    return user?.collection === collection && !user.withdrawnAt && (user._verified === true || developmentMemberSignup()) ? user : null
  }
  async function authenticate(email: string, password: string) {
    const payload = await getMemberPayload()
    return loginOperation({ collection: loginCollection(payload), data: { email, password }, overrideAccess: false, req: await createPayloadRequest({ payload }) })
  }
  async function start(token: string) {
    await (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: 43200 })
  }
  async function revoke(token: string, allSessions = false) {
    const { payload, user } = await authenticateToken(token)
    if (user?.collection === collection) {
      const req = await createPayloadRequest({ payload, user, req: { headers: tokenHeaders(token) } })
      await logoutOperation({ collection: payload.collections[collection], req, allSessions })
    }
  }
  async function end(allSessions = false) {
    const jar = await cookies()
    const token = jar.get(cookieName)?.value
    try { if (token) await revoke(token, allSessions) } finally { jar.delete(cookieName) }
  }
  return { current, authenticate, start, end, revoke }
}

export const memberAuth = createAppAuth('users')
