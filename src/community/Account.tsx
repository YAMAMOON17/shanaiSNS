'use client'

import { useEffect, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { memberLabels, privacy, terms } from '@/lib/member-view'
import type { MemberStatus, MemberView } from '@/lib/member-view'
import { loadPreferences, visualStyle } from './Settings'
import type { Preferences } from './Settings'

export const accountButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-button px-4 py-2 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ice disabled:text-muted'
export const accountLink = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-2 text-sm font-bold text-blue hover:bg-nav'
const input = 'min-h-12 w-full min-w-0 rounded-xl border border-line bg-canvas px-3 py-2.5 text-ink placeholder:text-muted'
const pendingKey = 'community:pending-invitation'
const pendingCode = () => { try { return sessionStorage.getItem(pendingKey) ?? '' } catch { return '' } }
function rememberCode(code: string) { try { if (code) sessionStorage.setItem(pendingKey, code); else sessionStorage.removeItem(pendingKey) } catch {} }

export async function accountRequest(action: string, values: Record<string, unknown> = {}) {
  try {
    const response = await fetch('/account-api', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Community-Request': '1' }, body: JSON.stringify({ ...values, action }) })
    return await response.json() as { ok: boolean; error?: string; signedIn?: boolean; target?: 'OFFERED' | 'EMPLOYEE' }
  } catch { return { ok: false, error: '接続できませんでした。通信状況を確認して、もう一度お試しください。' } }
}

const titles = {
  login: ['MEMBER ACCESS', <br data-fge-id="fge-82" />, 'メールアドレスとパスワードでログインしてください。'],
  register: ['CREATE ACCOUNT', 'アカウント登録', '選考中の方は招待コードなしで登録できます。'],
  verify: ['EMAIL VERIFICATION', 'メールアドレスの認証', '受信したメールから認証を完了してください。'],
  profile: ['PROFILE SETUP', 'プロフィール設定', '自分らしいプロフィールで、コミュニティをはじめましょう。'],
  invite: ['INVITATION', '招待コードを入力', '人事から受け取ったコードを認証します。'],
  forgot: ['ACCOUNT RECOVERY', 'パスワードをお忘れですか？', '登録済みのメールアドレスに再設定リンクを送ります。'],
  reset: ['ACCOUNT RECOVERY', 'パスワードの再設定', '新しいパスワードを設定してください。'],
  password: ['ACCOUNT SECURITY', 'パスワード変更', '変更後は、新しいパスワードでログインしてください。'],
  email: ['ACCOUNT SECURITY', 'メールアドレス変更', '新しいメールアドレス宛てに確認リンクを送ります。変更を確定するまでは現在のアドレスを使えます。'],
  'email-confirm': ['ACCOUNT SECURITY', 'メールアドレス変更の確認', '確認リンクから、新しいアドレスへの変更を確定します。'],
  terms: ['TERMS', '利用規約', '会員コミュニティの利用について'],
  privacy: ['PRIVACY', 'プライバシーポリシー', 'アカウント情報の取り扱いについて'],
} as const
export type AccountStep = keyof typeof titles

function Field({ label, name, type = 'text', hint, value, maxLength, autoComplete }: { label: string; name: string; type?: string; hint?: string; value?: string; maxLength?: number; autoComplete?: string }) {
  return <label className="grid gap-1.5 text-sm font-extrabold">{label}<input className={input} name={name} type={type} required defaultValue={value} maxLength={maxLength || (type === 'email' ? 254 : 128)} autoComplete={autoComplete} minLength={name === 'confirmation' || autoComplete === 'new-password' ? 10 : undefined}/>{hint && <span className="font-normal leading-6 text-muted">{hint}</span>}</label>
}
const passwordFields = <><Field label="パスワード" name="password" type="password" autoComplete="new-password" hint="10文字以上で設定してください。"/><Field label="パスワード確認" name="confirmation" type="password" autoComplete="new-password"/></>
const link = 'inline-flex min-h-11 items-center gap-1 font-bold text-blue hover:underline'

function AccountShell({ step, user, children }: { step: AccountStep; user: MemberView | null; children: ReactNode }) {
  const [eyebrow, title, subtitle] = titles[step]
  const [appearance, setAppearance] = useState<{ preferences: Preferences; dark: boolean } | null>(null)
  useEffect(() => {
    if (!user) return
    const scheme = matchMedia('(prefers-color-scheme: dark)')
    const update = () => setAppearance({ preferences: loadPreferences(user.id), dark: scheme.matches })
    update()
    scheme.addEventListener('change', update)
    return () => scheme.removeEventListener('change', update)
  }, [user])
  return <main className="min-h-dvh bg-canvas px-4 py-5 text-ink sm:px-8 lg:py-8" style={appearance ? visualStyle(appearance.preferences, appearance.dark) : undefined}>
    <div className="mx-auto max-w-[1240px]">
      <header className="mb-5 flex items-center justify-between gap-3 lg:mb-7">
        <a href={user ? '/#home' : '/account/login'} className="flex min-h-11 items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-[14px] bg-button text-on-brand"><svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true"><rect x="3.7" y="8.2" width="13.4" height="9.1" rx="4.55" transform="rotate(-33 3.7 8.2)" stroke="currentColor" strokeWidth="1.8"/><rect x="7.5" y="15.6" width="13.4" height="9.1" rx="4.55" transform="rotate(-33 7.5 15.6)" stroke="currentColor" strokeWidth="1.8"/></svg></span><span><b className="block text-sm font-extrabold tracking-[.11em]">COMMUNITY</b><span className="text-sm text-muted">社内コミュニティ</span></span></a>
        {user && step !== 'profile' && <a href="/#settings/account" className={accountLink}>設定に戻る</a>}
      </header>
      <div className="grid overflow-hidden rounded-[25px] border border-line bg-white shadow-[0_14px_55px_#101d3610] lg:min-h-[630px] lg:grid-cols-[.91fr_1.09fr]">
        <aside className="relative isolate overflow-hidden bg-hero px-6 py-8 text-hero-text sm:px-9 lg:flex lg:flex-col lg:justify-between lg:p-12">
          <svg aria-hidden="true" className="pointer-events-none absolute right-0 bottom-0 -z-10 h-full w-full" viewBox="0 0 520 520" preserveAspectRatio="xMidYMax slice" fill="none"><defs><linearGradient id="account-wave" x1="0" y1="1" x2="1" y2="0"><stop stopColor="var(--color-sky)" stopOpacity="0"/><stop offset="1" stopColor="var(--color-sky)" stopOpacity=".8"/></linearGradient></defs>{Array.from({length: 20}, (_, i) => <path key={i} d={`M${-90+i*7} 555 C 125 ${535-i*7}, 253 ${290+i*4}, 407 ${194+i*10} S 599 ${200+i*4}, 674 ${52+i*13}`} stroke="url(#account-wave)" strokeWidth="1"/>)}<circle cx="395" cy="278" r="5" fill="var(--color-sky)"/><circle cx="446" cy="345" r="3" fill="var(--color-sky)"/><path d="M413 220v18m-9-9h18" stroke="var(--color-sky)" strokeLinecap="round"/></svg>
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-hero-text/45 px-3 py-1.5 text-xs font-extrabold tracking-[.19em]"><span className="size-2 rounded-full bg-sky"/> MEMBER PORTAL</p>
          <div className="mt-5 max-w-sm lg:my-14"><p className="text-2xl leading-[1.35] font-extrabold tracking-tight sm:text-3xl lg:text-[2.75rem]">仕事も、趣味も、日常も。<br/>人と人がつながる場所。</p><p className="mt-4 hidden text-sm leading-7 sm:block">選考のときに出会った人や会話を、<br/>入社後も、同じアカウントで。</p></div>
          <p className="hidden text-xs font-extrabold tracking-[.22em] lg:block">01 / JOIN THE COMMUNITY</p>
        </aside>
        <section className="min-w-0 px-5 py-7 sm:px-10 sm:py-10 lg:flex lg:flex-col lg:justify-center lg:px-14">
          <div className="mx-auto w-full max-w-[430px]"><p className="text-xs font-extrabold tracking-[.2em] text-blue">{eyebrow}</p><h1 className="mt-2 text-2xl leading-snug font-extrabold tracking-tight sm:text-[2rem]">{title}</h1><p className="mt-2 mb-6 text-sm leading-7 text-muted">{subtitle}</p>{children}</div>
        </section>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-2 py-4 text-sm text-muted"><span>COMMUNITY · メンバー専用</span><span className="flex gap-4"><a href="/account/terms" className={link}>利用規約</a><a href="/account/privacy" className={link}>プライバシーポリシー</a></span></footer>
    </div>
  </main>
}

export default function Account({ step, user, developmentSignup = false }: { step: AccountStep; user: MemberView | null; developmentSignup?: boolean }) {
  const [formCode, setCode] = useState('')
  const [target, setTarget] = useState<'OFFERED' | 'EMPLOYEE' | null>(null)
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    setToken(new URLSearchParams(location.hash.slice(1)).get('token') ?? '')
    if (step === 'invite') setCode(pendingCode())
    if (step === 'login') setMessage(new URLSearchParams(location.search).get('done') === 'withdraw' ? '退会が完了しました。' : new URLSearchParams(location.search).get('done') === 'password' ? 'パスワードが変更されました。' : new URLSearchParams(location.search).get('done') === 'email' ? 'メールアドレスが変更されました。' : '')
  }, [step])
  async function run(action: string, values: Record<string, unknown> = {}) {
    setBusy(true); setError(''); setMessage('')
    const result = await accountRequest(action, values)
    if (!result.ok) { setError(result.error || '操作を完了できませんでした。'); setBusy(false); return }
    switch (action) {
      case 'login': location.replace(!developmentSignup && pendingCode() ? '/account/invite' : '/#home'); return
      case 'register': if (result.signedIn) location.replace('/#home'); else location.assign('/account/verify'); return
      case 'profile': location.replace('/#home'); return
      case 'password': location.replace('/account/login?done=password'); return
      case 'emailConfirm': location.replace('/account/login?done=email'); return
      case 'checkInvite': setTarget(result.target ?? null); if (!user) rememberCode(String(values.code).trim()); break
      case 'claimInvite': rememberCode(''); location.replace(user?.onboarded || developmentSignup ? '/#home' : '/account/profile'); return
      case 'verify': case 'reset': history.replaceState(null, '', location.pathname); setToken(''); setMessage(action === 'verify' ? 'メール認証が完了しました。ログインしてください。' : 'パスワードを再設定しました。'); break
      case 'forgot': setMessage('対象のアカウントがある場合は、再設定リンクが届きます。迷惑メールフォルダもご確認ください。'); break
      case 'emailStart': setMessage('新しいメールアドレスに確認リンクを送信しました。'); break
    }
    setBusy(false)
  }
  const form = (action: string) => (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const values = Object.fromEntries(new FormData(event.currentTarget))
    if (action === 'checkInvite') { void run(action, { code: values.code }); return }
    void run(action, { ...values, ...(action !== 'register' && { token }), terms: values.terms === 'on', privacy: values.privacy === 'on' })
  }
  const submit = (label: string) => <button className={`${accountButton} w-full`} disabled={busy}>{busy ? '処理中…' : label}</button>
  const aside = (href: string, text: string) => <a href={href} className={link}>{text} <span aria-hidden="true">→</span></a>
  return <AccountShell step={step} user={user}>
    {error && <p role="alert" className="mb-4 rounded-xl bg-negative-bg p-3 text-sm leading-6 font-bold text-negative">{error}</p>}
    {message && <p role="status" className="mb-4 rounded-xl bg-positive-bg p-3 text-sm leading-6 font-bold text-positive">{message}</p>}
    {step === 'login' && <><form className="grid gap-4" onSubmit={form('login')}><Field label="メールアドレス" name="email" type="email" autoComplete="username"/><Field label="パスワード" name="password" type="password" autoComplete="current-password"/>{submit('ログイン')}</form><div className="mt-2 grid justify-items-start text-sm">{aside('/account/forgot','パスワードを忘れた場合')}{aside('/account/register','新規登録はこちら')}</div><div className="mt-3 border-t border-line pt-3"><a className={`${accountLink} w-full`} href="/account/invite">招待コードをお持ちの方はこちら</a></div></>}
    {step === 'register' && <><form className="grid gap-4" onSubmit={form('register')}>{developmentSignup ? <p className="text-sm leading-6 text-muted">開発環境では確認メールを送信せず、登録後すぐにHOMEへ進みます。</p> : <Field label="氏名" name="name" autoComplete="name" maxLength={80}/>}<Field label="メールアドレス" name="email" type="email" autoComplete="email"/>{developmentSignup ? <Field label="パスワード" name="password" type="password" autoComplete="new-password" hint="10文字以上で設定してください。"/> : passwordFields}<div className="grid rounded-xl border border-line p-3 text-sm">{([['terms', '利用規約'], ['privacy', 'プライバシーポリシー']] as const).map(([id,label]) => <div key={id} className="flex flex-wrap items-center justify-between gap-x-3"><label className="flex min-h-11 items-center gap-2 font-bold"><input type="checkbox" name={id} required className="size-5 accent-blue"/>{label}に同意する</label><a href={`/account/${id}`} target="_blank" rel="noreferrer" className={link} aria-label={`${label}を別タブで読む`}>読む ↗</a></div>)}</div>{submit('アカウントを作成する')}</form><div className="mt-3 text-sm">{aside('/account/login','すでにアカウントをお持ちの方はこちら')}{aside('/account/invite','招待コードを利用する')}</div></>}
    {step === 'verify' && <div className="grid gap-3">{token ? <button className={accountButton} disabled={busy} onClick={() => void run('verify',{ token })}>メールアドレスを認証する</button> : !message && <p className="rounded-xl border border-line bg-canvas p-4 text-sm leading-7 text-muted">登録したアドレスに届いたメールを開き、認証リンクを押してください。メールが見当たらない場合は迷惑メールフォルダもご確認ください。</p>}<a href="/account/login" className={accountLink}>ログイン画面へ</a></div>}
    {step === 'profile' && <form className="grid gap-4" onSubmit={form('profile')}><Field label="表示名" name="name" value={user?.name} maxLength={80} autoComplete="nickname"/><label className="grid gap-1.5 text-sm font-extrabold">自己紹介（任意）<textarea className={`${input} min-h-28`} name="bio" defaultValue={user?.bio} maxLength={600} placeholder="好きなことなど、ひとことから。"/></label>{user?.status === 'CANDIDATE' && <p className="text-sm leading-6 text-muted">選考者専用コミュニティでは、他の選考者に氏名やメールアドレスは公開されません。</p>}{submit('設定を保存してHOMEへ')}</form>}
    {step === 'invite' && (!target ? <form className="grid gap-4" onSubmit={form('checkInvite')}><label className="grid gap-1.5 text-sm font-extrabold">招待コード<input className={`${input} font-mono`} name="code" value={formCode} onChange={e => setCode(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={96} required/></label>{submit('招待コードを認証する')}<p className="text-sm leading-6 text-muted">すでにアカウントをお持ちの場合は、新規登録せずに引き継げます。</p></form> : <div className="grid gap-4"><div className="rounded-2xl border border-line bg-nav p-4"><span className="text-xs font-extrabold tracking-[.14em] text-blue">INVITATION VERIFIED</span><p className="mt-1 text-lg font-extrabold">招待先：{memberLabels[target]}</p>{user && <p className="mt-2 text-sm leading-6 text-muted">{memberLabels[user.status]}から{memberLabels[target]}に切り替えます。プロフィールやこれまでの利用履歴、個人設定は引き継がれます。</p>}</div>{user ? <button className={accountButton} disabled={busy} onClick={() => void run('claimInvite', { code: formCode })}>アカウントを引き継ぐ</button> : <><a href="/account/register" className={accountButton}>アカウントを作成する</a><a href="/account/login" className={accountLink}>既存アカウントでログインして連携</a></>}<button className={accountLink} disabled={busy} onClick={() => { setTarget(null); rememberCode('') }}>コードの入力に戻る</button></div>)}
    {step === 'forgot' && <form className="grid gap-4" onSubmit={form('forgot')}><Field label="メールアドレス" name="email" type="email" autoComplete="email"/>{submit('再設定リンクを送る')}{aside('/account/login','ログインに戻る')}</form>}
    {step === 'reset' && (token ? <form className="grid gap-4" onSubmit={form('reset')}>{passwordFields}{submit('パスワードを再設定する')}</form> : aside(message ? '/account/login' : '/account/forgot', message ? 'ログインに戻る' : '再設定リンクをリクエストする'))}
    {step === 'password' && <form className="grid gap-4" onSubmit={form('password')}><Field label="現在のパスワード" name="current" type="password" autoComplete="current-password"/>{passwordFields}{submit('パスワードを変更する')}</form>}
    {step === 'email' && <form className="grid gap-4" onSubmit={form('emailStart')}><Field label="現在のパスワード" name="current" type="password" autoComplete="current-password"/><Field label="新しいメールアドレス" name="email" type="email" autoComplete="email"/>{submit('確認リンクを送る')}</form>}
    {step === 'email-confirm' && (user && token ? <button className={accountButton} disabled={busy} onClick={() => void run('emailConfirm', { token })}>変更を確定する</button> : <><p className="text-sm leading-7 text-muted">変更を依頼したアカウントでログインし、確認メールのリンクをもう一度開いてください。</p>{aside('/account/login','ログイン画面へ')}</>)}
    {(step === 'terms' || step === 'privacy') && <p className="rounded-xl border border-line bg-canvas p-4 text-sm leading-7 text-muted">{step === 'terms' ? terms : privacy}</p>}
  </AccountShell>
}
