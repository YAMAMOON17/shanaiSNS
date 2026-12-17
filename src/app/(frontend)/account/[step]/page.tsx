import { notFound, redirect } from 'next/navigation'
import Account from '@/community/Account'
import type { AccountStep } from '@/community/Account'
import { memberAuth } from '@/lib/app-auth'
import { memberView } from '@/lib/member-records'
import { developmentMemberSignup } from '@/lib/member-auth-policy'

const steps = new Set(['login', 'register', 'verify', 'profile', 'invite', 'forgot', 'reset', 'password', 'email', 'email-confirm', 'terms', 'privacy'])
const fixedSteps = ['terms', 'privacy', 'verify', 'forgot', 'reset']

export function generateStaticParams() {
  return fixedSteps.map(step => ({ step }))
}

export default async function MemberPage({ params }: { params: Promise<{ step: string }> }) {
  const { step } = await params
  if (!steps.has(step)) notFound()
  if (fixedSteps.includes(step)) return <Account step={step as AccountStep} user={null}/>
  const identity = await memberAuth.current()
  if (!identity && ['profile','password','email'].includes(step)) redirect('/account/login')
  const developmentSignup = developmentMemberSignup()
  if (identity && ['login','register'].includes(step)) redirect(identity.onboarded || developmentSignup ? '/#home' : '/account/profile')
  const user = identity ? await memberView(identity) : null
  return <Account key={step} step={step as AccountStep} user={user} developmentSignup={developmentSignup}/>
}
