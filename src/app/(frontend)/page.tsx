import { redirect } from 'next/navigation'
import SignedIn from '@/community/SignedIn'
import { memberAuth } from '@/lib/app-auth'
import { memberView } from '@/lib/member-records'

export default async function HomePage() {
  const user = await memberAuth.current()
  if (!user) redirect('/account/login')
  if (!user.onboarded) redirect('/account/profile')
  return <SignedIn member={await memberView(user)}/>
}
