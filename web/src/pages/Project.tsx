import * as React from 'react'
import { useNavigate, useParams, Link } from 'react-router-dom'
import { toast } from 'sonner'
import {
  PlayCircle, LayoutGrid, ShieldAlert, Send, FileText, History, Check, CheckCircle2, XCircle, Download, RotateCcw, Play, Wand2,
  RefreshCw, Copy, AlertTriangle, ArrowLeft, ImageOff, Maximize2, Bot, Cpu, Lightbulb, ChevronLeft, ChevronRight,
} from 'lucide-react'
import { useProject, useRisk, useAction, fileUrl, downloadUrl, type ProjectFull, type Pitch, type RiskItem, type BoardShot } from '@/lib/api'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea, Input, Select, Check as CheckBox, Field } from '@/components/ui/input'
import { Skeleton, EmptyState, KV, Stat, Table, Tip } from '@/components/ui/misc'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogBody, DialogFooter, DialogDescription } from '@/components/ui/dialog'
import { ActiveJob, StatusBadge, JobBadge, LogButton, ZoomDialog } from '@/components/shared'
import { useUI } from '@/components/ui-context'
import { Stepper } from '@/components/Steps'
import { KIND, LEVEL, LEVEL_TONE, SCORE_VI, SIZE_VI } from '@/lib/labels'
import { cn, fmtDur, safeUrl } from '@/lib/utils'

const TABS = ['pitch', 'video', 'board', 'risk', 'publish', 'script', 'activity'] as const
type Tab = (typeof TABS)[number]

export default function Project() {
  const { slug, tab: t } = useParams()
  const nav = useNavigate()
  const { data: P, error, isLoading } = useProject(slug)
  const { data: risk = [] } = useRisk(slug)

  if (isLoading) return <div className="grid gap-4"><Skeleton className="h-9 w-80" /><Skeleton className="h-10 w-full" /><div className="grid gap-6 md:grid-cols-[360px_1fr]"><Skeleton className="aspect-[9/16]" /><Skeleton className="h-96" /></div></div>
  if (error || !P) return <Card><EmptyState icon={<ImageOff />} title="Không tìm thấy dự án" action={<Button variant="outline" asChild><Link to="/"><ArrowLeft />Về danh sách</Link></Button>} /></Card>

  const hasPitch = !!P.pitches?.length && !P.script   // proposals to read, until the video is built
  const asked: Tab | null = (TABS as readonly string[]).includes(t ?? '') ? (t as Tab) : null
  const tab: Tab = asked && (asked !== 'pitch' || hasPitch) ? asked : P.status === 'pitch' ? 'pitch' : 'video'
  const open = risk.filter(r => !r.ack)
  const high = open.filter(r => r.level === 'high').length, warn = open.filter(r => r.level === 'warn').length
  const failedChecks = P.checks ? P.checks.rows.filter(r => !r.passed).length : 0

  return (
    <>
      <div className="mb-5 flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight">{P.title}</h1>
            <StatusBadge s={P.status} />
            {P.retired && <Badge tone="neutral">Bản cũ · chỉ xem</Badge>}
          </div>
          <p className="mt-1 break-words text-[13px] text-muted-foreground">
            Tạo {P.created || '—'} · cập nhật {P.updated}
          </p>
        </div>
      </div>
      {!P.retired && <Card className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3.5 sm:px-5">
        <div className="min-w-0 flex-1 basis-72"><Stepper s={P.status} hasScript={!!P.script} /></div>
        <NextAction P={P} go={v => nav(`/p/${slug}/${v}`, { replace: true })} />
      </Card>}
      <ActiveJob jobs={P.jobs} />
      <Tabs value={tab} onValueChange={v => nav(`/p/${slug}/${v}`, { replace: true })}>
        <TabsList className="mb-6 max-sm:w-full">
          {hasPitch && <TabsTrigger value="pitch"><Lightbulb />Duyệt kịch bản</TabsTrigger>}
          <TabsTrigger value="video"><PlayCircle />Video & duyệt</TabsTrigger>
          <TabsTrigger value="risk"><ShieldAlert />Rủi ro{high ? <Badge tone="danger" className="px-1.5 py-0">{high}</Badge> : warn ? <Badge tone="warning" className="px-1.5 py-0">{warn}</Badge> : null}</TabsTrigger>
          <TabsTrigger value="publish"><Send />Đăng tải</TabsTrigger>
          <TabsTrigger value="script"><FileText />Kịch bản & nguồn</TabsTrigger>
          <TabsTrigger value="board"><LayoutGrid />Cảnh quay{failedChecks > 0 && <Badge tone="warning" className="px-1.5 py-0">{failedChecks}</Badge>}</TabsTrigger>
          <TabsTrigger value="activity"><History />Lịch sử</TabsTrigger>
        </TabsList>
        <TabsContent value="pitch"><PitchTab P={P} /></TabsContent>
        <TabsContent value="video"><VideoTab P={P} high={high} /></TabsContent>
        <TabsContent value="board"><BoardTab P={P} /></TabsContent>
        <TabsContent value="risk"><RiskTab P={P} risk={risk} /></TabsContent>
        <TabsContent value="publish"><PublishTab P={P} /></TabsContent>
        <TabsContent value="script"><ScriptTab P={P} /></TabsContent>
        <TabsContent value="activity"><ActivityTab P={P} /></TabsContent>
      </Tabs>
    </>
  )
}

