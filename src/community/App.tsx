import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import Image from 'next/image'
import Settings, { imageData, SettingIcon } from './Settings'
import type { Preferences } from './Settings'
import { ThemeProvider, useTheme } from './Theme'
import { ActivityAccount, candidateGroups, cohortYear, FavoriteButton, isCandidateGroup, isCohortGroup, isEmployee, JourneyAdmin, JourneyLinks, QuestionBox, statuses, StoryView, useAccountState, useQuestions } from './Journey'
import type { Employee } from './Journey'
import type { MemberView } from '@/lib/member-view'
import { accountRequest } from './Account'
import type { CommunityView } from '@/lib/community-view'
import { updateMembership, useCommunityDirectory, useCommunityRoster } from './use-community-directory'

const brand = { name: 'COMMUNITY', caption: '社内コミュニティ' }
const paths = {
  home: 'M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M16 4a4 4 0 0 1 0 8m6 9v-2a4 4 0 0 0-3-3.9 M13 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  spark: 'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6L12 2ZM19 2v4m-2-2h4', chat: 'M21 11.5a8.4 8.4 0 0 1-9 8.5 10 10 0 0 1-3.6-.7L3 21l1.8-4.6A8.5 8.5 0 0 1 3 11.5 8.7 8.7 0 0 1 12 3a8.7 8.7 0 0 1 9 8.5Z',
  person: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', search: 'm21 21-4.5-4.5 M19 11a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z', bell: 'M18 8a6 6 0 0 0-12 0c0 8-3 8-3 10h18c0-2-3-2-3-10m-8 13a2 2 0 0 0 4 0', plus: 'M12 5v14M5 12h14', arrow: 'M4 12h15m-6-6 6 6-6 6', chevron: 'm9 18 6-6-6-6', down: 'm6 9 6 6 6-6',
  image: 'M3 5h18v14H3z M7 10h.01M3 17l5-5 4 4 4-5 5 5', heart: 'M20.8 4.6a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z', more: 'M5 12h.01M12 12h.01M19 12h.01', poll: 'M4 20h16M7 16v-5m5 5V4m5 12V8', help: 'M9 9a3 3 0 1 1 4 2.8c-1 .4-1 1.2-1 2.2m0 3h.01 M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z', calendar: 'M3 6h18v15H3z M7 3v6m10-6v6M3 11h18',
  globe: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM2 12h20m-10-10c5 5 5 15 0 20-5-5-5-15 0-20Z', check: 'm5 12 4 4L19 6', close: 'm6 6 12 12M18 6 6 18', send: 'M22 2 9 15m13-13-7 20-6-7-7-6 20-7Z', back: 'M20 12H5m6-6-6 6 6 6', pin: 'M12 22s7-5 7-12a7 7 0 1 0-14 0c0 7 7 12 7 12Zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', announce: 'M3 10v5h5l10 4V6L8 10H3Zm4 5 2 5h3l-2-4m11-5v3', bookmark: 'M6 3h12v18l-6-4-6 4z', lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3',
}
type IconName = keyof typeof paths
function Icon({ name, size = 20, fill = false }: { name: IconName; size?: number; fill?: boolean }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={name === 'more' ? 3 : 1.7} strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d={paths[name]} /></svg>
}

