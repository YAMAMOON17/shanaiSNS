'use client'

import dynamic from 'next/dynamic'
import { useEffect } from 'react'
import type { MemberView } from '@/lib/member-view'

const App = dynamic(() => import('./App'), { ssr: false, loading: () => <main className="grid min-h-dvh place-items-center bg-canvas text-sm font-bold text-muted">コミュニティを開いています…</main> })
export default function SignedIn({ member }: { member: MemberView }) {
  useEffect(() => {
    const recheck = (event: PageTransitionEvent) => { if (event.persisted) location.reload() }
    const sessionChange = (event: StorageEvent) => { if (event.key === 'community:session-ended' && event.newValue?.startsWith(`${member.id}:`)) location.reload() }
    window.addEventListener('pageshow', recheck)
    window.addEventListener('storage', sessionChange)
    return () => { window.removeEventListener('pageshow', recheck); window.removeEventListener('storage', sessionChange) }
  }, [member.id])
  return <App key={member.id} member={member}/>
}
