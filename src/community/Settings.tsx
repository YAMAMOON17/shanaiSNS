import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import NextImage from 'next/image'
import { memberLabels } from '@/lib/member-view'
import type { MemberView } from '@/lib/member-view'

const palettes = {
  ocean: { label: 'Ocean Blue', ja: '澄んだ海のブルー', main: '#245bce', accent: '#63a8f5', canvas: '#f5f8fd', tint: '#eaf2ff', bright: '#9fc4ff', dark: '#10264d' },
  mint: { label: 'Mint Green', ja: '穏やかなミント', main: '#18745b', accent: '#59c9a5', canvas: '#f1f9f5', tint: '#ddf3e9', bright: '#78e1bd', dark: '#11382f' },
  lavender: { label: 'Lavender', ja: '柔らかなラベンダー', main: '#6740a9', accent: '#aa87e9', canvas: '#f8f4fc', tint: '#efe6fa', bright: '#cfb5ff', dark: '#342051' },
  sunset: { label: 'Sunset Orange', ja: 'あたたかな夕焼け', main: '#9f481c', accent: '#f49b63', canvas: '#fff6ef', tint: '#fce9dc', bright: '#ffb283', dark: '#4b271c' },
  mono: { label: 'Monochrome', ja: '端正なグレースケール', main: '#3f4856', accent: '#929baa', canvas: '#f3f4f6', tint: '#e7e9ed', bright: '#c6cdd6', dark: '#252b35' },
}
const backgrounds = {
  clean: 'シンプル', gradient: 'ソフトグラデーション', dots: 'ドット模様',
  wave: 'ウェーブ模様', geometry: '幾何学模様', custom: 'カスタム画像',
}
const modes = { light: 'ライト', dark: 'ダーク', system: 'システムに合わせる' }
const sizes = { normal: '標準', large: '大きめ', largest: '特大' }
const densities = { compact: 'コンパクト', normal: '標準', relaxed: 'ゆったり' }
const sections = [
  { id: 'account', title: 'アカウント設定', desc: 'プロフィール情報とアカウントの概要', icon: 'person' },
  { id: 'theme', title: 'デザイン・テーマ設定', desc: 'テーマカラー、背景、ライブプレビュー', icon: 'palette' },
  { id: 'notifications', title: '通知設定', desc: 'お知らせとメッセージの通知バッジ', icon: 'bell' },
  { id: 'privacy', title: 'プライバシー・セキュリティ', desc: '検索結果への表示と投稿の公開範囲', icon: 'lock' },
  { id: 'display', title: '表示・アクセシビリティ', desc: '明るさ、文字サイズ、表示密度', icon: 'display' },
  { id: 'help', title: 'ヘルプ・お問い合わせ', desc: 'よくある質問と問い合わせ先', icon: 'help' },
  { id: 'legal', title: '利用規約・プライバシーポリシー', desc: '利用ルールとデータの取り扱い', icon: 'file' },
  { id: 'session', title: 'ログアウト・退会', desc: 'ログイン状態とアカウント利用の管理', icon: 'exit' },
] as const
export type Preferences = {
  theme: keyof typeof palettes
  background: keyof typeof backgrounds
  image: string
  mode: keyof typeof modes
  size: keyof typeof sizes
  density: keyof typeof densities
  noticeBadges: boolean
  chatBadges: boolean
  discoverable: boolean
  scope: '全体公開' | '部署内' | '同期内'
}
export const defaults: Preferences = {
  theme: 'ocean', background: 'clean', image: '', mode: 'light', size: 'normal', density: 'normal',
  noticeBadges: true, chatBadges: true, discoverable: true, scope: '全体公開',
}
// A stable demo identity; names can change without changing the storage key.
export const demoAccount = 'demo-employee-001'
const storageKey = (id: string) => `community:preferences:v1:${id}`
const has = (obj: object, value: unknown) => typeof value === 'string' && Object.hasOwn(obj, value)
export function loadPreferences(id: string): Preferences {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey(id)) || 'null')
    if (!value || typeof value !== 'object') return defaults
    return {
      theme: has(palettes, value.theme) ? value.theme : defaults.theme,
      background: has(backgrounds, value.background) ? value.background : defaults.background,
      image: typeof value.image === 'string' && value.image.startsWith('data:image/jpeg;base64,') ? value.image : '',
      mode: has(modes, value.mode) ? value.mode : defaults.mode,
      size: has(sizes, value.size) ? value.size : defaults.size,
      density: has(densities, value.density) ? value.density : defaults.density,
      noticeBadges: typeof value.noticeBadges === 'boolean' ? value.noticeBadges : defaults.noticeBadges,
      chatBadges: typeof value.chatBadges === 'boolean' ? value.chatBadges : defaults.chatBadges,
      discoverable: typeof value.discoverable === 'boolean' ? value.discoverable : defaults.discoverable,
      scope: ['全体公開', '部署内', '同期内'].includes(value.scope) ? value.scope : defaults.scope,
    }
  } catch { return defaults }
}
export function storePreferences(id: string, prefs: Preferences | null) {
  try {
    if (prefs) localStorage.setItem(storageKey(id), JSON.stringify(prefs))
    else localStorage.removeItem(storageKey(id))
    return true
  } catch { return false }
}
export function visualStyle(prefs: Preferences, systemDark: boolean): CSSProperties {
  const p = palettes[prefs.theme]
  const dark = prefs.mode === 'dark' || (prefs.mode === 'system' && systemDark)
  const large = prefs.size === 'large' ? 2 : prefs.size === 'largest' ? 4 : 0
  const varMap = {
    '--color-blue': dark ? p.bright : p.main,
    '--color-ink': dark ? '#f0f3fa' : '#101d36',
    '--color-muted': dark ? '#b7c3d5' : '#52627b',
    '--color-canvas': dark ? '#111723' : p.canvas,
    '--color-white': dark ? '#1c2533' : '#ffffff',
    '--color-ice': dark ? `color-mix(in srgb, ${p.bright} 17%, #1c2533)` : p.tint,
    '--color-line': dark ? `color-mix(in srgb, ${p.bright} 23%, #1c2533)` : `color-mix(in srgb, ${p.main} 13%, white)`,
    '--color-sky': p.accent,
    '--color-on-brand': dark ? '#142032' : '#ffffff',
    '--color-hero': p.dark,
    '--color-hero-text': '#ffffff',
    '--color-button': dark ? p.bright : p.main,
    '--color-nav': dark ? `color-mix(in srgb, ${p.bright} 21%, #1c2533)` : p.tint,
    '--color-inverse': dark ? '#101d36' : '#ffffff',
    '--color-scrim': dark ? '#050810a8' : '#101d3677',
    '--color-positive': dark ? '#a5edbd' : '#1e6640',
    '--color-positive-bg': dark ? '#183a2b' : '#e9f7ef',
    '--color-negative': dark ? '#ffb9b9' : '#9a3131',
    '--color-negative-bg': dark ? '#48282f' : '#fff1f1',
    '--color-brand-hover': dark ? `color-mix(in srgb, ${p.bright} 85%, white)` : `color-mix(in srgb, ${p.main} 88%, black)`,
    '--text-xs': `${12 + large}px`, '--text-sm': `${14 + large}px`, '--text-base': `${16 + large}px`,
    '--text-lg': `${18 + large}px`, '--text-xl': `${20 + large}px`,
    '--feed-gap': prefs.density === 'compact' ? '10px' : prefs.density === 'relaxed' ? '24px' : '16px',
    '--feed-pad': prefs.density === 'compact' ? '12px' : prefs.density === 'relaxed' ? '23px' : '17px',
  }
  return { ...varMap, colorScheme: dark ? 'dark' : 'light' } as CSSProperties
}
function backgroundStyle(background: Preferences['background'], image = ''): CSSProperties {
  const ink = 'color-mix(in srgb, var(--color-blue) 11%, transparent)'
  switch (background) {
    case 'gradient': return { backgroundImage: `radial-gradient(ellipse at 95% 0%, color-mix(in srgb, var(--color-sky) 26%, transparent), transparent 55%), linear-gradient(150deg, var(--color-ice), var(--color-canvas) 65%)` }
    case 'dots': return { backgroundImage: `radial-gradient(${ink} 1.4px, transparent 1.6px)`, backgroundSize: '17px 17px' }
    case 'wave': return { backgroundImage: `repeating-radial-gradient(ellipse at 90% -55%, transparent 0 23px, ${ink} 24px 25px, transparent 26px 33px)`, backgroundSize: '260px 120px' }
    case 'geometry': return { backgroundImage: `linear-gradient(135deg, ${ink} 25%, transparent 25% 75%, ${ink} 75%), linear-gradient(45deg, ${ink} 25%, transparent 25% 75%, ${ink} 75%)`, backgroundSize: '46px 46px' }
    case 'custom': return image ? { backgroundImage: `linear-gradient(color-mix(in srgb, var(--color-canvas) 83%, transparent), color-mix(in srgb, var(--color-canvas) 83%, transparent)), url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : {}
    default: return {}
  }
}
export function appBackground(prefs: Preferences) {
  return { ...backgroundStyle(prefs.background, prefs.image), backgroundAttachment: 'fixed' }
}
const glyphs: Record<string, string> = {
  gear: 'M10 2h4l.7 2.8 2.1 1.2 2.8-.8 2 3.5-2 2v2.6l2 2-2 3.5-2.8-.8-2.1 1.2L14 22h-4l-.7-2.8L7.2 18l-2.8.8-2-3.5 2-2v-2.6l-2-2 2-3.5 2.8.8 2.1-1.2L10 2Zm5 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  person: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-13a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  palette: 'M12 3a9 9 0 1 0 0 18h1.7a2 2 0 0 0 1.3-3.5 1.5 1.5 0 0 1 1-2.5h1.5a3.5 3.5 0 0 0 3.5-3.5A8.8 8.8 0 0 0 12 3ZM7.5 11h.01m3-4h.01m5 1h.01m2.8 3.5h.01',
  bell: 'M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10m-8 13a2 2 0 0 0 4 0',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  display: 'M3 4h18v13H3z M8 21h8m-4-4v4',
  help: 'M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2m0 3h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z',
  file: 'M5 3h10l4 4v14H5zm9 0v5h5M8 12h8m-8 4h8',
  exit: 'M11 4H4v16h7m3-4 4-4-4-4m-5 4h12',
  arrow: 'M4 12h15m-6-6 6 6-6 6', back: 'M20 12H5m6-6-6 6 6 6', check: 'm5 12 4 4L19 6',
  image: 'M3 5h18v14H3z M7 10h.01M3 17l5-5 4 4 4-5 5 5',
  spark: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2Z',
  reset: 'M3 11a9 9 0 1 1 2.5 7M3 4v7h7',
}
export function SettingIcon({ name = 'gear', size = 20 }: { name?: string; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={glyphs[name] || glyphs.gear}/></svg>
}
const card = 'rounded-2xl border border-line bg-white'
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-blue hover:bg-ice'
const solid = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-button px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ice disabled:text-muted'
const select = 'min-h-11 rounded-xl border border-line bg-canvas px-3 text-sm font-bold text-ink'
const entries = <T extends Record<string, string>>(value: T) => Object.entries(value) as [keyof T, string][]
function Artwork() {
  return <svg aria-hidden="true" viewBox="0 0 500 220" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 h-full w-full">
    <defs><radialGradient id="settings-glow"><stop stopColor="var(--color-sky)" stopOpacity=".5"/><stop offset="1" stopColor="var(--color-sky)" stopOpacity="0"/></radialGradient></defs>
    <ellipse cx="392" cy="90" rx="158" ry="130" fill="url(#settings-glow)"/>
    {Array.from({length:17}, (_, i) => <path key={i} d={`M${198 + i * 7} 247C 325 ${119 - i * 3} 352 ${234 - i * 12} 510 ${28 + i * 8}`} fill="none" stroke="var(--color-sky)" strokeOpacity={0.21 + i * .018}/>)}
    <path d="M421 45v19m-9.5-9.5h19m-77 75v12m-6-6h12m105-14v10m-5-5h10" stroke="#fff" opacity=".7" strokeLinecap="round"/>
  </svg>
}
function Preview({ prefs, systemDark }: { prefs: Preferences; systemDark: boolean }) {
  const p = palettes[prefs.theme]
  return <aside className="order-first min-w-0 min-[1220px]:sticky min-[1220px]:top-24 min-[1220px]:order-none">
    <div className={`${card} overflow-hidden`}>
      <div className="flex items-center justify-between gap-2 px-4 py-3.5"><h2 className="flex items-center gap-2 text-sm font-extrabold"><SettingIcon name="display" size={17}/> ライブプレビュー</h2><span className="rounded-full bg-ice px-2 py-1 text-xs font-extrabold tracking-wider text-blue">LIVE</span></div>
      <div className="mx-3 mb-3 min-w-0 overflow-hidden rounded-xl border border-line bg-canvas text-ink" style={visualStyle(prefs, systemDark)}>
        <div className="flex items-center gap-2 border-b border-line bg-white p-2.5"><div className="flex gap-1" aria-hidden="true">{[0, 1, 2].map(i => <span key={i} className="size-1.5 rounded-full bg-sky"/>)}</div><span className="mx-auto text-xs font-extrabold tracking-wider text-muted">COMMUNITY / HOME</span></div>
        <div className="grid p-3" style={{ ...backgroundStyle(prefs.background, prefs.image), gap: 'var(--feed-gap)' }}>
          <div className="relative isolate overflow-hidden rounded-xl bg-hero p-3 text-[#fff]"><div className="pointer-events-none absolute inset-0 -z-10"><Artwork/></div><span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wider"><SettingIcon name="spark" size={14}/> TODAY’S TOPIC</span><p className="mt-2 text-sm font-extrabold">今日の小さな楽しみは？</p></div>
          <div className={`${card} grid gap-2 p-[var(--feed-pad)]`}><div className="flex items-center gap-2"><NextImage width={32} height={32} src="/media/avatar-47.jpg" alt="" className="size-8 rounded-full bg-ice object-cover"/><span className="text-sm font-bold">田中 葵</span></div><p className="text-sm leading-relaxed text-ink">お気に入りのカフェを見つけました。</p><span className="w-fit rounded-md bg-ice px-2 py-1 text-xs font-bold text-blue"># カフェ巡り部</span></div>
        </div>
      </div>
    </div>
    <p className="mt-3 flex items-center gap-2 px-1 text-sm text-muted"><span className="size-3 shrink-0 rounded-full bg-blue"/>{p.label} <span aria-hidden="true">·</span> {backgrounds[prefs.background]}</p>
  </aside>
}
function Panel({ index, title, desc, children }: { index: string; title: string; desc: string; children: ReactNode }) {
  return <section className={`${card} p-4 sm:p-5`}><div className="mb-4 flex items-start gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-ice text-xs font-extrabold text-blue">{index}</span><div><h2 className="text-lg font-extrabold">{title}</h2><p className="mt-1 text-sm leading-6 text-muted">{desc}</p></div></div>{children}</section>
}
function OptionRow<T extends string>({ label, values, value, change }: { label: string; values: [T, string][]; value: T; change: (v: T) => void }) {
  return <fieldset><legend className="mb-2 text-sm font-bold">{label}</legend><div className="flex flex-wrap gap-2">{values.map(([id, text]) => <label key={id} className={`relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm font-bold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${value === id ? 'border-blue bg-ice text-blue' : 'border-line bg-white text-ink'}`}><input className="sr-only" type="radio" name={label} value={id} checked={value === id} onChange={() => change(id)}/>{value === id && <SettingIcon name="check" size={15}/ >}{text}</label>)}</div></fieldset>
}
function Toggle({ label, detail, value, update }: { label: string; detail: string; value: boolean; update: (v: boolean) => void }) {
  return <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 py-2"><span><span className="block text-sm font-extrabold">{label}</span><span className="mt-1 block text-sm text-muted">{detail}</span></span><input type="checkbox" role="switch" checked={value} onChange={e => update(e.target.checked)} className="peer sr-only"/><span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full bg-muted after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-[#fff] peer-checked:bg-blue peer-checked:after:translate-x-5 peer-checked:after:bg-on-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3"/></label>
}
export async function imageData(file: File) {
  if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 10 * 1024 * 1024) throw Error('JPEG・PNG・WebP（10MB以下）を選択してください。')
  const src = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 1440 / Math.max(img.width, img.height))
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw Error('画像を読み込めませんでした。')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', .8)
  } finally { URL.revokeObjectURL(src) }
}
type Props = {
  detail?: string; saved: Preferences; draft: Preferences; setDraft: (value: Preferences | ((p: Preferences) => Preferences)) => void;
  systemDark: boolean; onSave: (value: Preferences) => void; user: { name: string; role: string };
  member: MemberView; onEdit: () => void; onContact: () => void; onSessionEnd: (withdraw: boolean) => Promise<string | undefined>;
}
export default function Settings({ detail, saved, draft, setDraft, systemDark, onSave, user, member, onEdit, onContact, onSessionEnd }: Props) {
  const section = sections.find(x => x.id === detail)
  const [imageError, setImageError] = useState('')
  const [busy, setBusy] = useState(false)
  const readVersion = useRef(0)
  const [confirmation, setConfirmation] = useState<'logout' | 'leave' | ''>('')
  const [sessionError, setSessionError] = useState('')
  const [sessionBusy, setSessionBusy] = useState(false)
  const confirm = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (confirmation && confirm.current && !confirm.current.open) confirm.current.showModal()
  }, [confirmation])
  useEffect(() => () => { readVersion.current += 1 }, [])
  const update = <K extends keyof Preferences>(key: K, value: Preferences[K]) => setDraft(prev => ({ ...prev, [key]: value }))
  const changed = (Object.keys(draft) as (keyof Preferences)[]).some(key => saved[key] !== draft[key])
  const saveBar = (reset: () => void) => <div className={`${card} flex flex-wrap items-center justify-between gap-3 p-3 sm:px-4`}><p aria-live="polite" className="text-sm text-muted">{changed ? '未適用の変更があります' : 'すべての変更を適用済み'}</p><div className="flex flex-wrap gap-2"><button onClick={reset} className={button}><SettingIcon name="reset" size={16}/> 初期設定に戻す</button><button className={solid} disabled={busy || !changed || (draft.background === 'custom' && !draft.image)} onClick={() => onSave(draft)}><SettingIcon name="check" size={17}/> 適用する</button></div></div>
  if (!section) {
    return <div className="grid gap-5">
      <header><p className="text-xs font-extrabold tracking-[.2em] text-blue">SETTINGS</p><h1 className="mt-1 text-[30px] font-extrabold tracking-tight sm:text-[36px]">設定</h1><p className="mt-2 text-sm leading-6 text-muted">アカウントや通知、アプリの見た目を自分に合わせて管理できます。</p></header>
      <section className="relative isolate overflow-hidden rounded-[22px] bg-hero p-5 text-[#fff] sm:p-7"><div className="pointer-events-none absolute inset-0 -z-10"><Artwork/></div><p className="flex items-center gap-2 text-xs font-extrabold tracking-[.18em]"><SettingIcon name="spark" size={16}/> PERSONALIZE YOUR SPACE</p><h2 className="mt-3 text-[23px] font-extrabold sm:text-[29px]">いつもの場所を、自分らしく。</h2><p className="mt-2 max-w-md text-sm leading-6">気分に合う色や背景を選んで、フィードを自分好みに。</p><a href="#settings/theme" className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#fff] px-4 text-sm font-extrabold text-hero">テーマをカスタマイズ <SettingIcon name="arrow" size={17}/></a></section>
      <nav aria-label="設定カテゴリー" className="grid gap-3 md:grid-cols-2">{sections.map(item => <a key={item.id} href={`#settings/${item.id}`} className={`${card} group flex min-h-[86px] items-center gap-3 p-3.5 hover:border-blue sm:p-4`}><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-ice text-blue"><SettingIcon name={item.icon}/></span><span className="min-w-0 flex-1"><strong className="block text-sm">{item.title}</strong><span className="mt-1 block text-sm leading-6 text-muted">{item.desc}</span></span><span className="text-muted group-hover:text-blue"><SettingIcon name="arrow" size={17}/></span></a>)}</nav>
    </div>
  }
  return <div className="grid gap-5">
    <header><a href="#settings" className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-blue hover:underline"><SettingIcon name="back" size={17}/> 設定一覧</a><p className="text-xs font-extrabold tracking-[.2em] text-blue">SETTINGS / {section.id.toUpperCase()}</p><h1 className="mt-2 text-[26px] leading-tight font-extrabold tracking-tight sm:text-[34px]">{section.title}</h1><p className="mt-2 text-sm leading-6 text-muted">{section.desc}</p></header>
    {(detail === 'theme' || detail === 'display') && <>
      {saveBar(() => { readVersion.current++; setBusy(false); setImageError(''); setDraft(prev => detail === 'theme' ? { ...prev, theme: defaults.theme, background: defaults.background, image: '', mode: defaults.mode } : { ...prev, size: defaults.size, density: defaults.density, mode: defaults.mode }) })}
      <div className="grid min-w-0 items-start gap-4 min-[1220px]:grid-cols-[minmax(0,1fr)_minmax(280px,.59fr)]">
        <div className="grid min-w-0 gap-4">
          {detail === 'theme' ? <>
            <Panel index="01" title="カラーテーマ" desc="色を選ぶとプレビューが変わります。「適用する」で、すべての画面に反映します。">
              <fieldset className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"><legend className="sr-only">カラーテーマ</legend>{(Object.keys(palettes) as Preferences['theme'][]).map(id => { const p = palettes[id]; return <label key={id} className={`relative min-w-0 cursor-pointer overflow-hidden rounded-xl border p-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${draft.theme === id ? 'border-blue bg-ice text-blue' : 'border-line bg-white'}`}><input type="radio" className="sr-only" name="palette" checked={draft.theme === id} onChange={() => update('theme', id)}/><span className="relative flex h-14 overflow-hidden rounded-lg" aria-hidden="true"><span className="w-1/2" style={{ background: p.main }}/><span className="w-1/4" style={{ background: p.accent }}/><span className="w-1/4" style={{ background: p.canvas }}/>{draft.theme === id && <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-blue text-on-brand"><SettingIcon name="check" size={15}/></span>}</span><strong className="mt-2 block text-sm break-words">{p.label}</strong><span className="mt-0.5 block text-xs leading-relaxed text-muted">{p.ja}</span></label> })}</fieldset>
            </Panel>
            <Panel index="02" title="背景デザイン" desc="カードの外側の背景を変更します。">
              <fieldset className="grid grid-cols-2 gap-2.5 sm:grid-cols-3"><legend className="sr-only">背景デザイン</legend>{entries(backgrounds).map(([id, label]) => <label key={id} className={`relative min-w-0 cursor-pointer rounded-xl border p-2 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${draft.background === id ? 'border-blue bg-ice text-blue' : 'border-line bg-white'}`}><input type="radio" className="sr-only" name="background" checked={draft.background === id} onChange={() => update('background', id)}/><span aria-hidden="true" className="relative grid h-12 place-items-center overflow-hidden rounded-lg border border-line bg-canvas text-blue" style={backgroundStyle(id, draft.image)}>{id === 'custom' && !draft.image && <SettingIcon name="image" size={19}/ >}{draft.background === id && <span className="absolute top-1 right-1 grid size-5 place-items-center rounded-full bg-blue text-on-brand"><SettingIcon name="check" size={13}/></span>}</span><strong className="mt-2 block text-sm leading-snug">{label}</strong></label>)}</fieldset>
              {draft.background === 'custom' && <div className="mt-4 rounded-xl bg-canvas p-3"><label className="grid gap-2 text-sm font-bold">背景画像を選ぶ<input className="min-h-11 w-full text-sm file:mr-2 file:h-11 file:rounded-lg file:border-0 file:bg-ice file:px-2 file:font-bold file:text-blue" type="file" accept="image/jpeg,image/png,image/webp" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; const version = ++readVersion.current; setImageError(''); setBusy(true); try { const image = await imageData(file); if (version === readVersion.current) update('image', image) } catch (error) { if (version === readVersion.current) setImageError(error instanceof Error && !error.name.includes('Encoding') ? error.message : '画像を読み込めませんでした。') } finally { if (version === readVersion.current) setBusy(false) } }}/></label><p role="status" className="mt-1 text-sm text-muted">{busy ? '画像を読み込み中…' : imageError || (draft.image ? '背景画像を選択済み' : 'JPEG・PNG・WebP / 10MB以下')}</p>{draft.image && <button className={`${button} mt-2`} onClick={() => { setDraft(prev => ({ ...prev, image: '', background: 'clean' })); readVersion.current++; setBusy(false) }}>画像を外す</button>}</div>}
            </Panel>
            <Panel index="03" title="カラーモード" desc="画面全体の明るさを選びます。"><OptionRow label="カラーモード" values={entries(modes)} value={draft.mode} change={v => update('mode', v)}/></Panel>
          </> : <>
            <Panel index="01" title="カラーモード" desc="システム設定を選ぶと端末の表示設定に連動します。"><OptionRow label="カラーモード" values={entries(modes)} value={draft.mode} change={v => update('mode', v)}/></Panel>
            <Panel index="02" title="文字サイズ" desc="本文や操作ラベルの大きさを調整します。"><OptionRow label="文字サイズ" values={entries(sizes)} value={draft.size} change={v => update('size', v)}/></Panel>
            <Panel index="03" title="表示密度" desc="フィードのカード間隔と内側の余白を調整します。"><OptionRow label="表示密度" values={entries(densities)} value={draft.density} change={v => update('density', v)}/></Panel>
          </>}
        </div>
        <Preview prefs={draft} systemDark={systemDark}/>
      </div>
    </>}
    {detail === 'account' && <>
      <section className={`${card} flex flex-wrap items-center gap-4 p-5`}><span className="grid size-14 shrink-0 place-items-center rounded-full bg-ice text-lg font-extrabold text-blue" aria-hidden="true">{user.name.slice(0,1)}</span><div className="min-w-0 flex-1"><h2 className="text-lg font-extrabold">{user.name}</h2><p className="text-sm break-all text-muted">{member.email}</p></div><button className={button} onClick={onEdit}>プロフィールを編集 <SettingIcon name="arrow" size={16}/></button></section>
      <Panel index="01" title="アカウント情報" desc="現在の利用区分と、ログインに使う情報を管理します。"><dl className="mb-4 grid gap-3 text-sm sm:grid-cols-2"><div><dt className="font-bold text-muted">利用者区分</dt><dd className="mt-1 font-extrabold">{memberLabels[member.status]}</dd></div><div><dt className="font-bold text-muted">メールアドレス</dt><dd className="mt-1 break-all font-extrabold">{member.email}</dd></div></dl><div className="flex flex-wrap gap-2"><a className={button} href="/account/password">パスワード変更</a><a className={button} href="/account/email">メールアドレス変更</a></div></Panel>
      <Panel index="02" title="内定者・社員アカウントへの切り替え" desc="新しく作り直す必要はありません。人事から届いた招待コードで、プロフィール、投稿履歴、フォロー、通知設定をそのまま引き継げます。"><a className={solid} href="/account/invite">招待コードを入力 <SettingIcon name="arrow" size={16}/></a><a className={`${button} ml-0 sm:ml-2`} href="#journey">引き継ぎの案内</a></Panel>
      <Panel index="03" title="ログアウト・退会" desc="ログイン状態や、今後の利用を管理します。"><a className={button} href="#settings/session">ログアウト・退会を開く <SettingIcon name="arrow" size={16}/></a></Panel>
    </>}
    {detail === 'notifications' && <><Panel index="01" title="アプリ内の通知" desc="オフにしても、お知らせやチャット自体は確認できます。"><div className="divide-y divide-line"><Toggle label="お知らせの未読バッジ" detail="ヘッダーのベルに未読を表示します。" value={draft.noticeBadges} update={v => update('noticeBadges', v)}/><Toggle label="メッセージの未読バッジ" detail="メインナビゲーションとチャット一覧に表示します。" value={draft.chatBadges} update={v => update('chatBadges', v)}/></div></Panel>{saveBar(() => setDraft(p => ({ ...p, noticeBadges: defaults.noticeBadges, chatBadges: defaults.chatBadges })))}</>}
    {detail === 'privacy' && <><Panel index="01" title="プロフィールと投稿" desc="投稿やプロフィールの表示を調整します。"><Toggle label="名前検索にプロフィールを表示" detail="オフにすると、このブラウザ内のユーザー検索から自分が除外されます。" value={draft.discoverable} update={v => update('discoverable', v)}/><label className="mt-3 grid max-w-sm gap-2 text-sm font-bold">新規投稿の既定の公開範囲<select className={select} value={draft.scope} onChange={e => update('scope', e.target.value as Preferences['scope'])}><option>全体公開</option><option>部署内</option><option>同期内</option></select></label><p className="mt-4 text-sm leading-6 text-muted">選考者専用コミュニティでは、他の候補者に氏名やメールアドレスを表示しません。投稿やチャットはこのブラウザ内のプレビューです。</p></Panel>{saveBar(() => setDraft(p => ({ ...p, discoverable: defaults.discoverable, scope: defaults.scope })))}</>}
    {detail === 'help' && <Panel index="01" title="よくある質問" desc="設定やデモの使い方を確認できます。"><div className="divide-y divide-line">{[['設定はどこに保存されますか？','適用した設定は、このブラウザのデモアカウントに保存されます。他の端末とは同期しません。'],['テーマを元に戻すには？','テーマ詳細の「初期設定に戻す」でプレビューを戻し、「適用する」で保存してください。'],['表示できない画像があります','カスタム背景には10MB以下のJPEG、PNG、WebPを使用してください。']].map(([q, a]) => <details key={q}><summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2 text-sm font-extrabold">{q}<SettingIcon name="help" size={16}/></summary><p className="pb-3 text-sm leading-6 text-muted">{a}</p></details>)}</div><button className={`${button} mt-4`} onClick={onContact}>人事担当者とのデモチャットを開く <SettingIcon name="arrow" size={16}/></button></Panel>}
    {detail === 'legal' && <div className="grid gap-4 md:grid-cols-2"><Panel index="01" title="利用規約" desc="会員コミュニティの利用について"><a className={button} href="/account/terms">利用規約を読む</a></Panel><Panel index="02" title="プライバシーポリシー" desc="アカウント情報の取り扱いについて"><a className={button} href="/account/privacy">プライバシーポリシーを読む</a></Panel></div>}
    {detail === 'session' && <Panel index="01" title="アカウントの管理" desc="ログアウト後も、同じアカウントでログインできます。退会を確定するとログインできなくなります。"><div className="flex flex-wrap gap-2"><button className={button} onClick={() => { setSessionError(''); setConfirmation('logout') }}>ログアウト</button><button className={`${button} text-negative`} onClick={() => { setSessionError(''); setConfirmation('leave') }}>退会</button></div></Panel>}
    <dialog ref={confirm} aria-labelledby="settings-confirm-title" onClose={() => setConfirmation('')} onCancel={event => { if (sessionBusy) event.preventDefault() }} className="fixed inset-0 m-auto w-[min(92vw,430px)] rounded-2xl border border-line bg-white p-5 text-ink shadow-xl backdrop:bg-scrim"><h2 id="settings-confirm-title" className="text-lg font-extrabold">{confirmation === 'leave' ? '本当に退会しますか？' : 'ログアウトしますか？'}</h2><p className="my-3 text-sm leading-6 text-muted">{confirmation === 'leave' ? '退会すると、アカウントを利用できなくなります。退会後のデータの取り扱いは運営者の方針に従います。' : 'ログイン画面に戻ります。適用済みの設定は保持されます。'}</p>{sessionError && <p role="alert" className="mb-3 text-sm font-bold text-negative">{sessionError}</p>}<div className="flex flex-wrap justify-end gap-2"><button autoFocus className={button} disabled={sessionBusy} onClick={() => confirm.current?.close()}>キャンセル</button><button className={confirmation === 'leave' ? `${button} bg-negative-bg text-negative` : solid} disabled={sessionBusy} onClick={async () => { setSessionBusy(true); setSessionError(''); const result = await onSessionEnd(confirmation === 'leave'); if (result) { setSessionError(result); setSessionBusy(false) } }}>{sessionBusy ? '処理中…' : confirmation === 'leave' ? '退会する' : 'ログアウトする'}</button></div></dialog>
  </div>
}
