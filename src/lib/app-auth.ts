import 'server-only'
import { cookies } from 'next/headers'
import { createPayloadRequest, getPayload, loginOperation, logoutOperation } from 'payload'
import config from '@payload-config'

export const getMemberPayload = () => getPayload({ config })
const cookieName = 'app-session'
const tokenHeaders = (token: string) => new Headers({ Authorization: `JWT ${token}`, DisableAutologin: 'true' })

export function createAppAuth(collection: 'users') {
  async function current() {
    const token = (await cookies()).get(cookieName)?.value
    if (!token) return null
    const payload = await getMemberPayload()
    const { user } = await payload.auth({ headers: tokenHeaders(token) })
    return user?.collection === collection && !user.withdrawnAt && user._verified === true ? user : null
  }
  async function authenticate(email: string, password: string) {
    const payload = await getMemberPayload()
    return loginOperation({ collection: payload.collections[collection], data: { email, password }, overrideAccess: false, req: await createPayloadRequest({ payload }) })
  }
  async function start(token: string) {
    await (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' || process.env.NEXT_PUBLIC_SITE_URL?.startsWith('https:'), sameSite: 'lax', path: '/', maxAge: 43200 })
  }
  async function revoke(token: string, allSessions = false) {
    const payload = await getMemberPayload()
    const { user } = await payload.auth({ headers: tokenHeaders(token) })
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