/** The one thing to do now, next to the steps. */
function NextAction({ P, go }: { P: ProjectFull; go: (tab: Tab) => void }) {
  const act = useAction()
  const s = P.status
  if (s === 'pitch') return <Button onClick={() => go('pitch')}><Lightbulb />Đọc và duyệt kịch bản</Button>
  if (s === 'review') return <Button onClick={() => go('video')}><PlayCircle />Xem và duyệt video</Button>
  if (s === 'changes') return <Button onClick={() => go('video')}><Wand2 />Xem góp ý</Button>
  if (s === 'approved') return <Button variant="success" onClick={() => go('publish')}><Send />Chuẩn bị đăng</Button>
  if (s === 'failed') return <Button variant="outline" onClick={() => go('activity')}><AlertTriangle />Xem lỗi</Button>
  if (s === 'draft' && P.script) return <Button disabled={act.isPending} onClick={() => act.mutate({ path: `projects/${P.slug}/render`, body: { draft: false }, ok: 'Đã đưa vào hàng đợi render' })}><Play />Render video</Button>
  return <span className="text-[13px] text-muted-foreground">Đang xử lý, bạn chưa cần làm gì</span>
}

// ---------------------------------------------------------------- script proposals
function PitchTab({ P }: { P: ProjectFull }) {
  const act = useAction()
  const [note, setNote] = React.useState('')
  const working = P.status === 'writing' || act.isPending
  return (
    <div className="grid gap-6">
      <div className={cn('grid grid-cols-1 items-start gap-6', (P.pitches?.length ?? 0) > 1 && 'xl:grid-cols-2')}>
        {P.pitches?.map((x, i) => <PitchCard key={i + x.script} slug={P.slug} index={i} pitch={x} working={working} />)}
      </div>
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Chưa ưng?</CardTitle><CardDescription>Ghi điều muốn đổi, Claude đề xuất lại. Kịch bản hiện tại được giữ đến khi có bản mới.</CardDescription></div></CardHeader>
        <CardContent className="grid gap-3">
          <Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="VD: hook chưa đủ tò mò; kể từ góc nhìn của người thợ; bớt số liệu…" />
          <div><Button variant="outline" disabled={working}
            onClick={() => act.mutate({ path: `projects/${P.slug}/repitch`, body: { note }, ok: 'Claude đang đề xuất lại' }, { onSuccess: () => setNote('') })}><RefreshCw />Đề xuất lại</Button></div>
        </CardContent>
      </Card>
    </div>
  )
}

