import { useEffect, useState } from 'react'
import { demoAccount, SettingIcon } from './Settings'

export const statuses = { CANDIDATE: '選考中', OFFERED: '内定者', EMPLOYEE: '社員' } as const
export type Status = keyof typeof statuses
export const cohortYear = '2027'
export const isCandidateGroup = (id: string) => id.startsWith('candidate-')
export const isCohortGroup = (id: string) => /^\d{4}$/.test(id)
export function allowsGroup(status: Status, id: string) {
  if (isCandidateGroup(id)) return status === 'CANDIDATE'
  if (isCohortGroup(id)) return status !== 'CANDIDATE' && id === cohortYear
  return status === 'EMPLOYEE'
}
export function useAccountState<T>(key: string, initial: T) {
  const storage = `community:activity:v1:${demoAccount}:${key}`
  const [value, set] = useState<T>(() => {
    try { const stored = localStorage.getItem(storage); return stored === null ? initial : JSON.parse(stored) as T } catch { return initial }
  })
  useEffect(() => {
    try { localStorage.setItem(storage, JSON.stringify(value)) }
    catch { window.dispatchEvent(new Event('community-storage-error')) }
  }, [storage, value])
  return [value, set] as const
}

export const candidateGroups = [
  { id: 'candidate-lounge', name: '選考者交流スペース', desc: '最近の発見や、説明会で気になったテーマを、ニックネームで気軽に話そう。', members: 18, latest: '説明会を聞いて、皆さんが気になったことは？', icon: '交' },
  { id: 'candidate-career', name: '就活・キャリア相談', desc: '仕事選びのヒントや、業界研究で感じたことを共有する場所。', members: 12, latest: '仕事を選ぶときの軸、どうやって見つけましたか？', icon: '相' },
  { id: 'candidate-events', name: '説明会・イベント参加者', desc: 'イベントの感想や、次に聞いてみたいことを持ち寄ろう。', members: 16, latest: '次回の座談会で聞いてみたいことを募集中。', icon: '会' },
  { id: 'candidate-news', name: '人事からのお知らせ', desc: '座談会や説明会に関する共通の案内。個別の選考情報は掲載しません。', members: 21, latest: 'オンライン座談会の事前質問を受け付けています。', icon: '知' },
]