const people = {
  me: { name: '佐藤 美咲', role: 'プロダクト企画部', image: 44, intro: '日々のちょっとした発見を大切に。コーヒーと散歩が好きです。', work: 'プロダクトの企画と、ユーザーインタビューを担当しています。', interests: 'カフェ、散歩、読書' },
  aoi: { name: '田中 葵', role: 'デザイン部', image: 47, intro: '心地よいデザインと、静かな喫茶店が好きです。', work: 'プロダクトのUIデザインを担当しています。', interests: 'カフェ、写真、映画' },
  ren: { name: '鈴木 蓮', role: 'エンジニアリング部', image: 12, intro: '週末は山へ。知らない道を歩くのが好きです。', work: 'Webアプリケーションの開発をしています。', interests: 'アウトドア、ゲーム' },
  yui: { name: '高橋 結衣', role: '人事部', image: 25, intro: '新しい仲間とお話しできるのを楽しみにしています。', work: '採用とオンボーディングを担当しています。', interests: '映画、旅行' },
  haru: { name: '伊藤 悠真', role: '2027年入社予定', image: 60, intro: '最近自炊を始めました。おすすめのレシピを教えてください。', work: '入社に向けて勉強中です。', interests: '料理、スポーツ' },
  nickname: { name: 'そら', role: 'コミュニティ内のニックネーム', image: 0, intro: '', work: '', interests: '' },
}
type PersonId = keyof typeof people
const suggested: PersonId[] = ['ren', 'yui', 'aoi']
const media = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1000&q=80`
const cafe = '/media/cafe.jpg'
const mountain = media('photo-1472396961693-142e6e269027')
const team = media('photo-1522071820081-009f0129c71c')
const kindLabels = { candidate: '選考者専用', offered: '内定者向け', cohort: '同期', department: '部署', hobby: '趣味' }
type Group = CommunityView & { type: string; desc: string; image: string; icon: string }
type Scope = '全体公開' | '部署内' | '同期内' | '参加コミュニティ内' | '自分のみ'
type Post = { id: string; person: PersonId; text: string; image?: string; alt?: string; group?: string; topic?: boolean; scope: Scope; date: number; likes: number; anonymous?: boolean; department?: string; year?: string; comments: { person: PersonId; text: string; anonymous?: boolean }[] }
const now = Date.now()
const samplePosts: Post[] = [
  { id: 'p1', person: 'aoi', text: '週末は、気になっていた路地裏のカフェへ。\n窓際の席でコーヒーを飲みながら本を読む時間が、最近の小さな楽しみです。', image: cafe, alt: '木のテーブルに置かれたカフェラテと開いた本', group: 'cafe', topic: true, scope: '全体公開', date: now - 2 * 3600000, likes: 24, comments: [{ person: 'yui', text: '窓際で読書、いいですね。どのあたりのお店ですか？' }, { person: 'ren', text: 'ラテがおいしそう！' }, { person: 'haru', text: '週末に行ってみたいです。' }] },
  { id: 'p2', person: 'ren', text: '少し早起きして、久しぶりに山へ。道中で鹿に出会いました。次はどの山に行こうかな。', image: mountain, alt: '森と山の景色', group: 'outdoor', scope: '全体公開', date: now - 5 * 3600000, likes: 18, comments: [] },
  { id: 'p3', person: 'yui', text: '来週の交流ランチ、途中参加も歓迎です。普段なかなか話せない方とお会いできるのを楽しみにしています！', scope: '全体公開', date: now - 25 * 3600000, likes: 11, comments: [] },
  { id: 'p4', person: 'me', text: 'チームのおすすめ本を聞いて、読みたい本が増えました。まずは一冊、帰り道のおともに。', scope: '全体公開', date: now - 49 * 3600000, likes: 7, comments: [] },
  { id: 'p5', person: 'haru', text: 'はじめまして。入社までに、みなさんと少しずつお話しできたらうれしいです！', group: '2027', scope: '参加コミュニティ内', date: now - 52 * 3600000, likes: 8, comments: [] },
  { id: 'cohort-2', person: 'haru', text: '休日に同期のみんなのおすすめを参考に、本屋さんへ。今度のオンライン交流会も楽しみです。', group: '2027', scope: '同期内', year: '2027', date: now - 9 * 3600000, likes: 5, comments: [] },
  ...candidateGroups.map((g, i): Post => ({ id: `sample-${g.id}`, person: i === 3 ? 'yui' : 'nickname', text: g.latest, group: g.id, scope: '参加コミュニティ内', date: now - (i + 1) * 3600000, likes: 4 + i, comments: [] })),
]
const menus = [
  { id: 'home', label: 'HOME', ja: 'みんなの日常', icon: 'home' },
  { id: 'community', label: 'COMMUNITY', ja: 'コミュニティ', icon: 'users' },
  { id: 'ai', label: 'AI', ja: 'AI先輩相談室', icon: 'spark' },
  { id: 'chat', label: 'CHAT', ja: 'メッセージ', icon: 'chat' },
  { id: 'me', label: 'MY PAGE', ja: 'プロフィール', icon: 'person' },
] as const
type Page = typeof menus[number]['id'] | 'settings' | 'stories' | 'questions' | 'journey'
type Message = { text: string; mine: boolean; date: number }
const chatSeed: Partial<Record<PersonId, Message[]>> = {
  aoi: [{ text: '美咲さん、お疲れさまです！先週おすすめしてくれた本、さっそく読み始めました。', mine: false, date: now - 86400000 }, { text: 'うれしいです！読み終わったら感想聞かせてください。', mine: true, date: now - 3600000 }, { text: '今度、コーヒーでも飲みながらお話ししましょう！', mine: false, date: now - 1800000 }],
  ren: [{ text: '週末のハイキング、写真をアウトドア部に載せました！', mine: false, date: now - 7200000 }],
  yui: [{ text: '交流ランチの詳細を共有しました。よかったらご参加ください。', mine: false, date: now - 86400000 }],
}
const questions = [
  { category: '会社の雰囲気', q: '会社の雰囲気は？', a: 'このデモの職場では、部署を越えて小さな相談をしやすい雰囲気を想定しています。HOMEで社員の日常をのぞいたり、趣味のコミュニティの投稿を眺めたりすると、会話のきっかけが見つかりますよ。' },
  { category: '仕事', q: 'どんな仕事をしている人がいる？', a: 'たとえば、ユーザーの声を聞く企画担当や、使いやすさを考えるデザイナー、機能を形にするエンジニアがいます。HOMEから社員のプロフィールを開くと、具体的な仕事内容が見られます。' },
  { category: '入社準備', q: '入社前に準備しておくことは？', a: '特別な準備より、気になっていることをメモしておくのがおすすめです。同期の自己紹介を読んでみるだけでも、初日の会話のきっかけになります。正式な持ち物や手続きは人事の案内を確認してくださいね。' },
  { category: '仕事', q: '仕事で大切にしていることは？', a: '一人で抱え込まず、迷ったら早めに相談すること。相手に伝えるときは、背景と「何を一緒に考えてほしいか」を添えると会話が進みやすいですよ。' },
  { category: '社内制度', q: '社内制度について教えて！', a: '制度の正式な内容は会社によって異なるため、このデモでは断定できません。勤務や休暇など知りたい項目をまとめ、人事からの案内で確認してみてください。' },
]
const topics = ['最近の、小さな楽しみは？', '休日は何をしている？', '最近うれしかったことは？', '最近食べたおいしいものは？']
const dateKey = new Date().toLocaleDateString('sv-SE')
const todayTopic = topics[Number(dateKey.replaceAll('-', '')) % topics.length]
const topicQuestion = (group?: Group) => group ? `${group.name}で、最近のおすすめは？` : todayTopic
const panel = 'rounded-2xl border border-line bg-white shadow-[0_2px_5px_#142e5705]'
const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-button px-4 text-sm font-bold text-on-brand hover:bg-brand-hover disabled:cursor-not-allowed disabled:bg-ice disabled:text-muted'
const outline = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-bold text-blue hover:border-blue/40 hover:bg-canvas'
const field = 'min-h-11 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted'
const iconButton = 'inline-flex size-11 shrink-0 items-center justify-center rounded-xl text-muted hover:bg-ice hover:text-blue'
const dateText = (value: number) => {
  const hours = Math.floor((Date.now() - value) / 3600000)
  return hours === 0 ? 'たった今' : hours < 24 ? `${hours}時間前` : new Intl.DateTimeFormat('ja-JP', { month: 'short', day: 'numeric' }).format(value)
}
function Photo({ src, alt, className = '' }: { src: string; alt: string; className?: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? <div role="img" aria-label={alt} className={`grid place-items-center bg-ice text-blue ${className}`}><Icon name="image" size={27} /></div> : <Image src={src} width={1000} height={500} sizes="(max-width: 768px) 100vw, 700px" alt={alt} onError={() => setFailed(true)} className={`object-cover ${className}`} />
}
function Avatar({ person, size = 40, name }: { person: PersonId; size?: number; name?: string }) {
  const [failed, setFailed] = useState(false)
  return <span aria-hidden="true" style={{ width: size, height: size }} className="inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-ice font-extrabold text-blue">{person === 'nickname' ? <Icon name="person" size={Math.round(size / 2)}/> : person === 'me' || failed ? (name || people[person].name)[0] : <Image width={size} height={size} src={`/media/avatar-${people[person].image}.jpg`} alt="" onError={() => setFailed(true)} className="h-full w-full object-cover" />}</span>
}
function Mark() {
  return <span className="grid size-10 shrink-0 place-items-center rounded-[13px] bg-blue text-on-brand shadow-[0_4px_10px_#245bce35]"><svg aria-hidden="true" width="26" height="26" viewBox="0 0 26 26" fill="none"><rect x="3.7" y="8.2" width="13.4" height="9.1" rx="4.55" transform="rotate(-33 3.7 8.2)" stroke="currentColor" strokeWidth="1.8"/><rect x="7.5" y="15.6" width="13.4" height="9.1" rx="4.55" transform="rotate(-33 7.5 15.6)" stroke="currentColor" strokeWidth="1.8"/></svg></span>
}
function Heading({ eyebrow, title, desc, action }: { eyebrow: string; title: string; desc?: string; action?: ReactNode }) {
  return <header className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-[12px] font-extrabold tracking-[.19em] text-blue">{eyebrow}</p><h1 className="mt-1.5 text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">{title}</h1>{desc && <p className="mt-2 text-sm leading-relaxed text-muted">{desc}</p>}</div>{action}</header>
}
function SectionLabel({ title, icon, tone = 'bg-ice text-blue' }: { title: string; icon: IconName; tone?: string }) {
  return <div className="flex items-center gap-2.5"><span className={`grid size-9 shrink-0 place-items-center rounded-[10px] ${tone}`}><Icon name={icon} size={19} /></span><h2 className="text-[13px] font-extrabold tracking-[.13em]">{title}</h2></div>
}
function Empty({ children }: { children: ReactNode }) {
  return <p className={`${panel} px-5 py-9 text-center text-sm leading-7 text-muted`}>{children}</p>
}
function Dialog({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const dialog = ref.current; dialog?.showModal(); return () => dialog?.close() }, [])
  return <dialog ref={ref} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); close() }} onClick={e => { if (e.target === e.currentTarget) close() }} className="fixed inset-0 m-auto max-h-[85dvh] w-[min(92vw,540px)] overflow-y-auto rounded-2xl border border-line bg-white p-0 text-ink shadow-2xl backdrop:bg-scrim"><div className="p-5 sm:p-6"><header className="mb-4 flex items-center justify-between gap-2"><h2 id="modal-title" className="text-xl font-extrabold">{title}</h2><button type="button" className={iconButton} aria-label="閉じる" onClick={close}><Icon name="close" /></button></header>{children}</div></dialog>
}
function Topic({ group, respond, view }: { group?: Group; respond: () => void; view: () => void }) {
  return <section className="relative isolate overflow-hidden rounded-[19px] bg-hero px-5 py-5 text-hero-text sm:px-6">
    <svg aria-hidden="true" viewBox="0 0 620 195" preserveAspectRatio="xMaxYMid slice" className="pointer-events-none absolute inset-0 -z-10 h-full w-full"><defs><linearGradient id="wave" x1="0%" y1="90%" x2="90%" y2="5%"><stop stopColor="var(--color-sky)" stopOpacity="0"/><stop offset=".67" stopColor="var(--color-sky)" stopOpacity=".8"/><stop offset="1" stopColor="var(--color-sky)" stopOpacity=".25"/></linearGradient><radialGradient id="halo"><stop stopColor="var(--color-sky)" stopOpacity=".25"/><stop offset="1" stopColor="var(--color-sky)" stopOpacity="0"/></radialGradient></defs><ellipse cx="535" cy="92" rx="240" ry="160" fill="url(#halo)"/>{Array.from({ length: 19 }, (_, i) => <path key={i} d={`M ${238 + i * 3} ${211 + i * 3} C 393 ${184 - i * 7}, 411 ${-31 + i * 10}, 504 ${32 + i * 3} S 590 ${132 - i * 7}, 652 ${29 + i * 5}`} fill="none" stroke="url(#wave)" strokeWidth=".8"/>)}<path d="M539 28v16m-8-8h16m33 90v12m-6-6h12m-159 6v9m-4.5-4.5h9" stroke="var(--color-sky)" strokeLinecap="round"/><circle cx="568" cy="53" r="2" fill="var(--color-sky)"/><circle cx="482" cy="114" r="2" fill="var(--color-sky)"/></svg>
    <div className="flex items-center gap-2 text-xs font-extrabold tracking-[.14em]"><Icon name="spark" size={17} /> TODAY’S TOPIC <span>/ 今日のお題</span></div>
    <h2 className="mt-2.5 text-[22px] font-extrabold tracking-tight sm:text-[25px]">{topicQuestion(group)}</h2><p className="mt-1.5 text-sm leading-relaxed">ひとことでも、写真1枚でも。気軽にシェアしてみませんか？</p>
    <div className="mt-3.5 flex flex-wrap items-center gap-2 sm:gap-4"><button onClick={respond} className="flex min-h-11 items-center gap-2 rounded-lg bg-hero-text px-3.5 text-sm font-extrabold text-hero hover:bg-hero-text/90">お題に答える <Icon name="arrow" size={16}/></button><button onClick={view} className="flex min-h-11 items-center gap-1 text-sm font-bold hover:underline">みんなの回答 <Icon name="chevron" size={16}/></button></div>
  </section>
}

export default function App({ member }: { member: MemberView }) {
  return <ActivityAccount.Provider value={member.id}><ThemeProvider account={member.id}><CommunityApp member={member}/></ThemeProvider></ActivityAccount.Provider>
}

function CommunityApp({ member }: { member: MemberView }) {
  const [route, setRoute] = useState(() => location.hash.slice(1) || 'home')
  const [pageRaw, detail] = route.split('/')
  const page: Page = ['settings', 'stories', 'questions', 'journey'].includes(pageRaw) || menus.some(item => item.id === pageRaw) ? pageRaw as Page : 'home'
  const communityData = useCommunityDirectory(route)
  const [working, setWorking] = useState('')
  const communities: Group[] = communityData.view.groups.map(g => ({ ...g, id: `live-${g.id}`, type: kindLabels[g.kind], desc: g.description, image: g.cover, icon: Array.from(g.name)[0] ?? '交' }))
  const group = page === 'community' ? communities.find(g => g.id === detail) : undefined
  const { roster, page: rosterPage, setPage: setRosterPage } = useCommunityRoster(group?.membership === 'active' ? group.slug : undefined, communityData.view)
  const status = member.status
  const candidate = status === 'CANDIDATE'
  const employee = status === 'EMPLOYEE'
  const [favorites, setFavorites] = useAccountState<Employee[]>('favorites', [])
  const [questionList, setQuestions] = useQuestions()
  const canAccess = (g: Group) => communities.some(item => item.id === g.id)
  const canProfile = (id: PersonId) => id !== 'nickname' && (id !== 'haru' || !candidate)
  const profile: PersonId = page === 'me' && detail && Object.hasOwn(people, detail) ? detail as PersonId : 'me'
  useEffect(() => {
    const change = () => { setRoute(location.hash.slice(1) || 'home'); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', change)
    return () => window.removeEventListener('hashchange', change)
  }, [])
  const go = (dest: string) => { if (route !== dest) location.hash = dest; else window.scrollTo(0, 0) }
  const { preferences, systemDark, apply } = useTheme()
  const [draft, setDraft] = useState(preferences)
  useEffect(() => { setDraft(preferences) }, [page, detail, preferences])
  const [myProfile, setMyProfile] = useAccountState('profile', { ...people.me, name: member.name, intro: member.bio, role: '社員', work: '', interests: '' })
  const [posts, setPosts] = useAccountState('posts', samplePosts)
  const [liked, setLiked] = useAccountState<string[]>('liked', [])
  const [saved, setSaved] = useAccountState<string[]>('saved', [])
  const [follow, setFollow] = useAccountState<PersonId[]>('following', ['aoi'])
  const joined = communities.filter(g => g.membership === 'active').map(g => g.id)
  const [tab, setTab] = useState('すべて')
  const [category, setCategory] = useState('すべて')
  const [groupTab, setGroupTab] = useState('投稿')
  const [profileTab, setProfileTab] = useState('投稿')
  const [modal, setModal] = useState<'compose' | 'search' | 'notice' | 'edit' | 'people' | 'saved' | 'post' | null>(null)
  const [selectedPost, setSelectedPost] = useState('')
  const [hasUnseen, setUnseen] = useState(true)
  const unseen = hasUnseen && preferences.noticeBadges
  const [query, setQuery] = useState('')
  const [composer, setComposer] = useState({ text: '', image: '', group: '', scope: '全体公開' as Scope, topic: false })
  const [readingImage, setReadingImage] = useState(false)
  const [votes, setVotes] = useAccountState<Record<string, number>>('votes', {})
  const [answers, setAnswers] = useAccountState<Record<string, number>>('quizzes', {})
  const [chats, setChats] = useState(chatSeed)
  const [unreadMessages, setUnread] = useState<PersonId[]>(['aoi', 'ren'])
  const unread = preferences.chatBadges && employee ? unreadMessages : []
  const [chatPerson, setChatPerson] = useState<PersonId>('aoi')
  const [chatOpen, setChatOpen] = useState(false)
  const [aiMessages, setAiMessages] = useState<Message[]>([])
  const [aiCategory, setAiCategory] = useState('すべて')
  const [flash, setFlash] = useState('')
  const flashTimer = useRef<number>(undefined)
  const peopleInfo = (id: PersonId) => id === 'me' ? { ...myProfile, role: employee ? myProfile.role : statuses[status] } : !canProfile(id) && id !== 'nickname' ? { ...people.nickname, name: 'コミュニティメンバー' } : people[id]
  const toggle = <T,>(list: T[], item: T) => list.includes(item) ? list.filter(x => x !== item) : [...list, item]
  function toast(message: string) { setFlash(message); window.clearTimeout(flashTimer.current); flashTimer.current = window.setTimeout(() => setFlash(''), 3000) }
  useEffect(() => {
    const error = () => setFlash('このブラウザに変更を保存できませんでした。保存設定や空き容量をご確認ください。')
    window.addEventListener('community-storage-error', error)
    return () => window.removeEventListener('community-storage-error', error)
  }, [])
  function applyPreferences(value: Preferences) {
    if (!apply(value)) { toast('保存できませんでした。ブラウザの保存設定や空き容量をご確認ください。'); return }
    toast('このブラウザに設定を保存しました')
  }
  async function endSession(withdraw: boolean) {
    const result = await accountRequest(withdraw ? 'withdraw' : 'logout')
    if (!result.ok) return result.error || '操作を完了できませんでした。'
    try { localStorage.setItem('community:session-ended', `${member.id}:${Date.now()}`) } catch {}
    location.replace(`/account/login${withdraw ? '?done=withdraw' : ''}`)
    return undefined
  }
  function groupGo(id: string) { setGroupTab('投稿'); go(`community/${id}`) }
  function personGo(id: PersonId) { if (!canProfile(id)) return; setProfileTab('投稿'); go(id === 'me' ? 'me' : `me/${id}`) }
  async function changeJoin(g?: Group, invitation?: string) {
    if ((!g && !invitation) || working) return
    setWorking(g?.id ?? invitation!)
    try {
      const result = await updateMembership(g ? { slug: g.slug, action: g.membership === 'active' || g.membership === 'pending' ? 'leave' : 'join' } : { action: 'join', invitation })
      await communityData.refresh()
      toast(result.membership === 'pending' ? '参加を申請しました' : result.membership === 'left' ? '参加状態を取り消しました' : 'コミュニティに参加しました')
    } catch (error) { toast(error instanceof Error ? error.message : '参加状態を変更できませんでした。') }
    finally { setWorking('') }
  }
  function groupAction(g: Group) {
    const active = g.membership === 'active', pending = g.membership === 'pending'
    const inviteOnly = g.joinMode === 'invite' && g.membership !== 'invited'
    return <button className={active || pending || inviteOnly ? outline : primary} disabled={!!working || (!active && !pending && inviteOnly)} onClick={() => void changeJoin(g)}>
      {working === g.id ? '処理中…' : active ? '参加中 · 退出' : pending ? '承認待ち · 申請取消' : g.membership === 'invited' ? '招待を承諾' : inviteOnly ? '招待制' : g.joinMode === 'approval' ? g.membership === 'rejected' ? '不承認 · 再申請' : '参加を申請' : '参加する'}
    </button>
  }
  function favorite(id: Employee) { setFavorites(old => toggle(old, id)); toast(favorites.includes(id) ? 'お気に入りから外しました' : '自分だけのお気に入りに保存しました') }
  function openChat(id: PersonId) { if (!employee) return; setChatPerson(id); setUnread(old => old.filter(p => p !== id)); setChatOpen(true); go('chat') }
  function compose(topic = false, g?: Group) {
    if (g && (!canAccess(g) || !joined.includes(g.id))) return
    if (!employee && !g) { go(candidate ? 'community/candidates' : 'community/cohorts'); return }
    setComposer({ text: '', image: '', group: g?.id || '', scope: g ? '参加コミュニティ内' : topic ? '全体公開' : preferences.scope, topic })
    setModal('compose')
  }
  function postScopes(groupId: string): Scope[] {
    if (groupId) return communities.some(g => g.id === groupId) ? ['参加コミュニティ内', '自分のみ'] : []
    if (!employee) return []
    return groupId ? ['参加コミュニティ内', '全体公開', '部署内', '同期内', '自分のみ'] : ['全体公開', '部署内', '同期内', '自分のみ']
  }
  function addPost(e: FormEvent) {
    e.preventDefault()
    if ((!composer.text.trim() && !composer.image) || !postScopes(composer.group).includes(composer.scope) || (composer.group && !joined.includes(composer.group))) return
    setPosts(old => [{ ...composer, id: crypto.randomUUID(), text: composer.text.trim(), person: 'me', anonymous: communities.find(g => g.id === composer.group)?.kind === 'candidate', department: composer.scope === '部署内' ? myProfile.role : undefined, year: composer.scope === '同期内' ? cohortYear : undefined, date: Date.now(), likes: 0, comments: [] }, ...old])
    setModal(null)
    if (composer.group) { setGroupTab(composer.topic ? 'お題の回答' : '投稿'); go(`community/${composer.group}`) } else if (composer.scope === '全体公開') { setTab(composer.topic ? 'お題の回答' : 'すべて'); go('home') } else { personGo('me') }
    toast(composer.scope === '自分のみ' ? '自分だけに見える投稿を保存しました' : composer.topic ? 'お題への回答をシェアしました' : '投稿しました')
  }
  const canSee = (p: Post) => {
    if (p.group?.startsWith('live-')) return joined.includes(p.group) && (p.scope !== '自分のみ' || p.person === 'me')
    if (p.scope === '自分のみ') return p.person === 'me'
    if (p.scope === '全体公開' && !(p.group && (isCandidateGroup(p.group) || isCohortGroup(p.group)))) return true
    if (p.group) return false
    if (p.scope === '参加コミュニティ内') return !!p.group && joined.includes(p.group)
    if (p.scope === '部署内') return employee && (p.department ?? peopleInfo(p.person).role) === myProfile.role
    return p.scope === '同期内' && !candidate && p.year === cohortYear && (!p.group || joined.includes(p.group))
  }
  const visiblePosts = posts.filter(canSee)
  const homePosts = visiblePosts.filter(p => (p.scope === '全体公開' || (tab === 'コミュニティ' && p.scope === '参加コミュニティ内' && p.group && joined.includes(p.group))) && (tab === 'すべて' || (tab === 'フォロー中' && follow.includes(p.person)) || (tab === 'コミュニティ' && p.group) || (tab === 'お題の回答' && p.topic && p.scope === '全体公開')))
  const notices = [candidate ? 'オンライン座談会のお知らせ' : employee ? '今月の交流ランチのお知らせ' : '内定者向け：入社前交流会のお知らせ', 'はじめての方へ：コミュニティの使い方']
  const [noticeIndex, setNoticeIndex] = useState(0)
  const cardList = (items: Post[], inDetail = false) => items.length ? <div className="grid gap-[var(--feed-gap)]">{items.map(p => <PostCard key={p.id} post={p} group={communities.find(g => g.id === p.group)} info={peopleInfo} canProfile={canProfile} detail={inDetail} liked={liked.includes(p.id)} saved={saved.includes(p.id)} onLike={() => setLiked(old => toggle(old, p.id))} onSave={() => setSaved(old => toggle(old, p.id))} onPerson={id => { setModal(null); personGo(id) }} onGroup={id => { setModal(null); groupGo(id) }} onOpen={() => { setSelectedPost(p.id); setModal('post') }} onCommentPermitted={p.scope !== '自分のみ' && (employee || !!(p.group && joined.includes(p.group)))} onComment={text => setPosts(old => old.map(item => item.id === p.id ? { ...item, comments: [...item.comments, { person: 'me', text, anonymous: !!p.anonymous }] } : item))} />)}</div> : <Empty>表示できる投稿はまだありません。参加状況や公開範囲をご確認ください。</Empty>
  function tabs(items: string[], active: string, select: (value: string) => void) {
    return <div className="flex flex-wrap gap-x-3 border-b border-line sm:gap-x-6" aria-label="表示の切り替え">{items.map(item => <button key={item} aria-pressed={active === item} onClick={() => select(item)} className={`min-h-11 border-b-2 px-1 text-sm font-bold ${active === item ? 'border-blue text-blue' : 'border-transparent text-muted hover:text-blue'}`}>{item}</button>)}</div>
  }
  const followButton = (id: PersonId, tiny = false) => <button aria-label={`${peopleInfo(id).name}を${follow.includes(id) ? 'フォロー解除' : 'フォロー'}`} aria-pressed={follow.includes(id)} onClick={() => setFollow(old => toggle(old, id))} className={tiny ? `grid size-11 shrink-0 place-items-center rounded-xl ${follow.includes(id) ? 'bg-ice text-blue' : 'border border-line text-blue hover:bg-ice'}` : follow.includes(id) ? outline : primary}><Icon name={follow.includes(id) ? 'check' : 'plus'} size={17}/>{!tiny && (follow.includes(id) ? 'フォロー中' : 'フォローする')}</button>
  const groupCover = (g: Group, height: string) => g.image ? <Photo key={g.image} src={g.image} alt={g.name} className={`${height} w-full`}/> : <div className={`${height} grid place-items-center bg-ice text-blue`} aria-hidden="true"><Icon name="users" size={36}/></div>
  const groupCard = (g: Group) => <article key={g.id} className={`${panel} overflow-hidden`}><button onClick={() => groupGo(g.id)} className="block w-full text-left">{groupCover(g, 'h-36')}<div className="px-4 pt-4"><span className="rounded-full bg-ice px-2.5 py-1 text-xs font-bold text-blue">{g.type}</span><h2 className="mt-2 text-lg font-extrabold">{g.name}</h2></div></button><div className="px-4 pb-4"><p className="mt-1 text-sm leading-6 text-muted">{g.desc}</p><div className="mt-3 flex flex-wrap items-center justify-end gap-2">{groupAction(g)}</div></div></article>
  function activities(g?: Group) {
    const key = g?.id || 'home', voted = votes[key], answered = answers[key]
    const choices = g ? ['読む・見るだけ', '話題にひとこと', '写真をシェア'] : ['外に出かけたい', '家でのんびり']
    const counts = (g ? [17, 9, 6] : [23, 15]).map((base, i) => base + Number(voted === i))
    const total = counts.reduce((a,b) => a+b, 0)
    const quiz = g ? { q: 'このコミュニティで、参加の第一歩にできることは？', options: ['活動を読む', '毎日投稿する', '自己紹介を必ず書く'], correct: 0, why: '投稿は必須ではありません。気になる話題を読むことも、参加のひとつです。' } : { q: 'コーヒー豆は、植物のどの部分？', options: ['葉', '種子', '根'], correct: 1, why: 'コーヒー豆は、コーヒーノキの果実に入っている種子です。' }
    return {
      poll: <section className={`${panel} p-4 sm:p-[18px]`}><div className="flex flex-wrap items-center justify-between gap-2"><SectionLabel title="POLL" icon="poll"/><span className="rounded-full bg-canvas px-2.5 py-1 text-xs font-bold text-muted">{g?.type === '同期' ? '記名投票' : '匿名投票'}</span></div><h3 className="mt-3 text-[15px] font-extrabold">{g ? 'どんな形で参加したい？' : '休日はどっち派？'}</h3><div className="mt-3 grid gap-2">{choices.map((choice, i) => <button key={choice} disabled={voted !== undefined || !!(g && !joined.includes(g.id))} onClick={() => setVotes(old => ({ ...old, [key]: i }))} className={`relative isolate flex min-h-11 items-center justify-between gap-1 overflow-hidden rounded-lg border px-3 text-left text-sm font-bold ${voted === i ? 'border-blue/40 text-blue' : 'border-line text-ink enabled:hover:border-blue enabled:hover:bg-canvas'}`}>{voted !== undefined && <span aria-hidden="true" className="absolute inset-y-0 left-0 -z-10 bg-ice" style={{ width: `${counts[i] / total * 100}%` }}/>}<span className="flex items-center gap-2">{voted === i ? <Icon name="check" size={15}/> : <span className="size-[13px] rounded-full border border-[#8798b2]"/>}{choice}</span>{voted !== undefined && <span>{Math.round(counts[i] / total * 100)}%</span>}</button>)}</div><p aria-live="polite" className="mt-3 text-sm text-muted">{g && !joined.includes(g.id) ? '参加すると投票できます' : `${total}票${voted !== undefined ? ' ・ 投票済み' : ' ・ タップして投票'}`}</p></section>,
      quiz: <section className={`${panel} p-4 sm:p-[18px]`}><SectionLabel title="QUIZ" icon="help"/><h3 className="mt-3 text-[15px] leading-6 font-extrabold">{quiz.q}</h3><div className="mt-3 grid gap-2">{quiz.options.map((option, i) => <button key={option} disabled={answered !== undefined || !!(g && !joined.includes(g.id))} onClick={() => setAnswers(old => ({ ...old, [key]: i }))} className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 text-left text-sm font-bold ${answered !== undefined && i === quiz.correct ? 'border-positive/45 bg-positive-bg text-positive' : answered === i ? 'border-negative/45 bg-negative-bg text-negative' : 'border-line enabled:hover:bg-canvas'}`}>{String.fromCharCode(65+i)}. {option}{answered !== undefined && i === quiz.correct && <Icon name="check" size={16}/>}</button>)}</div>{answered !== undefined ? <p aria-live="polite" className="mt-3 text-sm leading-6 text-muted"><b className="text-ink">{answered === quiz.correct ? '正解！' : '不正解。'}</b> {quiz.why}</p> : g && !joined.includes(g.id) && <p className="mt-3 text-sm text-muted">参加すると回答できます</p>}</section>,
    }
  }
  const homeActivities = activities()
  const chatList = Object.keys(chats) as PersonId[]
  const selectedChat = chats[chatPerson] || []
  function sendAI(text: string) {
    const match = questions.find(q => text === q.q) || questions.find(q => q.category === aiCategory) || questions.find(q => q.category === (text.includes('制度') || text.includes('休暇') ? '社内制度' : text.includes('入社') ? '入社準備' : text.includes('雰囲気') ? '会社の雰囲気' : text.includes('仕事') ? '仕事' : ''))
    setAiMessages(old => [...old, { text, mine: true, date: Date.now() }, { text: match?.a || '質問ありがとうございます。この相談室はサンプル回答で動くデモです。「会社の雰囲気」「仕事」「入社準備」「社内制度」から質問を選んでみてください。', mine: false, date: Date.now() }])
  }
  const settingsEntry = (mobile = false) => <a href="#settings" aria-label="設定" aria-current={page === 'settings' ? 'page' : undefined} className={mobile ? `${iconButton} lg:hidden ${page === 'settings' ? 'bg-nav text-blue' : ''}` : `mx-4 mb-2 flex min-h-11 items-center gap-3 rounded-xl px-3.5 text-sm font-extrabold ${page === 'settings' ? 'bg-nav text-blue' : 'text-muted hover:bg-canvas hover:text-blue'}`}><SettingIcon size={20}/>{!mobile && '設定'}</a>
  const candidateDirectory = detail === 'candidates'
  const cohortDirectory = detail === 'cohorts'
  const directory = communities.filter(g => candidateDirectory ? g.kind === 'candidate' : cohortDirectory ? g.kind === 'cohort' : category === 'すべて' || g.type === category || (category === '参加中' && joined.includes(g.id)))
  return <div>
    <a href="#main-content" onClick={e => { e.preventDefault(); document.getElementById('main-content')?.focus() }} className="sr-only focus:not-sr-only focus:fixed focus:z-[70] focus:rounded-lg focus:bg-white focus:p-3">本文へ移動</a>
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[226px] flex-col border-r border-line bg-white lg:flex">
      <button onClick={() => go('home')} className="flex min-h-[75px] items-center gap-3 px-5 text-left" title="仮のサービスロゴ"><Mark/><span><b className="block text-[14px] font-extrabold tracking-[.1em]">{brand.name}</b><span className="text-[12px] font-bold text-muted">{brand.caption}</span></span></button>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pt-6"><p className="mb-3 px-3 text-xs font-extrabold tracking-[.15em] text-muted">MENU</p><nav aria-label="メインナビゲーション" className="grid gap-1.5">{menus.map(item => <a key={item.id} href={`#${item.id}`} aria-current={page === item.id ? 'page' : undefined} className={`relative flex min-h-[52px] items-center gap-3 rounded-[11px] px-3.5 ${page === item.id ? 'bg-nav text-blue' : 'text-muted hover:bg-canvas hover:text-blue'}`}><Icon name={item.icon} size={21}/><span className="grid gap-0.5"><b className="text-[13px] leading-none tracking-[.06em]">{item.label}</b><span className="text-xs leading-snug">{item.ja}</span></span>{item.id === 'chat' && unread.length > 0 && <span aria-label={`${unread.length}件の未読`} className="ml-auto rounded-full bg-blue px-1.5 py-0.5 text-xs font-bold text-on-brand">{unread.length}</span>}</a>)}</nav>
      <div className="mt-7 border-t border-line pt-5"><div className="flex items-center justify-between px-3"><h2 className="text-xs font-extrabold tracking-[.11em] text-muted">MY COMMUNITIES</h2><button className={iconButton} aria-label="コミュニティを探す" onClick={() => go('community')}><Icon name="plus" size={17}/></button></div>{communities.filter(g => canAccess(g) && joined.includes(g.id)).map(g => <button key={g.id} onClick={() => groupGo(g.id)} className="flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-left text-sm font-bold hover:bg-canvas"><span className="grid size-7 shrink-0 place-items-center rounded-lg bg-ice text-xs font-extrabold text-blue">{g.icon}</span>{g.name}</button>)}{!communities.some(g => canAccess(g) && joined.includes(g.id)) && <p className="px-3 text-sm text-muted">未参加です</p>}</div></div>
      {settingsEntry()}<button onClick={() => personGo('me')} className="flex min-h-[75px] items-center gap-2.5 border-t border-line px-4 text-left hover:bg-canvas"><Avatar person="me" size={38} name={myProfile.name}/><span className="min-w-0 flex-1"><b className="block truncate text-sm">{myProfile.name}</b><span className="block truncate text-xs text-muted">{peopleInfo('me').role}</span></span><Icon name="chevron" size={16}/></button>
    </aside>
    <div className="lg:ml-[226px]">
      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur"><div className="mx-auto flex min-h-[67px] max-w-[1350px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-7 xl:px-9"><button onClick={() => go('home')} aria-label="ホーム" title="仮のサービスロゴ" className="flex min-h-11 items-center gap-2 lg:hidden"><Mark/><b className="hidden text-sm tracking-wider sm:block">{brand.name}</b></button><button onClick={() => { setQuery(''); setModal('search') }} aria-label="投稿・人・コミュニティを検索" className="flex min-h-11 min-w-11 flex-1 items-center gap-2.5 rounded-xl border border-line bg-canvas px-2.5 text-left text-sm text-muted hover:border-blue/45 lg:max-w-[330px]"><Icon name="search" size={18}/><span className="hidden truncate min-[385px]:block"><span className="hidden md:inline">投稿・人・コミュニティを</span>検索</span></button><div className="flex shrink-0 items-center gap-0.5 sm:gap-2">{settingsEntry(true)}<button aria-label={unseen ? '通知（未読あり）' : '通知'} className={`${iconButton} relative`} onClick={() => { setUnseen(false); setNoticeIndex(0); setModal('notice') }}><Icon name="bell" size={21}/>{unseen && <i className="absolute top-2.5 right-2.5 size-2 rounded-full bg-blue ring-2 ring-white"/>}</button><button className={`${primary} px-3 sm:px-4`} onClick={() => compose(false, group && joined.includes(group.id) ? group : undefined)}><Icon name="plus" size={19}/><span>投稿<span className="hidden sm:inline">する</span></span></button></div></div></header>
      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1350px] px-4 pt-6 pb-26 sm:px-7 sm:pt-7 lg:pb-10 xl:px-9">
      {page === 'settings' && <Settings key={detail || 'overview'} detail={detail} saved={preferences} draft={draft} setDraft={setDraft} systemDark={systemDark} onSave={applyPreferences} user={peopleInfo('me')} member={member} onEdit={() => setModal('edit')} onContact={() => employee ? openChat('yui') : go('questions')} onSessionEnd={endSession}/>}
      {page === 'stories' && <StoryView detail={detail} favorites={favorites} onFavorite={favorite}/>}
      {page === 'questions' && <QuestionBox questions={questionList} update={setQuestions} name={myProfile.name}/>}
      {page === 'journey' && <JourneyAdmin status={status} questions={questionList} update={setQuestions}/>}
      {page === 'home' && <>
        <Heading eyebrow="COMMUNITY FEED" title="みんなの日常" desc="仕事も、趣味も、日常も。人と人がつながる場所。" action={<span className="hidden items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm font-bold text-muted sm:inline-flex"><Icon name="calendar" size={16}/>{new Intl.DateTimeFormat('ja-JP', { month: 'long', day: 'numeric', weekday: 'short' }).format(new Date())}</span>}/>
        <div className="grid items-start gap-5 min-[1120px]:grid-cols-[minmax(0,1fr)_282px] xl:grid-cols-[minmax(0,1fr)_302px] 2xl:grid-cols-[minmax(0,1fr)_326px]">
          <div className="grid min-w-0 gap-4"><Topic respond={() => compose(true)} view={() => setTab('お題の回答')}/>
            <div className="flex flex-wrap gap-2 min-[1120px]:hidden">{([{ label: '投票', icon: 'poll', id: 'home-poll' }, { label: 'クイズ', icon: 'help', id: 'home-quiz' }] as const).map(item => <button key={item.id} className={outline} onClick={() => document.getElementById(item.id)?.focus()}><Icon name={item.icon} size={17}/>{item.label}</button>)}</div>
            {tabs(['すべて', 'フォロー中', 'コミュニティ', 'お題の回答'], tab, setTab)}
            <div className={`${panel} flex min-h-[69px] items-center gap-2.5 px-3 sm:px-4`}><button onClick={() => personGo('me')} aria-label="自分のプロフィール" className="grid size-11 shrink-0 place-items-center rounded-full"><Avatar person="me" size={36} name={myProfile.name}/></button><button onClick={() => compose()} className="min-h-11 min-w-0 flex-1 rounded-lg bg-canvas px-3 text-left text-sm text-muted hover:bg-ice">今日はどんな一日でしたか？</button><button className={iconButton} aria-label="写真付きの投稿を作成" onClick={() => compose()}><Icon name="image" size={20}/></button></div>
            {cardList(homePosts)}
          </div>
          <aside aria-label="おすすめと参加コンテンツ" className="grid min-w-0 gap-4 sm:max-[1119px]:grid-cols-2">
            <div id="home-poll" tabIndex={-1} className="scroll-mt-20 rounded-2xl focus:outline-2 focus:outline-blue">{homeActivities.poll}</div>
            <section className={`${panel} p-4 sm:p-[18px]`}><SectionLabel title="おすすめの人" icon="users"/><div className="mt-2 divide-y divide-line">{suggested.map(id => <div key={id} className="flex min-w-0 items-center gap-2 py-1.5"><button onClick={() => personGo(id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg text-left hover:text-blue"><Avatar person={id} size={36}/><span className="min-w-0"><b className="block text-sm">{people[id].name}</b><span className="block text-xs leading-5 text-muted">{people[id].role}</span></span></button>{followButton(id, true)}</div>)}</div><button onClick={() => setModal('people')} className="mt-1 flex min-h-11 w-full items-center justify-center gap-1 rounded-lg border-t border-line text-sm font-bold text-blue hover:bg-canvas">もっと見る <Icon name="chevron" size={16}/></button></section>
            <div id="home-quiz" tabIndex={-1} className="scroll-mt-20 rounded-2xl focus:outline-2 focus:outline-blue">{homeActivities.quiz}</div>
            <section className={`${panel} p-4 sm:p-[18px]`}><SectionLabel title="お知らせ" icon="announce"/><div className="mt-2">{notices.map((notice, i) => <button key={notice} onClick={() => { setNoticeIndex(i); setModal('notice'); setUnseen(false) }} className="flex min-h-11 w-full items-center justify-between gap-2 border-b border-line py-2 text-left text-sm hover:text-blue">{notice}<Icon name="chevron" size={16}/></button>)}</div></section>
            <section className={`${panel} p-4`}><SectionLabel title="つながりを広げる" icon="users"/><a className="mt-2 flex min-h-11 items-center justify-between gap-2 text-sm font-bold text-blue hover:underline" href="#stories">先輩社員の仕事紹介 <Icon name="chevron" size={16}/></a><a className="flex min-h-11 items-center justify-between gap-2 text-sm font-bold text-blue hover:underline" href="#questions">先輩への質問BOX <Icon name="chevron" size={16}/></a></section>
          </aside>
        </div>
      </>}
      {page === 'community' && (group ? <>
        <button onClick={() => go(group.kind === 'candidate' ? 'community/candidates' : group.kind === 'cohort' ? 'community/cohorts' : 'community')} className="mb-3 flex min-h-11 items-center gap-2 text-sm font-bold text-blue"><Icon name="back" size={17}/> コミュニティ一覧</button>
        <div className={`${panel} mb-5 overflow-hidden`}>{groupCover(group, 'h-40 sm:h-56')}<div className="p-5 sm:p-6"><Heading eyebrow={`COMMUNITY / ${group.type}`} title={group.name} desc={group.desc} action={groupAction(group)}/>{roster && roster !== 'error' && <p className="flex items-center gap-2 text-sm text-muted"><Icon name="users" size={18}/>{roster.count}人のメンバー</p>}{group.kind === 'candidate' && <p className="mt-3 rounded-xl bg-ice p-3 text-sm leading-6 text-blue">候補者の氏名やプロフィールは表示されません。連絡先や個別の選考情報は書かないでください。</p>}</div></div>
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_302px]"><div className="grid min-w-0 gap-4"><Topic group={group} respond={() => joined.includes(group.id) ? compose(true, group) : toast('お題に答えるにはコミュニティに参加してください')} view={() => setGroupTab('お題の回答')}/>{tabs(['投稿', 'メンバー', 'お題の回答'], groupTab, setGroupTab)}
          {groupTab === 'メンバー' ? (!joined.includes(group.id) ? <Empty>参加後にメンバー一覧を確認できます。</Empty> : !roster || roster === 'error' ? <Empty>{roster === 'error' ? 'メンバーを読み込めませんでした。' : 'メンバーを読み込んでいます…'}</Empty> : <div className={`${panel} divide-y divide-line px-4`}>{roster.members.map(row => <div key={row.id} className="flex min-h-14 items-center gap-3 text-sm font-bold"><span className="grid size-9 place-items-center rounded-full bg-ice text-blue"><Icon name="person" size={17}/></span>{row.self ? '自分' : row.name}</div>)}{(rosterPage > 1 || roster.hasNextPage) && <div className="flex items-center gap-3 py-2"><button className={outline} disabled={rosterPage === 1} onClick={() => setRosterPage(rosterPage - 1)}>前へ</button><span className="text-sm">{rosterPage}ページ</span><button className={outline} disabled={!roster.hasNextPage} onClick={() => setRosterPage(rosterPage + 1)}>次へ</button></div>}</div>) : <>{groupTab === '投稿' && joined.includes(group.id) && <button onClick={() => compose(false, group)} className={`${outline} justify-self-start`}><Icon name="plus" size={18}/>コミュニティに投稿</button>}<p className="text-sm text-muted">投稿とリアクションはこのブラウザ内でのみ利用できます。</p>{cardList(visiblePosts.filter(p => p.group === group.id && (groupTab !== 'お題の回答' || p.topic)))}</>}
        </div><aside className="grid gap-4 sm:max-xl:grid-cols-2"><section className={`${panel} p-4`}><SectionLabel title="コミュニティのお知らせ" icon="announce"/><p className="mt-3 text-sm leading-7 whitespace-pre-wrap text-muted">{group.notice || (joined.includes(group.id) ? 'お知らせはありません。' : '参加後にお知らせを確認できます。')}</p></section>{activities(group).poll}{activities(group).quiz}</aside></div>
      </> : <>
        {(candidateDirectory || cohortDirectory) && <a href="#community" className={`${outline} mb-4`}><Icon name="back" size={17}/>コミュニティ一覧</a>}
        <Heading eyebrow={candidateDirectory ? 'CANDIDATE COMMUNITY' : cohortDirectory ? 'COHORT COMMUNITY' : 'COMMUNITIES'} title={candidateDirectory ? '選考者専用コミュニティ' : cohortDirectory ? '同期コミュニティ' : '共通点でつながる'} desc={candidateDirectory ? 'ニックネームで参加し、同じ時期に選考を受けている仲間と交流できます。' : cohortDirectory ? '管理者が承認した入社年度のコミュニティを表示します。' : '部署や年次を越えて、好きなことから会話を始めよう。'} action={<a href="#journey" className={outline}>{statuses[status]} <Icon name="chevron" size={16}/></a>}/>
        {!candidateDirectory && !cohortDirectory && <><JourneyLinks status={status}/>{tabs(['すべて', ...(employee ? ['趣味', '部署', '同期'] : candidate ? ['選考者専用'] : ['内定者向け', '同期']), '参加中'], category, setCategory)}</>}
        {!detail && communityData.view.invitations.length > 0 && <div className={`${panel} mt-4 grid gap-2 p-4`}><h2 className="font-extrabold">コミュニティへの招待</h2><p className="text-sm text-muted">非公開コミュニティの内容は、招待を承諾した後に表示されます。</p>{communityData.view.invitations.map((id, i) => <button key={id} disabled={!!working} className={`${outline} justify-self-start`} onClick={() => void changeJoin(undefined, id)}>招待 {i + 1} を承諾</button>)}</div>}
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{directory.map(groupCard)}</div>
        {communityData.state === 'loading' ? <Empty>コミュニティを読み込んでいます…</Empty> : communityData.state === 'error' ? <Empty>コミュニティを読み込めませんでした。 <button className={outline} onClick={() => void communityData.refresh()}>再読み込み</button></Empty> : detail && !candidateDirectory && !cohortDirectory ? <Empty>指定のコミュニティは表示できません。 <a className={outline} href="#community">一覧に戻る</a></Empty> : !directory.length && <Empty>現在表示できるコミュニティはありません。</Empty>}
      </>)}
      {page === 'ai' && <><Heading eyebrow="AI MENTOR" title="AI先輩相談室" desc="先輩に話しかけるように、仕事や会社のことを気軽に聞いてみよう。"/><div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_302px]"><section className={`${panel} min-w-0 overflow-hidden`}><div className="flex items-center gap-3 border-b border-line bg-ice p-4"><span className="grid size-11 place-items-center rounded-xl bg-blue text-on-brand"><Icon name="spark"/></span><div><h2 className="font-extrabold">AI先輩</h2><p className="text-sm text-muted">サンプル回答によるデモ相談室</p></div></div><MessageList messages={[{ text: 'こんにちは、AI先輩です。会社の雰囲気や入社前の準備など、気になることがあれば何でも聞いてくださいね。', mine: false, date: now }, ...aiMessages]}/><MessageForm key="ai-input" placeholder="AI先輩に質問する" onSend={sendAI}/></section><aside className={`${panel} p-4`}><SectionLabel title="よくある質問" icon="help"/><div className="mt-3 flex flex-wrap gap-2">{['すべて', '会社の雰囲気', '仕事', '入社準備', '社内制度'].map(c => <button key={c} onClick={() => setAiCategory(c)} aria-pressed={aiCategory === c} className={`min-h-11 rounded-lg px-3 text-sm font-bold ${aiCategory === c ? 'bg-blue text-on-brand' : 'bg-canvas text-muted hover:text-blue'}`}>{c}</button>)}</div><div className="mt-3 divide-y divide-line">{questions.filter(q => aiCategory === 'すべて' || q.category === aiCategory).map(q => <button key={q.q} onClick={() => sendAI(q.q)} className="flex min-h-12 w-full items-center justify-between gap-2 text-left text-sm font-bold hover:text-blue">{q.q}<Icon name="chevron" size={16}/></button>)}</div></aside></div></>}
      {page === 'chat' && <><Heading eyebrow="MESSAGES" title="メッセージ" desc={employee ? '気になる話の続きを、メッセージで。送信はこのデモ内のみです。' : '個別メッセージは社員ステータスで利用できます。'}/>{!employee ? <div className={`${panel} p-5`}><p className="mb-3 text-sm leading-7 text-muted">社員に聞きたいことがあれば、質問BOXを利用できます。</p><a href="#questions" className={primary}>先輩への質問BOXを見る</a></div> : <div className={`${panel} grid min-w-0 overflow-hidden md:grid-cols-[minmax(200px,290px)_minmax(0,1fr)]`}><aside className={`${chatOpen ? 'hidden md:block' : ''} min-w-0 border-line md:border-r`}><div className="border-b border-line px-4 py-4 text-sm font-extrabold">チャット一覧</div>{[...new Set([...chatList, chatPerson])].sort((a,b) => (chats[b]?.at(-1)?.date || 0) - (chats[a]?.at(-1)?.date || 0)).map(id => { const last = chats[id]?.at(-1); return <button key={id} onClick={() => openChat(id)} aria-pressed={chatPerson === id && chatOpen} className={`flex min-h-[72px] w-full min-w-0 items-center gap-3 border-b border-line px-4 text-left hover:bg-canvas ${chatPerson === id ? 'bg-nav' : ''}`}><Avatar person={id}/><span className="min-w-0 flex-1"><b className="block truncate text-sm">{peopleInfo(id).name}</b><span className="block truncate text-sm text-muted">{last?.text || 'まだメッセージはありません'}</span></span><span className="grid shrink-0 justify-items-end gap-1 text-xs text-muted">{last && dateText(last.date)}{unread.includes(id) && <span className="rounded-full bg-blue px-1.5 py-0.5 font-bold text-on-brand">未読</span>}</span></button> })}</aside><section className={`${chatOpen ? '' : 'hidden md:block'} min-w-0`}><div className="flex items-center gap-2 border-b border-line p-3"><button onClick={() => setChatOpen(false)} aria-label="チャット一覧に戻る" className={`${iconButton} md:hidden`}><Icon name="back"/></button><button onClick={() => personGo(chatPerson)} className="flex min-h-11 items-center gap-3 rounded-lg text-left hover:text-blue"><Avatar person={chatPerson} size={36}/><span><b className="block text-sm">{peopleInfo(chatPerson).name}</b><span className="text-sm text-muted">{peopleInfo(chatPerson).role}</span></span></button></div><MessageList messages={selectedChat}/><MessageForm key={chatPerson} placeholder="メッセージを書く" onSend={text => { setUnread(old => old.filter(p => p !== chatPerson)); setChats(old => ({ ...old, [chatPerson]: [...(old[chatPerson] || []), { text, mine: true, date: Date.now() }] })) }}/></section></div>}</>}
      {page === 'me' && <><Heading eyebrow="PROFILE" title={profile === 'me' ? 'マイページ' : 'プロフィール'}/>{!canProfile(profile) ? <Empty>このプロフィールは表示できません。</Empty> : <><div className={`${panel} mb-5 overflow-hidden`}><div className="relative h-36 overflow-hidden bg-hero sm:h-48"><svg aria-hidden="true" viewBox="0 0 1000 200" preserveAspectRatio="xMidYMid slice" className="h-full w-full"><circle cx="728" cy="58" r="172" fill="var(--color-sky)" opacity=".35"/><circle cx="815" cy="80" r="140" fill="var(--color-sky)" opacity=".4"/>{Array.from({length:12},(_,i)=><path key={i} d={`M350 ${220+i*6}C580 ${280-i*21} 650 ${-70+i*20} 1020 ${40+i*7}`} fill="none" stroke="var(--color-sky)" opacity=".6"/>)}</svg></div><div className="relative px-5 pb-5 sm:px-7"><div className="flex flex-wrap items-end justify-between gap-3"><div className="-mt-10 rounded-full bg-white p-1.5"><Avatar key={profile} person={profile} size={82} name={peopleInfo(profile).name}/></div><div className="mt-3 flex flex-wrap gap-2">{profile === 'me' ? <><a className={outline} href="#stories/favorites"><Icon name="spark" size={17}/>お気に入り ({favorites.length})</a><button className={outline} onClick={() => setModal('saved')}><Icon name="bookmark" size={17}/>保存済み</button><button className={primary} onClick={() => setModal('edit')}>プロフィールを編集</button></> : <>{followButton(profile)}{employee && <button className={outline} onClick={() => openChat(profile)}><Icon name="chat" size={17}/>メッセージ</button>}{isEmployee(profile) && <><FavoriteButton active={favorites.includes(profile)} onClick={() => favorite(profile as Employee)}/><a className={outline} href={`#stories/${profile}`}>仕事紹介を読む</a></>}</>}</div></div><h2 className="mt-2 text-2xl font-extrabold">{peopleInfo(profile).name}</h2><p className="mt-1 text-sm font-bold text-blue">{peopleInfo(profile).role}</p><p className="mt-3 text-sm leading-7">{peopleInfo(profile).intro}</p><p className="mt-3 flex flex-wrap gap-4 text-sm text-muted"><span><b className="text-ink">{profile === 'me' ? follow.length : 18}</b> フォロー中</span><span><b className="text-ink">{profile === 'me' ? 12 : 20 + Number(follow.includes(profile))}</b> フォロワー</span></p></div></div>
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_302px]"><div className="grid min-w-0 content-start gap-4">{tabs(['投稿', '参加コミュニティ'], profileTab, setProfileTab)}{profileTab === '投稿' ? cardList(visiblePosts.filter(p => p.person === profile && !p.anonymous)) : (() => { const available = communities.filter(g => canAccess(g) && (profile === 'me' ? joined.includes(g.id) : !isCandidateGroup(g.id) && visiblePosts.some(p => p.person === profile && p.group === g.id && !p.anonymous))); return available.length ? <div className="grid gap-4 sm:grid-cols-2">{available.map(groupCard)}</div> : <Empty>表示できるコミュニティはありません。</Empty> })()}</div><aside className={`${panel} self-start p-4`}><SectionLabel title="自己紹介" icon="person"/><h3 className="mt-4 text-sm font-extrabold">仕事内容</h3><p className="mt-1 text-sm leading-6 text-muted">{peopleInfo(profile).work}</p><h3 className="mt-4 text-sm font-extrabold">趣味・好きなこと</h3><div className="mt-2 flex flex-wrap gap-2">{peopleInfo(profile).interests.split(/[、,]/).filter(Boolean).map((interest, i) => <span key={i} className="rounded-full bg-ice px-3 py-1 text-sm font-bold text-blue">{interest.trim()}</span>)}</div></aside></div></>}</>}
      </main>
    </div>
    <nav aria-label="モバイルメインナビゲーション" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">{menus.map(item => <a key={item.id} href={`#${item.id}`} aria-current={page === item.id ? 'page' : undefined} className={`relative flex min-h-[61px] min-w-0 flex-1 flex-col items-center justify-center gap-1 border-t-2 text-[12px] font-extrabold ${page === item.id ? 'border-blue bg-nav text-blue' : 'border-transparent text-muted'}`}><Icon name={item.icon} size={20}/>{item.label}{item.id === 'chat' && unread.length > 0 && <span className="absolute top-2 right-[26%] size-2 rounded-full bg-blue" aria-label="未読あり"/>}</a>)}</nav>
    {flash && <div role="status" className="fixed right-4 bottom-20 z-40 max-w-[calc(100vw-2rem)] rounded-xl bg-ink px-4 py-3 text-sm font-bold text-inverse shadow-lg lg:bottom-5">{flash}</div>}
    {modal && <Dialog key={modal} title={{ compose: composer.topic ? '今日のお題に答える' : '投稿を作成', search: 'コミュニティを検索', notice: 'お知らせ', edit: 'プロフィールを編集', people: 'おすすめの人', saved: '保存した投稿', post: '投稿詳細' }[modal]} close={() => setModal(null)}>
      {modal === 'compose' && <form className="grid gap-3" onSubmit={addPost}>
        {composer.topic && <p className="rounded-xl bg-ice p-3 text-sm font-bold text-blue">{topicQuestion(communities.find(g => g.id === composer.group))}</p>}
        <textarea className={`${field} min-h-28 resize-y`} aria-label="投稿本文" placeholder="ひとことでも、大丈夫です。" value={composer.text} onChange={e => setComposer({ ...composer, text: e.target.value })} maxLength={1500}/>
        {composer.topic && <div className="flex flex-wrap gap-2" aria-label="スタンプを追加">{['☕', '🌿', '✨', '🙌'].map(stamp => <button key={stamp} type="button" className={outline} aria-label={`スタンプ ${stamp} を追加`} onClick={() => setComposer(old => ({ ...old, text: `${old.text}${stamp}` }))}>{stamp}</button>)}</div>}
        {communities.find(g => g.id === composer.group)?.kind !== 'candidate' && <label className="grid gap-1 text-sm font-bold">写真を添付<input type="file" accept="image/jpeg,image/png,image/webp" className={`${field} file:mr-2 file:text-blue`} onChange={async e => { const file = e.target.files?.[0]; if (!file) return; setReadingImage(true); try { const image = await imageData(file); setComposer(old => ({ ...old, image })) } catch { toast('JPEG・PNG・WebP（10MB以下）の画像を選んでください。') } finally { setReadingImage(false) } }}/></label>}
        {composer.image && <div><Photo key={composer.image} src={composer.image} alt="添付写真のプレビュー" className="max-h-44 w-full rounded-lg"/><button type="button" className={outline} onClick={() => setComposer(old => ({ ...old, image: '' }))}>写真を外す</button></div>}
        <label className="grid gap-1 text-sm font-bold">コミュニティ<select className={field} value={composer.group} onChange={e => setComposer({ ...composer, group: e.target.value, scope: e.target.value ? '参加コミュニティ内' : '全体公開' })}>{employee && <option value="">指定しない</option>}{communities.filter(g => canAccess(g) && joined.includes(g.id)).map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select></label>
        <label className="grid gap-1 text-sm font-bold">公開範囲<select className={field} value={composer.scope} onChange={e => setComposer({ ...composer, scope: e.target.value as Scope })}>{postScopes(composer.group).map(scope => <option key={scope}>{scope}</option>)}</select></label>
        <p className="text-sm leading-6 text-muted">このブラウザにのみ保存されます。{communities.find(g => g.id === composer.group)?.kind === 'candidate' && ' 氏名・連絡先・選考状況は書かないでください。'}</p><button className={`${primary} justify-self-end`} disabled={readingImage || (!composer.text.trim() && !composer.image)}><Icon name="send" size={17}/>{readingImage ? '画像を読み込み中…' : 'このブラウザに保存'}</button>
      </form>}
      {modal === 'search' && <div className="grid gap-3"><input autoFocus className={field} aria-label="投稿・人・コミュニティを検索" placeholder="投稿・人・コミュニティを検索" value={query} onChange={e => setQuery(e.target.value)}/>{query.trim() ? (() => { const q = query.trim().toLocaleLowerCase(); const names = (Object.keys(people) as PersonId[]).filter(id => canProfile(id) && (id !== 'me' || (!candidate && preferences.discoverable)) && `${peopleInfo(id).name} ${peopleInfo(id).role}`.toLocaleLowerCase().includes(q)); const groups = communities.filter(g => canAccess(g) && `${g.name} ${g.desc}`.toLocaleLowerCase().includes(q)); const found = visiblePosts.filter(p => p.scope !== '自分のみ' && p.text.toLocaleLowerCase().includes(q)); return names.length || groups.length || found.length ? <div className="grid gap-3"><div className="divide-y divide-line">{names.map(id => <button key={id} className="flex min-h-12 w-full items-center gap-2 text-left text-sm font-bold hover:text-blue" onClick={() => { setModal(null); personGo(id) }}><Avatar person={id} size={28}/>{peopleInfo(id).name}</button>)}{groups.map(g => <button key={g.id} className="flex min-h-12 w-full items-center gap-2 text-left text-sm font-bold hover:text-blue" onClick={() => { setModal(null); groupGo(g.id) }}><Icon name="users" size={18}/>{g.name}</button>)}</div>{found.length > 0 && cardList(found)}</div> : <Empty>一致する結果がありません。別のキーワードをお試しください。</Empty> })() : <p className="text-sm text-muted">名前や部署名、気になるキーワードから探せます。</p>}</div>}
      {modal === 'people' && <div className="divide-y divide-line">{(Object.keys(people) as PersonId[]).filter(id => id !== 'me' && canProfile(id)).map(id => <div key={id} className="flex items-center gap-2 py-2"><button className="flex min-h-11 flex-1 items-center gap-3 text-left hover:text-blue" onClick={() => { setModal(null); personGo(id) }}><Avatar person={id}/><span><b className="block text-sm">{peopleInfo(id).name}</b><span className="text-sm text-muted">{peopleInfo(id).role}</span></span></button>{followButton(id, true)}</div>)}</div>}
      {modal === 'notice' && <div>{tabs(notices, notices[noticeIndex], title => setNoticeIndex(notices.indexOf(title)))}<p className="mt-4 text-sm leading-7 text-muted">{noticeIndex !== 0 ? 'まずはHOMEの投稿を眺めたり、気になるお題に答えたり。投稿は任意です。' : candidate ? 'オンライン座談会では、仕事や職場について社員に質問できます。詳細は選考者専用コミュニティでご確認ください。' : employee ? '部署を越えて、お昼休みにゆるく交流する機会です。途中参加・退出も歓迎。詳細は人事部の高橋まで。' : '入社前のオンライン交流会を予定しています。同期コミュニティのお知らせと自己紹介をご確認ください。'}</p><button className={`${outline} mt-4`} onClick={() => { setModal(null); if (noticeIndex !== 0) go('community'); else if (employee) openChat('yui'); else go(candidate ? 'community/candidates' : 'community/cohorts') }}>{noticeIndex === 0 && employee ? '高橋さんにメッセージ' : 'コミュニティを見る'}</button></div>}
      {modal === 'edit' && <form className="grid gap-3" onSubmit={e => { e.preventDefault(); const data = new FormData(e.currentTarget); setMyProfile(old => ({ ...old, name: String(data.get('name')).trim() || old.name, intro: String(data.get('intro')).trim(), work: String(data.get('work')).trim(), interests: String(data.get('interests')).trim() })); setModal(null); toast('プロフィールを更新しました') }}>{([['name','名前'],['intro','自己紹介'],['work','仕事内容'],['interests','趣味・好きなこと']] as const).map(([key, label]) => <label key={key} className="grid gap-1 text-sm font-bold">{label}<input name={key} className={field} defaultValue={myProfile[key]} required={key === 'name'} maxLength={200}/></label>)}<p className="text-sm text-muted">所属・利用者属性は運用側で管理する想定です。デモに実際の認証や権限管理はありません。</p><button className={`${primary} justify-self-end`}>変更を保存</button></form>}
      {modal === 'saved' && (visiblePosts.some(p => saved.includes(p.id)) ? cardList(visiblePosts.filter(p => saved.includes(p.id))) : <Empty>保存した投稿はまだありません。</Empty>)}
      {modal === 'post' && cardList(visiblePosts.filter(p => p.id === selectedPost), true)}
    </Dialog>}
  </div>
}

function PostCard({ post, group, info, canProfile, detail, liked, saved, onLike, onSave, onPerson, onGroup, onOpen, onComment, onCommentPermitted }: { post: Post; group?: Group; info: (id: PersonId) => typeof people.me; canProfile: (id: PersonId) => boolean; detail: boolean; liked: boolean; saved: boolean; onLike: () => void; onSave: () => void; onPerson: (id: PersonId) => void; onGroup: (id: string) => void; onOpen: () => void; onComment: (value: string) => void; onCommentPermitted: boolean }) {
  const [showComments, setShowComments] = useState(detail)
  const [more, setMore] = useState(false)
  const [draft, setDraft] = useState('')
  const hidden = post.anonymous || !canProfile(post.person)
  const person = post.anonymous ? { name: 'ゲスト', role: 'コミュニティ内の表示名' } : info(post.person)
  return <article className={`${panel} min-w-0 p-[var(--feed-pad)]`}><div className="flex items-start gap-2.5">{hidden ? <Avatar person="nickname" size={41}/> : <button aria-label={`${person.name}のプロフィール`} className="grid size-11 shrink-0 place-items-center rounded-full" onClick={() => onPerson(post.person)}><Avatar person={post.person} size={41} name={person.name}/></button>}<div className="min-w-0 flex-1">{hidden ? <b className="block py-2 text-base">{person.name}</b> : <button onClick={() => onPerson(post.person)} className="-my-1 inline-flex min-h-11 items-center text-base font-extrabold hover:text-blue">{person.name}</button>}<div className="flex flex-wrap items-center gap-x-2 text-sm leading-snug text-muted"><span>{person.role}</span><span aria-hidden="true">·</span><time dateTime={new Date(post.date).toISOString()}>{dateText(post.date)}</time>{post.scope !== '全体公開' && <span className="inline-flex items-center gap-1"><Icon name="lock" size={13}/>{post.scope}</span>}</div></div><div className="relative"><button className={iconButton} aria-label="投稿の操作" aria-expanded={more} onClick={() => setMore(!more)}><Icon name="more" size={19}/></button>{more && <div className="absolute top-11 right-0 z-10 grid min-w-max gap-1 rounded-xl bg-white p-1.5 shadow-md">{!detail && <button onClick={onOpen} className={outline}>投稿詳細を開く</button>}<button onClick={() => { onSave(); setMore(false) }} className={outline}><Icon name="bookmark" size={17}/>{saved ? '保存を解除' : '投稿を保存'}</button></div>}</div></div>
    {group && <button onClick={() => onGroup(group.id)} className="mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-extrabold text-blue hover:bg-ice"><span className="rounded-md bg-ice px-2 py-1"># {group.name}</span></button>}
    {post.text && <p className="mt-2 mb-3 whitespace-pre-wrap text-sm leading-[1.85] [overflow-wrap:anywhere]">{post.text}</p>}
    {post.image && <Photo key={post.image} src={post.image} alt={post.alt || '投稿に添付された写真'} className="mt-2 w-full rounded-xl aspect-[2.24]"/>}
    <div className="mt-2 flex items-center gap-1 border-line"><button onClick={onLike} aria-pressed={liked} aria-label={`いいね ${post.likes + Number(liked)}件`} className={`flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold ${liked ? 'bg-ice text-blue' : 'text-muted hover:text-blue'}`}><Icon name="heart" size={19} fill={liked}/>{post.likes + Number(liked)}</button><button onClick={() => setShowComments(!showComments)} aria-expanded={showComments} aria-label={`コメント ${post.comments.length}件`} className="flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-bold text-muted hover:text-blue"><Icon name="chat" size={19}/>{post.comments.length}</button><button onClick={onSave} aria-pressed={saved} aria-label={saved ? '保存を解除' : '投稿を保存'} className={`${iconButton} ml-auto ${saved ? 'text-blue' : ''}`}><Icon name="bookmark" size={19} fill={saved}/></button></div>
    {showComments && <div className="mt-1 grid gap-3 border-t border-line pt-3">{post.comments.length ? post.comments.map((comment, index) => <div key={index} className="flex gap-2"><Avatar person={comment.anonymous || !canProfile(comment.person) ? 'nickname' : comment.person} size={30}/><div className="min-w-0 rounded-xl bg-canvas px-3 py-2 text-sm [overflow-wrap:anywhere]"><b>{comment.anonymous ? 'ゲスト' : info(comment.person).name}</b><p className="mt-1 leading-6">{comment.text}</p></div></div>) : <p className="text-sm text-muted">まだコメントはありません。</p>}{onCommentPermitted && <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (draft.trim()) { onComment(draft.trim()); setDraft('') } }}><input className={field} aria-label="コメントを書く" placeholder="コメントを書く" maxLength={500} value={draft} onChange={e => setDraft(e.target.value)}/><button aria-label="コメントを送信" className={`${primary} w-11 shrink-0 px-0`} disabled={!draft.trim()}><Icon name="send" size={17}/></button></form>}</div>}
  </article>
}

function MessageList({ messages }: { messages: Message[] }) {
  const area = useRef<HTMLDivElement>(null)
  useEffect(() => { if (area.current) area.current.scrollTop = area.current.scrollHeight }, [messages.length])
  return <div ref={area} aria-live="polite" className="flex h-[min(44dvh,440px)] min-h-48 flex-col gap-4 overflow-y-auto bg-canvas p-4 sm:p-5">{messages.length ? messages.map((m, i) => <div key={i} className={`flex max-w-[88%] flex-col gap-1 ${m.mine ? 'self-end items-end' : 'self-start items-start'}`}><p className={`rounded-2xl px-4 py-2.5 text-sm leading-7 [overflow-wrap:anywhere] ${m.mine ? 'rounded-br-sm bg-blue text-on-brand' : 'rounded-bl-sm border border-line bg-white'}`}>{m.text}</p><time className="text-xs text-muted" dateTime={new Date(m.date).toISOString()}>{new Intl.DateTimeFormat('ja-JP', { hour: 'numeric', minute: '2-digit' }).format(m.date)}</time></div>) : <p className="m-auto text-sm text-muted">まだメッセージはありません。ひとこと送ってみませんか？</p>}</div>
}
function MessageForm({ placeholder, onSend }: { placeholder: string; onSend: (text: string) => void }) {
  const [text, setText] = useState('')
  return <form className="flex gap-2 border-t border-line p-3 sm:p-4" onSubmit={e => { e.preventDefault(); if (text.trim()) { onSend(text.trim()); setText('') } }}><input className={field} aria-label={placeholder} placeholder={placeholder} value={text} onChange={e => setText(e.target.value)} maxLength={1000}/><button aria-label="送信" className={`${primary} w-11 shrink-0 px-0`} disabled={!text.trim()}><Icon name="send" size={18}/></button></form>
}