function PitchCard({ slug, index, pitch: x, working }: { slug: string; index: number; pitch: Pitch; working: boolean }) {
  const act = useAction()
  const [script, setScript] = React.useState(x.script)
  const words = script.replace(/\{\{\s*\w+\s*(\|\s*\w+\s*)?:|\}\}|\[\[[^\]]*\]\]/g, ' ').split(/\s+/).filter(Boolean).length
  const silence = [...script.matchAll(/\[\[\s*hold\s+([\d.]+)\s*\]\]/g)].reduce((s, m) => s + Number(m[1]), 0)
  return (
    <Card>
      <CardHeader>
        <div className="min-w-0 flex-1"><CardTitle>{x.title}</CardTitle>{x.hook && <CardDescription>“{x.hook}”</CardDescription>}</div>
        {x.total != null && <Badge tone={x.total >= 17 ? 'success' : 'danger'}>{x.total}/25</Badge>}
        {x.ref && (x.ref.own ? <Badge>Video của bạn / được phép</Badge>
          : x.ref.overlap == null ? <Badge tone="warning">Bản gốc khác tiếng Anh: không đo được độ trùng</Badge>
          : <Badge tone={x.ref.overlap >= 10 ? 'danger' : 'success'}>Trùng câu chữ bản gốc: {x.ref.overlap}%</Badge>)}
        {x.risk && <Badge tone={LEVEL_TONE[x.risk] ?? 'neutral'}>Rủi ro: {LEVEL[x.risk] ?? x.risk}</Badge>}
      </CardHeader>
      <CardContent className="grid gap-4">
        {x.score && <div className="flex flex-wrap gap-1.5">{Object.entries(x.score).map(([k, v]) => <Badge key={k}>{SCORE_VI[k] ?? k} {v}</Badge>)}</div>}
        <Field label="Lời đọc (tiếng Anh)" hint={`${words} từ${silence ? ` · ${silence} giây lặng` : ''} · sửa trực tiếp được · {{g1: …}} là lời nhân vật (|sad là giọng buồn), [[hold 2]] là lặng 2 giây: giữ nguyên ký hiệu`}>
          <Textarea className="min-h-64" value={script} onChange={e => setScript(e.target.value)} />
        </Field>
        {script !== x.script && <p className="text-xs text-muted-foreground">Bạn đã sửa lời: bản dịch bên dưới không tự cập nhật, và số liệu mới sửa chưa được kiểm chứng.</p>}
        {x.script_vi && <details className="text-[13px]" open><summary className="cursor-pointer font-medium">Bản dịch</summary><p className="mt-2 whitespace-pre-wrap leading-relaxed text-muted-foreground">{x.script_vi}</p></details>}
        {!!x.visuals?.length && <div className="text-[13px]"><div className="font-medium">Hình ảnh</div><ol className="mt-1.5 list-decimal pl-5 text-muted-foreground">{x.visuals.map((v, k) => <li key={k}>{v}</li>)}</ol></div>}
        {!!x.sources?.length && <div className="text-[13px]"><div className="font-medium">Nguồn</div><ul className="mt-1.5 grid gap-1 break-words text-muted-foreground">
          {x.sources.map((s, k) => { const o = typeof s === 'string' ? { url: s, title: s, fact: undefined } : s; const url = safeUrl(o.url ?? '')
            return <li key={k}>{url ? <a href={url} target="_blank" rel="noopener" className="text-primary hover:underline">{o.title || o.url}</a> : (o.title || o.url)}{o.fact ? `: ${o.fact}` : ''}</li> })}
        </ul></div>}
        {x.risk_vi && <p className="text-[12.5px] text-muted-foreground">{x.risk_vi}</p>}
        <div><Button className="max-sm:w-full" disabled={working || !script.trim()}
          onClick={() => act.mutate({ path: `projects/${slug}/pick`, body: { index, script }, ok: 'Đã duyệt: Claude bắt đầu dựng video' })}><Check />Duyệt và dựng video</Button></div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------- video & review
function VideoTab({ P, high }: { P: ProjectFull; high: number }) {
  const act = useAction(); const ui = useUI()
  const vs = P.versions
  const [sel, setSel] = React.useState<number | null>(null)
  const [lang, setLang] = React.useState<'en' | 'vi'>('en')
  const cur = vs.find(v => v.v === sel) ?? vs[vs.length - 1]
  const latest = !!cur && cur.v === vs[vs.length - 1].v
  const [note, setNote] = React.useState('')
  const [auto, setAuto] = React.useState(true)
  const showVi = !!cur?.vi && (lang === 'vi' || cur.only === 'vi')   // a Vietnamese-only video always shows as Vietnamese
  const shown = showVi ? cur!.vi! : cur
  const t = (showVi ? cur?.vi?.probe : cur?.probe) ?? {}
  const canEdit = !!P.script && !P.retired
  const onWeb = (n: number | null) => vs.some(v => v.v === n && v.cloud !== false)   // the web keeps only the newest videos
  const lastJob = P.jobs[P.jobs.length - 1]

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(280px,380px)_1fr]">
      <div className="min-w-0">
        {cur && cur.cloud === false ? (
          <Card className="overflow-hidden">
            <img src={fileUrl(P.slug, cur.thumb)} alt="" className="mx-auto max-h-[50dvh] rounded-t-lg object-contain" />
            <CardContent className="pt-4 text-[13px] text-muted-foreground">Video v{cur.v} chỉ còn trên máy: web giữ 5 video mới nhất. Bấm render lại nếu cần xem ở đây.</CardContent>
          </Card>
        ) : cur ? (
          <>
            <div className="mb-2 flex items-center gap-2 text-[13px]">
              {(['en', 'vi'] as const).map(l => (
                <button key={l} disabled={(l === 'vi' && !cur.vi) || (l === 'en' && cur.only === 'vi')} onClick={() => setLang(l)}
                  className={cn('rounded-md border px-3 py-1 font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-40', (showVi ? 'vi' : 'en') === l ? 'border-primary bg-primary/[0.08] text-primary' : 'hover:bg-accent')}>
                  {l === 'en' ? 'Tiếng Anh (US)' : 'Tiếng Việt'}</button>))}
              {(cur.only || cur.vi_skipped) && <span className="text-xs text-muted-foreground">{cur.only === 'vi' ? 'video cũ, chỉ có bản Việt' : cur.only === 'en' ? 'video cũ, chưa có bản Việt' : 'chưa có bản Việt'}</span>}
              {(cur.only || cur.vi_skipped) && latest && canEdit && <Button size="xs" variant="outline" disabled={act.isPending}
                onClick={() => act.mutate({ path: `projects/${P.slug}/revise`, body: { note: cur.only === 'vi'
                  ? 'Video này đang chỉ có bản tiếng Việt. Viết bản tiếng Anh làm kịch bản chính (script, cards, voice Chatterbox) từ đúng câu chuyện này, và đưa lời tiếng Việt hiện tại vào khối "vi" của spec.json để render ra cả final_en.mp4 và final_vi.mp4. Giữ nguyên cảnh.'
                  : 'Thêm khối "vi" vào spec.json (bản tiếng Việt dịch từ kịch bản hiện tại, giọng VieNeu) để render ra cả final_en.mp4 và final_vi.mp4. Giữ nguyên cảnh và bản tiếng Anh.' }, ok: 'Claude đang làm bản còn thiếu rồi render lại' })}>Tạo bản còn thiếu</Button>}
              {shown && <a className="ml-auto text-xs text-primary underline" href={downloadUrl(P.slug, shown.file)} download={`${P.slug}-v${cur.v}-${showVi ? 'vi' : 'en'}.mp4`}>Tải {showVi ? 'final_vi' : 'final_en'}</a>}
            </div>
            <video key={shown!.file} controls playsInline preload="metadata" src={fileUrl(P.slug, shown!.file)} poster={fileUrl(P.slug, shown!.thumb)}
              className="aspect-[9/16] w-full rounded-xl bg-black shadow-lg max-lg:max-h-[68dvh]" />
            <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-thin">
              {vs.map(v => (
                <button key={v.v} onClick={() => setSel(v.v)} className={cn('w-16 shrink-0 rounded-lg border p-1 text-center text-[11px] transition-all cursor-pointer', v.v === cur.v ? 'border-primary ring-2 ring-primary/25' : 'hover:border-foreground/30')}>
                  <img src={fileUrl(P.slug, v.thumb)} alt="" className="aspect-[3/4] w-full rounded object-cover" />
                  <div className="mt-1 font-medium">v{v.v}{P.approved_version === v.v && <Check className="ml-0.5 inline size-3 text-success" />}</div>
                  {v.draft && <div className="text-muted-foreground">nháp</div>}
                </button>))}
            </div>
          </>
        ) : (
          <Card className="grid aspect-[9/16] place-items-center">
            {P.status === 'failed' && !P.script ? (
              <EmptyState icon={<AlertTriangle />} title="Claude chưa viết được kịch bản"
                action={<div className="flex gap-2"><Button onClick={() => act.mutate({ path: `projects/${P.slug}/retry`, ok: 'Đã đưa vào hàng đợi' })}><RotateCcw />Thử lại</Button>{lastJob && <LogButton id={lastJob.id} size="sm" />}</div>}>
                Thường do chưa cài Claude Code hoặc ffmpeg. Xem <button className="text-primary underline cursor-pointer" onClick={ui.openSetup}>hướng dẫn cài đặt</button>.
              </EmptyState>
            ) : P.stills.length ? (
              <div className="p-4 text-center"><div className="grid grid-cols-3 gap-2">{P.stills.slice(0, 6).map(s => <img key={s} src={fileUrl(P.slug, s)} alt="" className="aspect-[9/16] rounded object-cover" />)}</div>
                <p className="mt-3 text-[13px] text-muted-foreground">Ảnh thử từng cảnh, video chưa render</p></div>
            ) : <EmptyState icon={<PlayCircle />} title="Chưa có video">Video xuất hiện ở đây sau khi render.</EmptyState>}
          </Card>
        )}
      </div>
      <div className="grid gap-5">
        <Card>
          <CardHeader><div className="flex-1"><CardTitle>Duyệt video {cur && `v${cur.v}`}</CardTitle><CardDescription>Chỉ duyệt được bản mới nhất, khi không còn rủi ro cao.</CardDescription></div></CardHeader>
          <CardContent className="grid gap-4">
            {cur && <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Thời lượng" value={t.duration ? `${t.duration.toFixed(1)} s` : '—'} tone={t.duration && t.duration > 71 ? 'text-danger' : ''} />
              <Stat label="Khung hình" value={t.w ? `${t.w}×${t.h}` : '—'} />
              <Stat label="Âm lượng" value={t.lufs != null ? `${t.lufs.toFixed(1)}` : '—'} hint="LUFS (nên ≈ -14)" />
              <Stat label="Giọng" value={<span className="text-base">{cur.draft ? 'Kokoro (nháp)' : P.voice?.provider || 'chatterbox'}</span>} hint={`${cur.created}${cur.secs ? ` · ${fmtDur(cur.secs)}` : ''}`} />
            </div>}
            {P.approved_version && <div className="flex items-center gap-3 rounded-lg border border-success/30 bg-success/[0.07] px-3.5 py-2.5 text-[13px]">
              <CheckCircle2 className="size-4 text-success" />Bản đã duyệt: v{P.approved_version}<div className="flex-1" />
              {onWeb(P.approved_version) && <Button size="xs" variant="outline" asChild><a href={downloadUrl(P.slug, `versions/v${P.approved_version}.mp4`)} download={`${P.slug}-v${P.approved_version}.mp4`}><Download />Tải video</a></Button>}
            </div>}
            {high > 0 && <div className="flex items-center gap-2.5 rounded-lg border border-danger/30 bg-danger/[0.07] px-3.5 py-2.5 text-[13px] text-danger"><AlertTriangle className="size-4" />Còn {high} rủi ro cao chưa xử lý: xem tab Rủi ro trước khi duyệt.</div>}
            <div className="flex items-center gap-3">
              <Button className="max-sm:flex-1" variant="success" disabled={!cur || !latest || high > 0 || P.approved_version === cur?.v || act.isPending}
                onClick={() => act.mutate({ path: `projects/${P.slug}/approve`, ok: 'Đã duyệt' })}><Check />Duyệt bản này</Button>
              {!latest && cur && <span className="text-xs text-muted-foreground">Đang xem bản cũ</span>}
            </div>
          </CardContent>
        </Card>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader><div><CardTitle>Yêu cầu sửa</CardTitle><CardDescription>Claude sửa theo góp ý rồi dựng lại ảnh cảnh.</CardDescription></div></CardHeader>
            <CardContent className="grid gap-3">
              <Textarea value={note} onChange={e => setNote(e.target.value)} placeholder="VD: Cảnh 2 quá tối; câu mở đầu gây tò mò hơn; thị trưởng nên đeo kính…" />
              <CheckBox checked={auto} onChange={setAuto}>Tự render lại sau khi Claude sửa xong</CheckBox>
              <div><Button className="max-sm:w-full" disabled={!canEdit || !note.trim() || act.isPending}
                onClick={() => act.mutate({ path: `projects/${P.slug}/revise`, body: { note, autoRender: auto }, ok: 'Đã gửi góp ý cho Claude' }, { onSuccess: () => setNote('') })}><Wand2 />Gửi cho Claude sửa</Button></div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader><div><CardTitle>Render</CardTitle><CardDescription>{P.retired ? 'Engine đã gỡ: chỉ xem và tải các bản đã render.' : 'Giọng chỉ tạo lại khi kịch bản đổi; đổi hình thì dùng lại giọng cũ.'}</CardDescription></div></CardHeader>
            <CardContent className="flex flex-wrap gap-2">
              <Button variant="outline" className="max-sm:flex-1" disabled={!canEdit} onClick={() => act.mutate({ path: `projects/${P.slug}/render`, body: { draft: false }, ok: 'Đã đưa vào hàng đợi render' })}><Play />Bản đầy đủ</Button>
              <Button variant="outline" className="max-sm:flex-1" disabled={!canEdit} onClick={() => act.mutate({ path: `projects/${P.slug}/render`, body: { draft: true }, ok: 'Đã đưa vào hàng đợi render' })}><Cpu />Nháp (Kokoro)</Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- board
const SIZE_COLOR: Record<string, string> = {
  close: 'bg-orange-500', detail: 'bg-violet-500', pov: 'bg-fuchsia-500', ots: 'bg-sky-600', medium: 'bg-sky-400', two: 'bg-cyan-500', full: 'bg-emerald-500', wide: 'bg-emerald-700',
}

function Timeline({ shots, bad }: { shots: BoardShot[]; bad: Set<string> }) {
  const end = Math.max(...shots.map(s => s.t1), 1)
  const sizes = [...new Set(shots.map(s => s.size || '?'))]
  const [at, setAt] = React.useState<number | null>(null)
  const sel = at == null ? undefined : shots[at]
  const info = (s: BoardShot) => <>Cảnh {s.id} · {SIZE_VI[s.size ?? ''] ?? s.size} · {s.angle} · {(s.t1 - s.t0).toFixed(1)} s<br />{s.world} · {s.people ?? 0} người · {s.objects ?? 0} đồ vật</>
  return (
    <div>
      <div className="flex h-12 w-full overflow-hidden rounded-lg border">
        {shots.map((s, i) => (
          <Tip key={s.id} content={<span>{info(s)}</span>}>
            <button type="button" aria-label={`Cảnh ${s.id}`} aria-pressed={at === i} onClick={() => setAt(at === i ? null : i)} style={{ width: `${((s.t1 - s.t0) / end) * 100}%` }}
              className={cn('relative grid min-w-[3px] cursor-pointer place-items-center border-r border-card text-[10px] font-semibold text-white/95 last:border-0', SIZE_COLOR[s.size ?? ''] ?? 'bg-muted-foreground/50')}>
              {(s.t1 - s.t0) / end > 0.025 && s.id}
              {at === i && <span className="absolute inset-0 ring-2 ring-inset ring-white" />}
              {bad.has(s.id) && <span className="absolute right-0.5 top-0.5 size-1.5 rounded-full bg-danger ring-1 ring-white" />}
            </button>
          </Tip>))}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground tabular-nums"><span>0 s</span><span>{(end / 2).toFixed(0)} s</span><span>{end.toFixed(1)} s</span></div>
      {sel ? <div className="mt-2 flex items-center gap-2 rounded-lg border bg-muted/40 p-2 text-[12.5px]">
        <Button variant="outline" size="icon-sm" aria-label="Cảnh trước" disabled={!at} onClick={() => setAt(at! - 1)}><ChevronLeft /></Button>
        <div className="min-w-0 flex-1 text-center">{info(sel)}{bad.has(sel.id) && <span className="text-danger"> · có lỗi</span>}</div>
        <Button variant="outline" size="icon-sm" aria-label="Cảnh sau" disabled={at === shots.length - 1} onClick={() => setAt(at! + 1)}><ChevronRight /></Button>
      </div> : <div className="mt-2 hidden text-[12px] text-muted-foreground pointer-coarse:block">Chạm một khối để xem thông tin cảnh.</div>}
      <div className="mt-2 flex flex-wrap gap-3 text-[11.5px] text-muted-foreground">
        {sizes.map(z => <span key={z} className="flex items-center gap-1.5"><span className={cn('size-2.5 rounded-sm', SIZE_COLOR[z] ?? 'bg-muted-foreground/50')} />{SIZE_VI[z] ?? z}</span>)}
        <span className="flex items-center gap-1.5"><span className="size-2 rounded-full bg-danger" />có lỗi</span>
      </div>
    </div>
  )
}

function SaveSetCard({ P }: { P: ProjectFull }) {
  const action = useAction()
  const sets = P.sets ?? []
  const [theme, setTheme] = React.useState('')
  const [name, setName] = React.useState('')
  const [about, setAbout] = React.useState('')
  const chosen = sets.includes(theme) ? theme : sets[0]
  return (
    <Card>
      <CardHeader><div><CardTitle>Lưu bối cảnh vào thư viện</CardTitle><CardDescription>Video này có bối cảnh dựng riêng. Ưng thì lưu lại, lần sau Claude dùng lại mà không phải viết mới.</CardDescription></div></CardHeader>
      <CardContent>
        <form className="grid gap-3 sm:grid-cols-[180px_180px_1fr_auto] sm:items-end"
          onSubmit={e => { e.preventDefault(); action.mutate({ path: `projects/${P.slug}/saveset`, body: { theme: chosen, name: name || chosen, about }, ok: 'Đã lưu vào thư viện' }) }}>
          <Field label="Bối cảnh trong video">
            <Select value={chosen} onChange={e => setTheme(e.target.value)}>
              {sets.map(s => <option key={s} value={s}>{s}</option>)}
            </Select>
          </Field>
          <Field label="Tên trong thư viện"><Input value={name} onChange={e => setName(e.target.value)} placeholder={chosen} /></Field>
          <Field label="Cảnh này có gì"><Input value={about} onChange={e => setAbout(e.target.value)} placeholder="ví dụ: chợ đêm ven sông, đèn lồng" required /></Field>
          <Button type="submit" disabled={action.isPending}>Lưu</Button>
        </form>
      </CardContent>
    </Card>
  )
}

function BoardTab({ P }: { P: ProjectFull }) {
  const [zoom, setZoom] = React.useState<string | null>(null)
  const rows = P.checks?.rows ?? []
  const fails = rows.filter(r => !r.passed), passes = rows.filter(r => r.passed)
  const bad = new Set(fails.map(r => r.group.match(/^cảnh (\w+)/)?.[1]).filter(Boolean) as string[])
  const shots = P.board ?? []
  const lens = shots.map(s => s.t1 - s.t0)
  if (!P.sheet && !P.checks && !shots.length && !P.sets?.length) return <Card><EmptyState icon={<LayoutGrid />} title="Chưa có ảnh cảnh">Ảnh các cảnh có sau khi Claude viết xong kịch bản hoặc sau khi render.</EmptyState></Card>
  return (
    <div className="grid grid-cols-1 gap-6">
      {(P.sets?.length ?? 0) > 0 && <SaveSetCard P={P} />}
      {shots.length > 0 && (
        <Card>
          <CardHeader><div className="flex-1"><CardTitle>Nhịp cảnh</CardTitle><CardDescription>Mỗi khối là một cảnh, rộng theo thời lượng, màu theo cỡ cảnh.</CardDescription></div>
            <div className="flex gap-5 text-right text-xs text-muted-foreground">
              <div><div className="text-base font-semibold text-foreground tabular-nums">{shots.length}</div>cảnh</div>
              <div><div className="text-base font-semibold text-foreground tabular-nums">{(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1)} s</div>trung bình</div>
              <div><div className="text-base font-semibold text-foreground tabular-nums">{Math.max(...lens).toFixed(1)} s</div>dài nhất</div>
            </div>
          </CardHeader>
          <CardContent><Timeline shots={shots} bad={bad} /></CardContent>
        </Card>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_360px]">
        <Card className="overflow-hidden">
          <CardHeader><div className="flex-1"><CardTitle>Bảng cảnh</CardTitle><CardDescription>Một khung mỗi cảnh: khung đỏ = có lỗi, nét đứt = dải phụ đề.</CardDescription></div>
            {P.sheet && <Button size="xs" variant="outline" onClick={() => setZoom(P.sheet)}><Maximize2 />Phóng to</Button>}</CardHeader>
          <CardContent>
            {P.sheet ? <button type="button" onClick={() => setZoom(P.sheet)} className="block w-full cursor-zoom-in"><img src={fileUrl(P.slug, P.sheet) + `?t=${P.updated}`} alt="Bảng các cảnh" className="w-full rounded-lg border" /></button>
              : <div className="text-[13px] text-muted-foreground">Chưa có ảnh.</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><div className="flex-1"><CardTitle>Kiểm tra hình ảnh</CardTitle><CardDescription>Camera, khung hình, nhịp, góc máy, thiết kế</CardDescription></div>
            {P.checks && <Badge tone={P.checks.passed ? 'success' : 'warning'}>{P.checks.passed ? 'Đạt hết' : `${fails.length} lỗi`}</Badge>}</CardHeader>
          <CardContent className="grid gap-1.5">
            {fails.map((r, i) => <div key={'f' + i} className="flex items-start gap-2.5 rounded-md bg-danger/[0.06] px-2.5 py-2 text-[13px]"><XCircle className="mt-0.5 size-4 shrink-0 text-danger" /><div><span className="font-medium">{r.group}</span><span className="text-muted-foreground"> · {r.name}</span></div></div>)}
            {passes.map((r, i) => <div key={'p' + i} className="flex items-start gap-2.5 px-2.5 py-1.5 text-[13px]"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /><div><span className="font-medium">{r.group}</span><span className="text-muted-foreground"> · {r.name}</span></div></div>)}
            {!rows.length && <p className="text-[13px] text-muted-foreground">Chưa có kết quả kiểm tra.</p>}
          </CardContent>
        </Card>
      </div>
      {P.stills.length > 0 && (
        <Card><CardHeader><CardTitle>Ảnh thử từng cảnh</CardTitle></CardHeader>
          <CardContent><div className="grid grid-cols-[repeat(auto-fill,minmax(96px,1fr))] gap-2">
            {P.stills.map((s, i) => <button key={s} type="button" aria-label={`Phóng to ảnh ${i + 1}`} onClick={() => setZoom(s)} className="cursor-zoom-in"><img src={fileUrl(P.slug, s)} alt="" loading="lazy" className="aspect-[9/16] w-full rounded-md border object-cover" /></button>)}
          </div></CardContent></Card>
      )}
      <ZoomDialog title="Ảnh" src={zoom && fileUrl(P.slug, zoom)} onClose={() => setZoom(null)} />
    </div>
  )
}

// ---------------------------------------------------------------- risk
function RiskTab({ P, risk }: { P: ProjectFull; risk: RiskItem[] }) {
  const act = useAction()
  const [ack, setAck] = React.useState<RiskItem | null>(null)
  const [note, setNote] = React.useState('')
  const c = (l: string) => risk.filter(r => r.level === l && !r.ack).length
  return (
    <div className="grid grid-cols-1 gap-5">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Rủi ro cao" value={c('high')} tone="text-danger" hint="phải xử lý trước khi duyệt" />
        <Stat label="Cảnh báo" value={c('warn')} tone="text-warning" hint="nên xem lại" />
        <Stat label="Đạt" value={c('ok')} tone="text-success" />
      </div>
      <Card>
        <CardHeader>
          <div className="flex-1"><CardTitle>Danh sách kiểm tra</CardTitle><CardDescription>Tự động (nguồn tin, từ nhạy cảm, giấy phép model, nhạc, giọng, lộ khóa API, thông số) và đánh giá của Claude.</CardDescription></div>
          <Button variant="outline" size="sm" disabled={!P.script} onClick={() => act.mutate({ path: `projects/${P.slug}/riskcheck`, ok: 'Claude sẽ kiểm tra lại' })}><RefreshCw />Claude kiểm tra lại</Button>
        </CardHeader>
        {risk.length ? (
          <div className="divide-y border-t">
            {risk.map(r => (
              <div key={r.id} className={cn('grid grid-cols-[84px_1fr_auto] items-start gap-4 px-5 py-3.5 max-sm:grid-cols-1 max-sm:gap-2 max-sm:px-4', r.ack && 'opacity-55')}>
                <Badge tone={LEVEL_TONE[r.level]} className="justify-center max-sm:justify-self-start">{LEVEL[r.level]}</Badge>
                <div className="min-w-0 text-[13px]">
                  <div className="flex items-center gap-2"><span className="font-medium">{r.area}</span>
                    <span className="inline-flex items-center gap-1 rounded border px-1.5 text-[10.5px] text-muted-foreground">{r.source === 'claude' ? <><Bot className="size-3" />Claude</> : 'Tự động'}</span></div>
                  <div className="mt-0.5">{r.detail}</div>
                  {r.fix && <div className="mt-1 text-muted-foreground">→ {r.fix}</div>}
                  {r.ack && <div className="mt-1 text-success">✓ Đã xử lý {r.ack.t}{r.ack.note ? `: ${r.ack.note}` : ''}</div>}
                </div>
                <div>{r.level !== 'ok' && (r.ack
                  ? <Button size="xs" variant="ghost" onClick={() => act.mutate({ path: `projects/${P.slug}/ack`, body: { id: r.id, undo: true } })}>Bỏ đánh dấu</Button>
                  : <Button size="xs" variant="outline" onClick={() => { setNote(''); setAck(r) }}>Đã xử lý</Button>)}</div>
              </div>))}
          </div>
        ) : <EmptyState icon={<ShieldAlert />} title="Chưa có dữ liệu">Chờ Claude viết xong kịch bản.</EmptyState>}
      </Card>
      <Dialog open={!!ack} onOpenChange={o => !o && setAck(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Đánh dấu đã xử lý</DialogTitle><DialogDescription>{ack?.area}: {ack?.detail}</DialogDescription></DialogHeader>
          <DialogBody><Field label="Bạn đã xử lý thế nào?" hint="có thể để trống"><Textarea autoFocus value={note} onChange={e => setNote(e.target.value)} /></Field></DialogBody>
          <DialogFooter><Button variant="outline" onClick={() => setAck(null)}>Hủy</Button>
            <Button onClick={() => { act.mutate({ path: `projects/${P.slug}/ack`, body: { id: ack!.id, note }, ok: 'Đã đánh dấu' }); setAck(null) }}><Check />Xác nhận</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ---------------------------------------------------------------- publish
function PublishTab({ P }: { P: ProjectFull }) {
  const act = useAction()
  const pb = P.publish || {}
  const [title, setTitle] = React.useState(pb.title ?? '')
  const [desc, setDesc] = React.useState(pb.description ?? '')
  const [tags, setTags] = React.useState((pb.hashtags ?? []).map(h => h.startsWith('#') ? h : '#' + h).join(' '))
  const key = JSON.stringify(pb)
  React.useEffect(() => { setTitle(pb.title ?? ''); setDesc(pb.description ?? ''); setTags((pb.hashtags ?? []).map(h => h.startsWith('#') ? h : '#' + h).join(' ')) }, [key]) // eslint-disable-line
  const full = [desc, P.credits ? '\nCredits:\n' + P.credits : '', tags ? '\n' + tags : ''].join('\n').trim()
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => toast.success('Đã chép'))
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader><div><CardTitle>Thông tin đăng YouTube</CardTitle><CardDescription>Claude viết sẵn; bạn sửa rồi lưu.</CardDescription></div></CardHeader>
        <CardContent className="grid gap-4">
          <Field label="Tiêu đề" hint={<span className={title.length > 40 ? 'text-danger' : ''}>{title.length}/40</span>}><Input value={title} onChange={e => setTitle(e.target.value)} /></Field>
          <Field label="Mô tả"><Textarea className="min-h-40" value={desc} onChange={e => setDesc(e.target.value)} /></Field>
          <Field label="Hashtag" hint="cách nhau bằng dấu cách"><Input value={tags} onChange={e => setTags(e.target.value)} /></Field>
          <div><Button className="max-sm:w-full" onClick={() => act.mutate({ path: `projects/${P.slug}/publish`, body: { title, description: desc, hashtags: tags.split(/\s+/).filter(Boolean) }, ok: 'Đã lưu' })}><Check />Lưu</Button></div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader><div><CardTitle>Bản để dán khi đăng</CardTitle><CardDescription>Mô tả + credit model 3D CC-BY + hashtag</CardDescription></div></CardHeader>
        <CardContent className="grid gap-4">
          <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-3.5 text-[13px] scrollbar-thin">{full || <span className="text-muted-foreground">Chưa có: Claude viết sau khi xong kịch bản.</span>}</div>
          <div className="flex flex-wrap gap-2 max-sm:[&>*]:w-full">
            <Button variant="outline" size="sm" onClick={() => copy(full)}><Copy />Chép mô tả + credit</Button>
            <Button variant="outline" size="sm" onClick={() => copy(title)}><Copy />Chép tiêu đề</Button>
          </div>
          {P.approved_version && !P.versions.some(v => v.v === P.approved_version && v.cloud !== false)
            ? <p className="text-[13px] text-muted-foreground">Bản đã duyệt (v{P.approved_version}) không còn trên web: lấy file gốc trên máy.</p>
            : P.approved_version
            ? <Button variant="success" asChild className="w-fit max-sm:w-full"><a href={downloadUrl(P.slug, `versions/v${P.approved_version}.mp4`)} download={`${P.slug}.mp4`}><Download />Tải video đã duyệt (v{P.approved_version})</a></Button>
            : <p className="text-[13px] text-muted-foreground">Duyệt video trước khi tải bản đăng.</p>}
        </CardContent>
      </Card>
    </div>
  )
}

// ---------------------------------------------------------------- script & sources
function ScriptTab({ P }: { P: ProjectFull }) {
  const parts = (P.script || '').split(/(\[\[\w+\]\]|\{\{[^}]+\}\})/g)
  const st = P.story_info
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[1fr_400px]">
      <Card>
        <CardHeader><div className="flex-1"><CardTitle>Kịch bản</CardTitle><CardDescription>{P.shots} cảnh · {P.script ? P.script.replace(/\[\[\w+\]\]/g, '').split(/\s+/).filter(Boolean).length : 0} từ</CardDescription></div></CardHeader>
        <CardContent>
          {P.script ? <div className="whitespace-pre-wrap text-[14.5px] leading-[1.85]">
            {parts.map((x, i) => /^\[\[/.test(x) ? <span key={i} className="mr-1 rounded bg-primary px-1.5 py-px align-middle text-[10.5px] font-bold text-primary-foreground">{x.slice(2, -2)}</span>
              : /^\{\{/.test(x) ? <span key={i} className="rounded bg-violet/12 px-1 text-violet">{x}</span> : x)}
          </div> : <p className="text-muted-foreground">Chưa có</p>}
          <div className="mt-6 border-t pt-4">
            <KV rows={[['Bối cảnh', P.worlds.join(', ') || '—'], ['Giọng', `${P.voice?.voice || P.voice?.ref_audio || 'mặc định'} (${P.voice?.provider || 'chatterbox'})`], ['Nhạc', P.music || '—']]} />
          </div>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 gap-6">
        {st && <Card><CardHeader><div className="flex-1"><CardTitle>Điểm câu chuyện</CardTitle><CardDescription>{st.concept}</CardDescription></div>
          <Badge tone={(st.total ?? 0) >= 17 ? 'success' : 'danger'} className="text-sm">{st.total ?? '?'}/25</Badge></CardHeader>
          <CardContent className="grid gap-2">
            {Object.entries(st.score ?? {}).map(([k, v]) => (
              <div key={k} className="grid grid-cols-[96px_1fr_20px] items-center gap-3 text-[12.5px]">
                <span className="text-muted-foreground">{({ relatable: 'Gần gũi', paradox: 'Nghịch lý', picture: 'Hình ảnh lạ', debate: 'Tranh luận', concept: 'Khái niệm' } as Record<string, string>)[k] ?? k}</span>
                <div className="h-1.5 rounded-full bg-muted"><div className="h-full rounded-full bg-primary" style={{ width: `${(v / 5) * 100}%` }} /></div>
                <span className="text-right tabular-nums">{v}</span>
              </div>))}
            <div className="mt-1 text-xs text-muted-foreground">Mở đầu: {st.hook_type ?? '?'} · lộ đáp án ở {st.reveal_at != null ? `${Math.round(st.reveal_at * 100)}%` : '?'}</div>
          </CardContent></Card>}
        <Card><CardHeader><CardTitle>Nguồn tin</CardTitle></CardHeader>
          <CardContent className="whitespace-pre-wrap break-words text-[13px] leading-relaxed">
            {P.sources ? P.sources.split(/(https?:\/\/[^\s)<]+)/g).map((x, i) => /^https?:/.test(x) ? <a key={i} href={safeUrl(x)} target="_blank" rel="noopener" className="text-primary hover:underline">{x}</a> : x)
              : <span className="text-muted-foreground">Chưa có nguồn</span>}
          </CardContent></Card>
        <Card><CardHeader><CardTitle>Yêu cầu ban đầu</CardTitle></CardHeader>
          <CardContent><KV rows={[['Chủ đề', P.brief.topic], ['Độ dài', P.brief.length ? `${P.brief.length} giây` : '—'], ['Giọng điệu', P.brief.tone || 'Claude tự chọn'], ['Bối cảnh', P.brief.themes || 'tự chọn'], ['Ghi chú', P.brief.notes || '—']]} /></CardContent></Card>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------- activity
function ActivityTab({ P }: { P: ProjectFull }) {
  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
      <Card><CardHeader><CardTitle>Lịch sử</CardTitle></CardHeader>
        <CardContent>
          <ol className="relative ml-1.5 border-l">
            {[...P.history].reverse().map((h, i) => (
              <li key={i} className="mb-4 ml-5 last:mb-0">
                <span className={cn('absolute -left-[5px] mt-1.5 size-2.5 rounded-full border-2 border-card', i === 0 ? 'bg-primary' : 'bg-muted-foreground/40')} />
                <div className="text-[13px] font-medium">{h.action}</div>
                {h.note && <div className="mt-0.5 text-[12.5px] text-muted-foreground line-clamp-3">{h.note}</div>}
                <div className="mt-0.5 text-[11.5px] text-muted-foreground tabular-nums">{h.t}</div>
              </li>))}
          </ol>
        </CardContent></Card>
      <Card><CardHeader><CardTitle>Các việc đã chạy</CardTitle></CardHeader>
        <Table stack head={['Việc', 'Trạng thái', 'Lúc', '']}>
          {[...P.jobs].reverse().map(j => (
            <tr key={j.id}>
              <td><div className="font-medium">{KIND[j.kind]}</div>{j.note && <div className="text-xs text-muted-foreground">{j.note}</div>}</td>
              <td><JobBadge s={j.status} /></td>
              <td className="text-xs text-muted-foreground tabular-nums">{j.started || j.created}{j.secs ? <div>{fmtDur(j.secs)}</div> : null}</td>
              <td className="text-right"><LogButton id={j.id} /></td>
            </tr>))}
          {!P.jobs.length && <tr><td colSpan={4} className="text-muted-foreground">Chưa có</td></tr>}
        </Table>
      </Card>
    </div>
  )
}
