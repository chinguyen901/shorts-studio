import * as React from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Lightbulb, Search, Flame, Clapperboard, AlertTriangle, Link2, Loader2, ChevronDown } from 'lucide-react'
import { useIdeaRuns, useIdeas, api, type Idea, type IdeaRun } from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Select, Field, Chip } from '@/components/ui/input'
import { EmptyState, Progress, Skeleton } from '@/components/ui/misc'
import { PageHeader, LogButton, CancelButton, JobBadge } from '@/components/shared'
import { useUI } from '@/components/ui-context'
import { IDEA_CATS, IDEA_ERAS, LEVEL_TONE, SCORE_VI } from '@/lib/labels'
import { cn, safeUrl } from '@/lib/utils'

const RISK_LBL = { high: 'Rủi ro cao', warn: 'Cần lưu ý', ok: 'An toàn' } as const

function IdeaCard({ i }: { i: Idea }) {
  const ui = useUI()
  const risk = i.risk && i.risk in RISK_LBL ? i.risk : 'warn'
  function toVideo() {
    const src = (i.sources ?? []).map(s => typeof s === 'string' ? '- ' + s : '- ' + (s.title ? s.title + ': ' : '') + (s.url ?? '')).join('\n')
    const city = i.category === 'incity'
    ui.openCreate({ draft: true, tone: '', length: i.length, series: city ? 'in-city' : '', genre: i.genre,
      topic: `${i.title_en ? 'Title: ' + i.title_en + '\n' : ''}${i.title_vi ?? ''}\n${i.summary_vi ?? ''}\nHook: ${i.hook_en ?? ''}${src ? '\nNguồn:\n' + src : ''}`.trim(),
      themes: (i.worlds ?? []).map(w => String(w).trim().toLowerCase().split(/[\s(,]/)[0]),
      notes: i.risk && i.risk !== 'ok' ? `Rủi ro (${i.risk}): ${i.risk_vi ?? ''} — chỉ dùng sự kiện đã kiểm chứng, tránh suy đoán.` : '' })
  }
  return (
    <Card>
      <CardHeader>
        <div className="min-w-0 flex-1">
          <CardTitle className="text-base">{i.title_en || i.title_vi}</CardTitle>
          {i.title_en && i.title_vi && <CardDescription>{i.title_vi}</CardDescription>}
          <div className="mt-2 flex flex-wrap gap-1.5">
            {(i.era || i.category) && <Badge>{IDEA_ERAS[i.era ?? ''] ?? IDEA_CATS[i.category ?? ''] ?? i.category}</Badge>}
            {i.length && <Badge>~{i.length} giây</Badge>}
            <Badge tone={LEVEL_TONE[risk]}>{RISK_LBL[risk]}</Badge>
          </div>
        </div>
        <div className="text-right">
          <div className={cn('text-2xl font-semibold tabular-nums leading-none', (i.total ?? 0) >= 17 ? 'text-success' : 'text-danger')}>{i.total ?? '–'}<span className="text-sm text-muted-foreground">/25</span></div>
          <div className="mt-1 text-[11px] text-muted-foreground">hợp công thức {i.fit ?? '?'}/10</div>
        </div>
      </CardHeader>
      <CardContent className="grid gap-3.5 text-[13.5px]">
        {i.hook_en && <blockquote className="border-l-2 border-primary pl-3 italic">“{i.hook_en}”</blockquote>}
        {i.summary_vi && <p className="leading-relaxed">{i.summary_vi}</p>}
        {i.score && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
          {Object.entries(SCORE_VI).map(([k, l]) => (
            <div key={k}><div className="mb-1 flex justify-between text-[11px] text-muted-foreground"><span className="truncate">{l}</span><span className="tabular-nums">{i.score![k] ?? '?'}</span></div>
              <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${((i.score![k] ?? 0) / 5) * 100}%` }} /></div></div>))}
        </div>}
        {i.concept_en && <p className="text-[12.5px] text-muted-foreground">Khái niệm: “{i.concept_en}”</p>}
        {i.why_hot_vi && <p className="flex gap-2 text-[12.5px]"><Flame className="mt-0.5 size-3.5 shrink-0 text-primary" /><span>{i.why_hot_vi} {(i.hot_links ?? []).map((u, k) => <a key={k} href={safeUrl(u)} target="_blank" rel="noopener" className="text-primary hover:underline">[{k + 1}]</a>)}</span></p>}
        {i.risk_vi && <p className="flex gap-2 text-[12.5px]"><AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-warning" />{i.risk_vi}</p>}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
          <Link2 className="size-3.5 text-muted-foreground" />
          {(i.sources ?? []).map((s, k) => { const url = typeof s === 'string' ? s : s.url ?? ''; return <a key={k} href={safeUrl(url)} target="_blank" rel="noopener" className="max-w-64 truncate text-primary hover:underline">{typeof s === 'string' ? s : s.title || url}</a> })}
        </div>
        <div><Button size="sm" onClick={toVideo}><Clapperboard />Tạo video từ ý tưởng này</Button></div>
      </CardContent>
    </Card>
  )
}

function RunBody({ cur }: { cur?: IdeaRun }) {
  const done = !!cur && cur.status !== 'running' && cur.status !== 'queued'
  const { data, isLoading } = useIdeas(cur?.id, done)
  if (!cur) return <Card><EmptyState icon={<Lightbulb />} title="Chưa có ý tưởng">Chọn nhóm nội dung rồi bấm “Tìm ngay”.</EmptyState></Card>
  if (!done) return (
    <Card className="p-5">
      <div className="mb-3 flex items-center gap-3"><Loader2 className="size-4 animate-spin text-primary" /><b className="flex-1">{cur.status === 'running' ? 'Claude đang tìm và kiểm chứng…' : 'Đang chờ trong hàng đợi…'}</b><LogButton id={cur.id} /><CancelButton id={cur.id} /></div>
      <Progress indeterminate={cur.status === 'running'} />
    </Card>)
  if (isLoading) return <div className="grid gap-4"><Skeleton className="h-60" /><Skeleton className="h-60" /></div>
  const skipped = (data?.trend_errors ?? []).filter(e => /skipped|failed|error/i.test(e))
  return (
    <div className="grid gap-4">
      {skipped.length > 0 && <div className="rounded-lg border border-info/25 bg-info/[0.06] px-3.5 py-2.5 text-[12.5px] text-muted-foreground">Nguồn bị bỏ qua: {skipped.join(' · ')}</div>}
      {data?.ideas.length ? data.ideas.map((i, n) => <IdeaCard key={n} i={i} />)
        : <Card><EmptyState icon={<AlertTriangle />} title="Không có ý tưởng" action={<LogButton id={cur.id} size="sm" />}>Lượt tìm {cur.status === 'cancelled' ? 'đã bị hủy' : 'không thành công'}.{cur.note && cur.status !== 'cancelled' && <div className="mt-2 text-danger">{cur.note}</div>}</EmptyState></Card>}
    </div>
  )
}

export default function Ideas() {
  const { id } = useParams(); const nav = useNavigate(); const qc = useQueryClient()
  const { data: runs = [], isLoading } = useIdeaRuns()
  const [cats, setCats] = React.useState<string[]>(['incity'])
  const [eras, setEras] = React.useState<string[]>(Object.keys(IDEA_ERAS))
  const [kw, setKw] = React.useState(''); const [n, setN] = React.useState('5'); const [geo, setGeo] = React.useState('US')
  const [busy, setBusy] = React.useState(false)
  const [history, setHistory] = React.useState(false)
  const curId = id ?? runs[0]?.id
  const cur = runs.find(r => r.id === curId)
  const toggle = (l: string[], v: string) => l.includes(v) ? l.filter(x => x !== v) : [...l, v]
  const city = cats.includes('incity')   // fiction: its own search, never mixed with the true-story categories
  const pick = (k: string) => setCats(k === 'incity' ? (city ? [] : ['incity']) : toggle(cats.filter(x => x !== 'incity'), k))

  async function start() {
    if (!cats.length) return toast.error('Chọn ít nhất một nhóm nội dung')
    setBusy(true)
    try { const r = await api<{ id: string }>('ideas', { cats, eras, keyword: kw.trim(), count: +n, geo }); toast.success('Đã đưa vào hàng đợi'); qc.invalidateQueries(); nav('/ideas/' + r.id) }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Tìm ý tưởng" description={city ? 'Claude nghĩ ra các tập In City (hư cấu) và chấm điểm theo công thức kể chuyện.' : 'Claude đọc tin hot (Wikipedia, Google Trends, Reddit), kiểm chứng nguồn và chấm điểm theo công thức kể chuyện.'} />
      <Card className="mb-6">
        <CardContent className="grid gap-4 pt-5">
          <Field label="Nhóm nội dung"><div className="flex flex-wrap gap-2">{Object.entries(IDEA_CATS).map(([k, v]) => <Chip key={k} on={cats.includes(k)} onClick={() => pick(k)}>{v}</Chip>)}</div></Field>
          {cats.includes('worldhistory') && <Field label="Giai đoạn" hint="cho Lịch sử Thế giới"><div className="flex flex-wrap gap-2">{Object.entries(IDEA_ERAS).map(([k, v]) => <Chip key={k} on={eras.includes(k)} onClick={() => setEras(toggle(eras, k))}>{v}</Chip>)}</div></Field>}
          <div className="grid gap-3 sm:grid-cols-[1fr_120px_160px_auto] sm:items-end">
            <Field label="Từ khóa / góc nhìn" hint="tùy chọn"><Input value={kw} onChange={e => setKw(e.target.value)} placeholder="vd: WW2, lừa đảo nổi tiếng, phim sắp chiếu…" /></Field>
            <Field label="Số ý tưởng"><Select value={n} onChange={e => setN(e.target.value)}>{['5', '8', '10'].map(x => <option key={x}>{x}</option>)}</Select></Field>
            <Field label="Google Trends"><Select disabled={city} value={geo} onChange={e => setGeo(e.target.value)}>{[['US', 'Mỹ'], ['GB', 'Anh'], ['VN', 'Việt Nam'], ['IN', 'Ấn Độ'], ['AU', 'Úc'], ['CA', 'Canada']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <Button disabled={busy} onClick={start}><Search />Tìm ngay</Button>
          </div>
          <p className="text-xs text-muted-foreground">Mất khoảng 3–8 phút, dùng gói Claude của bạn.</p>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_300px]">
        <RunBody cur={cur} />
        <Card className="max-lg:order-first lg:sticky lg:top-20">
          <CardHeader className="max-lg:hidden"><CardTitle>Các lượt tìm</CardTitle></CardHeader>
          <button type="button" aria-expanded={history} onClick={() => setHistory(!history)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-[14px] font-semibold cursor-pointer lg:hidden">
            Các lượt tìm<span className="font-normal text-muted-foreground tabular-nums">{runs.length}</span><ChevronDown className={cn('ml-auto size-4 transition-transform', history && 'rotate-180')} />
          </button>
          <div className={cn('max-h-[60vh] overflow-y-auto border-t scrollbar-thin', !history && 'max-lg:hidden')}>
            {isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : runs.length ? runs.map(r => (
              <button key={r.id} onClick={() => { setHistory(false); nav('/ideas/' + r.id) }} className={cn('flex w-full items-start gap-2 border-b px-5 py-3 text-left last:border-0 transition-colors cursor-pointer', r.id === curId ? 'bg-accent' : 'hover:bg-muted/50')}>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-medium tabular-nums">{r.created || r.id}</div>
                  <div className="truncate text-xs text-muted-foreground">{(r.opts.cats ?? []).map(c => IDEA_CATS[c] ?? c).join(', ')}{r.opts.keyword ? ' · ' + r.opts.keyword : ''}</div>
                </div>
                {r.status === 'done' ? <Badge>{r.count} ý</Badge> : <JobBadge s={r.status} />}
              </button>)) : <p className="px-5 py-4 text-[13px] text-muted-foreground">Chưa có lượt nào</p>}
          </div>
        </Card>
      </div>
    </>
  )
}