export const stories = {
  aoi: { name: '田中 葵', role: 'デザイン部 · プロダクトデザイナー', avatar: 47, title: '人の声から、使いやすさをつくる。', summary: 'インタビューで届く小さな違和感を、チームで形にしていく。プロダクトデザイナー・田中葵さんの一日に密着しました。', image: '/media/employee-story.jpg', alt: '明るいオフィスで笑顔を見せるデザイナー', work: '利用者へのインタビューから、画面設計やプロトタイプの検証まで担当しています。開発チームと週に何度もラフな案を持ち寄ります。', reason: '得意分野に関係なく、利用者の声を直接聞けること。面談で実際の改善事例を話してもらったのが決め手でした。', joy: '以前は迷っていた操作を、利用者が初めてすんなり終えられた瞬間。小さな改善の積み重ねに手応えを感じます。', challenge: '初めての方だけでなく、毎日使う方にも無理のない設定画面を考えています。', hobby: '休日はカメラを持って散歩へ。出会った喫茶店で本を読む時間が好きです。', schedule: [['09:30','利用者の声をチームで確認'], ['11:00','インタビューとメモの整理'], ['14:00','試作品をレビュー'], ['16:30','開発チームと翌日の確認']] },
  ren: { name: '鈴木 蓮', role: 'エンジニアリング部 · Webエンジニア', avatar: 12, title: '小さな改善で、毎日を支える。', summary: '開発の先にいる人を想像する。エンジニアが大切にする、対話とものづくりの話。', image: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1100&q=80', alt: '開発チームがテーブルを囲んで話し合う様子', work: 'Webアプリの機能開発や運用を担当しています。仕様の相談から参加して、曖昧な点を早めに解消します。', reason: '役割を越えて、開発途中のアイデアを相談できる文化に惹かれました。', joy: '手間のかかっていた手順を一つなくせたとき。社内の仲間から直接感想をもらえるのも楽しみです。', challenge: '変更が速く、安心して届けられるようにテストの仕組みを見直しています。', hobby: '休みの日は早起きして近くの山へ。雨なら家で友人とゲームをします。', schedule: [['09:45','チームで進捗共有'], ['10:30','機能実装・テスト'], ['14:00','コードレビュー'], ['16:00','デザイン部と仕様確認']] },
  yui: { name: '高橋 結衣', role: '人事部 · 採用・オンボーディング', avatar: 25, title: '最初の一歩を、ひとりにしない。', summary: '選考から入社まで、安心して質問できる場をつくる人事の仕事。', image: '/media/cafe.jpg', alt: '対話の合間にひと息つけるコーヒーと本', work: '説明会や入社前の案内を担当し、入社後のサポートも行っています。', reason: '一人ひとりの疑問に向き合いながら、採用や入社後の体験を改善できる職場だったからです。', joy: '相談していた相手から、入社後に「聞いておいてよかった」と言ってもらえることです。', challenge: '入社前のよくある質問を整理して、必要な人が迷わずたどり着けるようにしています。', hobby: '休日には映画館へ。旅行先では地元の書店に立ち寄ります。', schedule: [['09:30','問い合わせを確認'], ['11:00','説明会の準備'], ['14:00','社員との面談'], ['16:30','入社前の案内を更新']] },
}
export type Employee = keyof typeof stories
export const isEmployee = (value: string): value is Employee => Object.hasOwn(stories, value)
const employeeIds = Object.keys(stories) as Employee[]
const categories = ['仕事内容', '職場の雰囲気', '入社前の準備', 'キャリア・成長', '休日・趣味', '働き方', 'その他']
type Question = { id: string; body: string; category: string; author: string; state: 'pending' | 'approved' | 'published' | 'rejected'; answer?: string; employee?: Employee; likes?: number }
const startQuestions: Question[] = [
  { id: 'q1', body: 'デザイナーとエンジニアは、どんなふうに一緒に働いていますか？', category: '仕事内容', author: '匿名', state: 'published', answer: '仕様書が完成するのを待たず、ラフな画面を囲んで話すことが多いです。使う人が何をしたいかを最初にそろえておくと、職種が違っても判断しやすくなります。', employee: 'aoi', likes: 12 },
  { id: 'q2', body: '入社までに、何か準備しておくとよいことはありますか？', category: '入社前の準備', author: '匿名', state: 'published', answer: '今のうちにしかできないことも大切に。気になったことはメモして、同期や先輩への質問にしてみてください。', employee: 'yui', likes: 8 },
]
export const useQuestions = () => useAccountState('questions', startQuestions)
const card = 'rounded-2xl border border-line bg-white'
const cta = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-button px-4 text-sm font-extrabold text-on-brand hover:bg-brand-hover disabled:bg-ice disabled:text-muted'
const link = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-bold text-blue hover:border-blue hover:bg-nav'
const field = 'min-h-11 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink'
const eyebrow = 'text-xs font-extrabold tracking-[.17em] text-blue'

function Media({ src, alt, className }: { src: string; alt: string; className: string }) {
  const [failed, setFailed] = useState(false)
  return failed ? <div className={`grid place-items-center bg-ice text-blue ${className}`} role="img" aria-label={alt}><SettingIcon name="image" size={32}/></div> : <img className={`object-cover ${className}`} src={src} alt={alt} onError={() => setFailed(true)}/>
}
function Title({ kicker, title, desc }: { kicker: string; title: string; desc: string }) {
  return <header className="mb-6"><p className={eyebrow}>{kicker}</p><h1 className="mt-2 text-[clamp(1.75rem,4vw,2.25rem)] leading-tight font-extrabold tracking-tight">{title}</h1><p className="mt-2 text-sm leading-7 text-muted">{desc}</p></header>
}
export function JourneyLinks({ status }: { status: Status }) {
  const links = [
    ['stories', 'file', '先輩社員の仕事紹介', '仕事の一日と、休日の過ごし方。'],
    ['questions', 'help', '先輩への質問BOX', '社員の経験や考え方を聞く。'],
    [status === 'CANDIDATE' ? 'community/candidates' : 'community/cohorts', 'person', status === 'CANDIDATE' ? '選考者専用コミュニティ' : '同期コミュニティ', '近い立場の仲間とつながる。'],
  ]
  return <nav aria-label="つながりを広げる" className="mb-6 grid gap-2 sm:grid-cols-3">{links.map(([dest, icon, title, desc]) => <a key={dest} href={`#${dest}`} className={`${card} flex min-h-[76px] items-center gap-3 p-3 hover:border-blue`}><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-ice text-blue"><SettingIcon name={icon} size={18}/></span><span className="min-w-0 flex-1"><b className="block text-sm">{title}</b><span className="mt-0.5 block text-sm leading-snug text-muted">{desc}</span></span><span className="hidden text-blue xl:block"><SettingIcon name="arrow" size={16}/></span></a>)}</nav>
}
export function StoryView({ detail, favorites, onFavorite }: { detail?: string; favorites: Employee[]; onFavorite: (id: Employee) => void }) {
  const id = detail && isEmployee(detail) ? detail : null
  const story = id ? stories[id] : null
  if (id && story) return <div className="mx-auto max-w-5xl">
    <a href="#stories" className={`${link} mb-4`}><SettingIcon name="back" size={16}/>仕事紹介一覧</a>
    <article className={`${card} overflow-hidden`}><Media key={story.image} src={story.image} alt={story.alt} className="aspect-[2] max-h-[420px] w-full object-[center_42%]"/><div className="p-5 sm:p-9"><Title kicker="EMPLOYEE STORIES / INTERVIEW" title={story.title} desc={story.summary}/>
      <div className="flex flex-wrap items-center gap-3 border-y border-line py-4"><Media src={`/media/avatar-${story.avatar}.jpg`} alt="" className="size-12 shrink-0 rounded-full"/><span className="min-w-0 flex-1"><b className="block">{story.name}</b><span className="text-sm text-muted">{story.role}</span></span><a href={`#me/${id}`} className={link}>プロフィール</a><FavoriteButton active={favorites.includes(id)} onClick={() => onFavorite(id)}/></div>
      <div className="mt-7 grid gap-7 md:grid-cols-[minmax(0,1fr)_minmax(235px,.55fr)]"><div className="grid gap-6">{[['どんな仕事をしていますか？', story.work], ['入社を決めた理由', story.reason], ['仕事のやりがい', story.joy], ['今、挑戦していること', story.challenge], ['仕事を離れた休日は', story.hobby]].map(([q, a]) => <section key={q}><h2 className="text-lg font-extrabold">{q}</h2><p className="mt-2 text-sm leading-8 text-muted">{a}</p></section>)}</div><section className="self-start rounded-2xl border border-line bg-canvas p-4 sm:p-5"><p className={eyebrow}>A DAY IN THE LIFE</p><h2 className="mt-2 text-lg font-extrabold">ある一日のスケジュール</h2><ol className="mt-3 divide-y divide-line">{story.schedule.map(([time, item]) => <li key={time} className="flex items-baseline gap-3 py-3 text-sm"><time className="font-extrabold text-blue">{time}</time>{item}</li>)}</ol></section></div>
      {id === 'aoi' && <figure className="mt-7"><Media src="/media/cafe.jpg" alt="窓辺の席に置かれたカフェラテと本" className="aspect-[3] w-full rounded-xl"/><figcaption className="mt-2 text-sm text-muted">散歩で見つけた喫茶店。週末には、本を持って窓際の席へ。</figcaption></figure>}
    </div></article>
  </div>
  const onlyFavorites = detail === 'favorites'
  const visible = onlyFavorites ? employeeIds.filter(person => favorites.includes(person)) : employeeIds
  return <><Title kicker={onlyFavorites ? 'PRIVATE COLLECTION' : 'EMPLOYEE STORIES'} title={onlyFavorites ? 'お気に入りの先輩' : '先輩社員の仕事紹介'} desc={onlyFavorites ? '自分だけに見えるリストです。登録しても相手には通知されません。' : 'どんな一日を過ごし、何を大切に働くのか。先輩の仕事と日常をのぞいてみよう。'}/>
    <a href={onlyFavorites ? '#stories' : '#stories/favorites'} className={`${link} mb-5`}>{onlyFavorites ? '仕事紹介一覧へ' : `お気に入りを開く（${favorites.length}）`} <SettingIcon name="arrow" size={16}/></a>
    <div className="grid gap-5 sm:grid-cols-2">{visible.map((person, i) => { const s = stories[person]; return <article key={person} className={`${card} overflow-hidden ${!onlyFavorites && i === 0 ? 'sm:col-span-2 sm:grid sm:grid-cols-[1.4fr_1fr]' : ''}`}><a href={`#stories/${person}`} aria-label={`${s.name}のインタビューを読む`} className="block"><Media src={s.image} alt={s.alt} className={`w-full ${!onlyFavorites && i === 0 ? 'h-60 sm:h-full sm:min-h-80' : 'h-44'}`}/></a><div className="flex flex-col justify-center p-5 sm:p-7"><p className={eyebrow}>INTERVIEW / 0{employeeIds.indexOf(person) + 1}</p><h2 className={`mt-2 leading-snug font-extrabold ${!onlyFavorites && i === 0 ? 'text-2xl sm:text-3xl' : 'text-xl'}`}><a href={`#stories/${person}`} className="hover:text-blue">{s.title}</a></h2><p className="mt-2 text-sm leading-7 text-muted">{s.summary}</p><a href={`#me/${person}`} className="mt-3 flex min-h-11 w-fit items-center gap-2 text-sm font-bold hover:text-blue"><Media src={`/media/avatar-${s.avatar}.jpg`} alt="" className="size-8 rounded-full"/>{s.name}</a><div className="mt-3 flex flex-wrap gap-2"><a href={`#stories/${person}`} className={cta}>記事を読む <SettingIcon name="arrow" size={16}/></a><FavoriteButton active={favorites.includes(person)} onClick={() => onFavorite(person)}/></div></div></article> })}</div>
    {!visible.length && <p className={`${card} p-6 text-sm leading-7 text-muted`}>まだお気に入りはありません。仕事紹介の記事やプロフィールから、気になる先輩を保存できます。</p>}
  </>
}
export function FavoriteButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`${link} aria-pressed:border-blue aria-pressed:bg-nav`}><SettingIcon name={active ? 'check' : 'spark'} size={16}/>{active ? 'お気に入り登録済み' : 'お気に入りに追加'}</button>
}

type SharedQuestions = { questions: Question[]; update: (change: (old: Question[]) => Question[]) => void }
export function QuestionBox({ questions, update, name }: SharedQuestions & { name: string }) {
  const [body, setBody] = useState('')
  const [category, setCategory] = useState(categories[0])
  const [anonymous, setAnonymous] = useState(true)
  const [filter, setFilter] = useState('すべて')
  const [liked, setLiked] = useAccountState<string[]>('question-likes', [])
  const [message, setMessage] = useState('')
  return <><Title kicker="QUESTION BOX" title="先輩への質問BOX" desc="AIではなく、働く先輩の経験を聞く場所。質問は確認を経て、回答とともに掲載されます。"/>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_365px]"><div className="grid gap-4">
      <section className={`${card} p-4 sm:p-5`}><label className="grid gap-2 text-sm font-extrabold sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">回答一覧を絞り込む<select className={field} value={filter} onChange={e => setFilter(e.target.value)}>{['すべて', ...categories].map(value => <option key={value}>{value}</option>)}</select></label></section>
      {questions.filter(q => q.state === 'published' && (filter === 'すべて' || q.category === filter)).map(q => <article key={q.id} className={`${card} p-5`}><p className={eyebrow}>{q.category}</p><h2 className="mt-2 text-lg leading-relaxed font-extrabold [overflow-wrap:anywhere]">{q.body}</h2><p className="mt-2 text-sm text-muted">質問者：{q.author}</p><div className="mt-4 rounded-xl bg-canvas p-4">{q.employee && <a href={`#me/${q.employee}`} className="flex min-h-11 w-fit items-center gap-2 text-sm font-bold text-blue"><Media src={`/media/avatar-${stories[q.employee].avatar}.jpg`} alt="" className="size-8 rounded-full"/>{stories[q.employee].name}の回答</a>}<p className="mt-1 whitespace-pre-wrap text-sm leading-7 [overflow-wrap:anywhere]">{q.answer}</p></div><button className={`${link} mt-3 aria-pressed:bg-nav`} aria-pressed={liked.includes(q.id)} onClick={() => setLiked(old => old.includes(q.id) ? old.filter(id => id !== q.id) : [...old, q.id])}>参考になった · {(q.likes ?? 0) + Number(liked.includes(q.id))}</button></article>)}
      {!questions.some(q => q.state === 'published' && (filter === 'すべて' || q.category === filter)) && <p className={`${card} p-5 text-sm text-muted`}>このカテゴリでは、まだ公開された回答がありません。</p>}
    </div><aside className="grid gap-4 max-xl:order-first"><form className={`${card} grid gap-3 p-5`} onSubmit={e => { e.preventDefault(); if (!body.trim()) return; update(old => [{ id: crypto.randomUUID(), body: body.trim(), category, author: anonymous ? '匿名' : name, state: 'pending' }, ...old]); setBody(''); setMessage('受け付けました。確認・回答の前は公開されません。') }}><h2 className="text-lg font-extrabold">質問を書く</h2><label className="grid gap-1 text-sm font-bold">カテゴリ<select className={field} value={category} onChange={e => setCategory(e.target.value)}>{categories.map(value => <option key={value}>{value}</option>)}</select></label><label className="grid gap-1 text-sm font-bold">質問の内容<textarea className={`${field} min-h-28 resize-y`} required maxLength={600} value={body} onChange={e => { setBody(e.target.value); setMessage('') }}/></label>
      <fieldset><legend className="text-sm font-bold">表示名</legend><div className="flex flex-wrap gap-2">{[true, false].map(value => <label key={String(value)} className={`${link} cursor-pointer ${anonymous === value ? 'bg-nav' : ''}`}><input className="accent-blue" type="radio" name="question-author" checked={anonymous === value} onChange={() => setAnonymous(value)}/>{value ? '匿名' : '記名'}</label>)}</div></fieldset><p className="text-sm leading-6 text-muted">{anonymous ? '名前は掲載されません。' : `掲載時の表示名：${name}。自分の名前の公開に同意する場合のみ選んでください。`} 連絡先や個別の選考情報は入力しないでください。送信はこのデモ内のみです。</p><button className={cta} disabled={!body.trim()}>質問を送信</button>{message && <p role="status" className="rounded-lg bg-nav p-3 text-sm leading-6 text-blue">{message}</p>}</form>
      <section className={`${card} p-5`}><h2 className="text-lg font-extrabold">よくある質問</h2><details className="mt-2 border-b border-line"><summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">すぐに公開されますか？</summary><p className="pb-3 text-sm leading-6 text-muted">いいえ。担当者が内容を確認し、社員が回答してから掲載します。</p></details><details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-bold">個別の選考について聞けますか？</summary><p className="text-sm leading-6 text-muted">この場所では、仕事や職場についての共通の質問を扱います。</p></details></section>
    </aside></div>
  </>
}
export function JourneyAdmin({ status, onStatus, questions, update }: SharedQuestions & { status: Status; onStatus: (value: Status) => void }) {
  const [next, setNext] = useState(status)
  const review = questions.filter(q => q.state === 'pending' || q.state === 'approved')
  return <><a href="#settings/account" className={`${link} mb-4`}><SettingIcon name="back" size={16}/>アカウント設定</a><Title kicker="WORKFLOW DEMO" title="人事・掲載確認の操作デモ" desc="この画面は本番の管理機能ではありません。認証や管理者権限を使わず、このブラウザだけで操作を試せます。"/>
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(250px,.7fr)_minmax(0,1fr)]"><form className={`${card} grid gap-3 p-5`} onSubmit={e => { e.preventDefault(); onStatus(next) }}><h2 className="text-lg font-extrabold">同じアカウントで次のステージへ</h2><p className="text-sm leading-6 text-muted">現在：{statuses[status]}（{status}）／ 2027年同期。ステータスを変えてもアカウント、参加履歴、保存した内容は引き継がれます。</p><label className="grid gap-2 text-sm font-bold">変更後のステータス<select className={field} value={next} onChange={e => setNext(e.target.value as Status)}>{Object.entries(statuses).map(([key, value]) => <option key={key} value={key}>{key} · {value}</option>)}</select></label><button className={cta} disabled={status === next}>ステータスを更新</button><a href="#community" className={link}>利用できるコミュニティを見る</a></form>
    <section className={`${card} divide-y divide-line p-5`}><h2 className="pb-3 text-lg font-extrabold">質問の確認待ち · {review.length}件</h2>{review.length === 0 && <p className="pt-3 text-sm text-muted">確認待ちの質問はありません。質問BOXで送信して試せます。</p>}{review.map(q => <article key={q.id} className="py-4"><p className={eyebrow}>{q.state === 'pending' ? '内容確認待ち' : '回答待ち'} / {q.category}</p><p className="mt-2 text-sm leading-6 [overflow-wrap:anywhere]">{q.body}</p><div className="mt-3 flex flex-wrap gap-2">{q.state === 'pending' && <button className={cta} onClick={() => update(old => old.map(item => item.id === q.id ? { ...item, state: 'approved' } : item))}>内容を承認</button>}<button className={link} onClick={() => update(old => old.map(item => item.id === q.id ? { ...item, state: 'rejected' } : item))}>掲載しない</button></div>
    {q.state === 'approved' && <form className="mt-3 grid gap-2" onSubmit={e => { e.preventDefault(); const form = new FormData(e.currentTarget); const answer = String(form.get('answer')).trim(); const employee = String(form.get('employee')); if (answer && isEmployee(employee)) update(old => old.map(item => item.id === q.id ? { ...item, answer, employee, state: 'published' } : item)) }}><label className="grid gap-1 text-sm font-bold">回答者<select className={field} name="employee">{employeeIds.map(person => <option key={person} value={person}>{stories[person].name}</option>)}</select></label><label className="grid gap-1 text-sm font-bold">回答<textarea name="answer" required maxLength={1000} className={`${field} min-h-24`}/></label><button className={cta}>回答を掲載</button></form>}</article>)}</section></div>
  </>
}
