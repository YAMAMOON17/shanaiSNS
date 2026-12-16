import type { PayloadEmailAdapter } from 'payload'

export const memberMail: PayloadEmailAdapter = () => ({
  name: 'resend',
  defaultFromAddress: process.env.RESEND_FROM_EMAIL || '',
  defaultFromName: 'COMMUNITY',
  async sendEmail(message) {
    const from = process.env.RESEND_FROM_EMAIL
    const key = process.env.RESEND_API_KEY
    if (!key || !from) throw new Error('Email delivery is not configured')
    const to = typeof message.to === 'string' ? [message.to] : message.to
    if (!Array.isArray(to) || to.some(address => typeof address !== 'string')) throw new Error('Email address format is unsupported')
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: `COMMUNITY <${from}>`, to, subject: message.subject, html: message.html, text: message.text }),
      signal: AbortSignal.timeout(10000),
    })
    if (!response.ok) throw new Error('Email delivery failed')
  },
})

export function mailLink(step: string, token: string) {
  const base = process.env.NEXT_PUBLIC_SITE_URL
  if (!base) throw new Error('Site URL is not configured')
  const url = new URL(`/account/${step}`, base)
  url.hash = new URLSearchParams({ token }).toString()
  return url.toString()
}
