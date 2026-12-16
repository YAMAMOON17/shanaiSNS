import { useCallback, useEffect, useRef, useState } from 'react'
import type { DirectoryView, RosterView } from '@/lib/community-view'

const endpoint = '/community-api'
const empty: DirectoryView = { groups: [], invitations: [] }

export async function updateMembership(payload: { action: 'join' | 'leave'; slug?: string; invitation?: string }) {
  const response = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1' }, body: JSON.stringify(payload) })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || '参加状態を保存できませんでした。')
  return result as { membership: string }
}

export function useCommunityDirectory(route: string) {
  const sequence = useRef(0)
  const [view, setView] = useState(empty)
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading')
  const refresh = useCallback(async () => {
    const current = ++sequence.current
    try {
      const response = await fetch(endpoint, { cache: 'no-store' })
      if (!response.ok) throw new Error()
      const next: DirectoryView = await response.json()
      if (current === sequence.current) { setView(next); setState('ready') }
    } catch {
      if (current === sequence.current) { setView(empty); setState('error') }
    }
  }, [])
  useEffect(() => {
    void refresh()
    const onFocus = () => { void refresh() }
    window.addEventListener('focus', onFocus)
    return () => { sequence.current++; window.removeEventListener('focus', onFocus) }
  }, [route, refresh])
  return { view, state, refresh }
}

export function useCommunityRoster(slug: string | undefined, refreshKey: unknown) {
  const [page, setPage] = useState(1)
  const [record, setRecord] = useState<{ slug: string; page: number; value: RosterView | 'error' }>()
  useEffect(() => { setPage(1) }, [slug])
  useEffect(() => {
    if (!slug) return
    const controller = new AbortController()
    fetch(`${endpoint}?${new URLSearchParams({ roster: slug, page: String(page) })}`, { signal: controller.signal, cache: 'no-store' })
      .then(async response => {
        if (!response.ok) throw new Error()
        const value: RosterView = await response.json()
        if (!controller.signal.aborted) setRecord({ slug, page, value })
      }).catch(() => { if (!controller.signal.aborted) setRecord({ slug, page, value: 'error' }) })
    return () => controller.abort()
  }, [slug, page, refreshKey])
  return { roster: slug && record?.slug === slug && record.page === page ? record.value : undefined, page, setPage }
}
