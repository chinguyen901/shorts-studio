import * as React from 'react'
import { Link, useParams } from 'react-router-dom'
import { Eye, RefreshCw, GitCompare, Loader2, Quote, Maximize2 } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { useSample, useProjects, useJobs, useAction, sampleFileUrl, type SampleDetail } from '@/lib/api'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Select, Check, Field } from '@/components/ui/input'
import { EmptyState, Skeleton, Stat, Table } from '@/components/ui/misc'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { PageHeader, isOpen } from '@/components/shared'
import { METRIC_VI, VERDICT, SIZE_VI } from '@/lib/labels'

function ShotChart({ d }: { d: SampleDetail }) {
  const shots = d.profile.shots ?? []
  const mean = d.profile.pace?.mean
  const data = shots.map(s => ({ i: s.i, len: +s.len.toFixed(2), t: s.t0, long: s.len > 5 }))
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="i" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={{ stroke: 'var(--border)' }} interval="preserveStartEnd" />
        <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} unit=" s" />
        <Tooltip cursor={{ fill: 'var(--muted)' }} contentStyle={{ background: 'var(--popover)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 12 }}
          labelFormatter={i => `Cảnh ${i}`} formatter={(v, _n, p) => [`${v} s (bắt đầu ${(p.payload as { t: number }).t.toFixed(1)} s)`, 'Độ dài']} />
        {mean != null && <ReferenceLine y={mean} stroke="var(--muted-foreground)" strokeDasharray="4 4" />}
        <Bar dataKey="len" radius={[3, 3, 0, 0]} maxBarSize={22}>
          {data.map(x => <Cell key={x.i} fill={x.long ? 'var(--warning)' : 'var(--primary)'} />)}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}

function Bars({ title, m }: { title: string; m?: Record<string, number> }) {
  const e = Object.entries(m ?? {}).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...e.map(x => x[1]))
  if (!e.length) return null
  return (
    <div>
      <div className="mb-2 text-xs font-medium text-muted-foreground">{title}</div>
      <div className="grid gap-1.5">{e.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[84px_1fr_24px] items-center gap-2 text-[12.5px]">
          <span className="truncate">{SIZE_VI[k] ?? k}</span>
          <div className="h-2 rounded-full bg-muted"><div className="h-full rounded-full bg-primary/80" style={{ width: `${(v / max) * 100}%` }} /></div>
          <span className="text-right tabular-nums text-muted-foreground">{v}</span>
        </div>))}</div>
    </div>
  )
}

export default function Sample() {
  const { name = '' } = useParams()
  const { data: d, error, isLoading } = useSample(name)
  const { data: projects = [] } = useProjects()
  const { data: jobs = [] } = useJobs()
  const act = useAction()
  const [slug, setSlug] = React.useState('')
  const [lessons, setLessons] = React.useState(true)
  const [zoom, setZoom] = React.useState(false)
  const busy = jobs.filter(j => isOpen(j) && ((j.kind === 'sample' && j.slug === name) || ((j.kind === 'compare' || j.kind === 'lessons') && j.opts.sample === name)))

  if (isLoading) return <div className="grid gap-4"><Skeleton className="h-9 w-64" /><Skeleton className="h-28" /><Skeleton className="h-64" /></div>
  if (error || !d) return (
    <><PageHeader title={name} />
      <Card><EmptyState icon={busy.length ? <Loader2 className="animate-spin" /> : <Eye />} title={busy.length ? 'Đang phân tích…' : 'Chưa có hồ sơ'}>
        {busy.length ? <>Xem tiến độ ở <Link to="/queue" className="text-primary hover:underline">Hàng đợi</Link>.</> : (error as Error)?.message}</EmptyState></Card></>)

  const P = d.profile, pc = P.pace ?? {}, li = P.light ?? {}, sp = P.speech ?? {}, seen = P.seen
  return (
    <>
      <PageHeader title={name} description={`${P.duration?.toFixed(1)} s · ${P.width}×${P.height} · đo ${P.measured}`}
        actions={<>
          <Button variant="outline" size="sm" onClick={() => act.mutate({ path: `samples/${name}/seen`, ok: 'Đã xếp việc' })}><Eye />Claude xem lại sheet</Button>
          <Button variant="outline" size="sm" onClick={() => act.mutate({ path: `samples/${name}/reanalyze`, ok: 'Đã xếp việc' })}><RefreshCw />Đo lại</Button>
        </>} />
      {busy.length > 0 && <div className="mb-4 flex items-center gap-2 rounded-lg border border-info/25 bg-info/[0.06] px-3.5 py-2.5 text-[13px]"><Loader2 className="size-4 animate-spin text-info" />Đang chạy: {busy.map(j => j.note || j.kind).join(', ')}</div>}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Số cảnh" value={pc.shots} hint={`${pc.per_min ?? '–'} cắt/phút`} />
        <Stat label="Cảnh đầu" value={pc.first != null ? `${pc.first} s` : '–'} hint={`${pc.cuts_first5 ?? '–'} cắt trong 5 s đầu`} />
        <Stat label="Cảnh TB / dài nhất" value={`${pc.mean ?? '–'} / ${pc.longest ?? '–'}`} hint="giây" />
        <Stat label="Biến thiên nhịp" value={pc.cv} hint="cao = đa dạng" />
        <Stat label="Từ / phút" value={sp.wpm != null ? Math.round(sp.wpm) : '–'} hint={`${sp.words ?? '–'} từ`} />
        <Stat label="Âm lượng" value={P.audio?.lufs} hint={`LUFS · sáng ${li.mean_luma ?? '–'}`} />
      </div>
      {sp.hook && <Card className="mb-6 flex gap-3 px-5 py-4"><Quote className="size-5 shrink-0 text-primary" /><div><div className="text-xs text-muted-foreground">Câu mở đầu</div><div className="text-base font-medium">{sp.hook}</div></div></Card>}
      <div className="mb-6 grid items-start gap-6 lg:grid-cols-[1fr_320px]">
        <Card><CardHeader><div><CardTitle>Độ dài từng cảnh</CardTitle><CardDescription>Cam = dài hơn 5 s; đường đứt = trung bình {d.profile.pace?.mean ?? '–'} s.</CardDescription></div></CardHeader><CardContent><ShotChart d={d} /></CardContent></Card>
        <Card><CardHeader><div><CardTitle>Claude thấy trên sheet</CardTitle>{!seen && <CardDescription>Chưa xem: bấm “Claude xem lại sheet”.</CardDescription>}</div></CardHeader>
          {seen && <CardContent className="grid gap-4">
            <Bars title="Cỡ cảnh" m={seen.sizes} />
            <Bars title="Góc máy" m={seen.angles} />
            <div className="flex gap-4 text-[12.5px]"><span><b className="tabular-nums">{seen.night_shots ?? 0}</b> cảnh đêm</span><span><b className="tabular-nums">{seen.dialogue_lines ?? 0}</b> câu thoại</span></div>
            {!!seen.text_on_things?.length && <div className="flex flex-wrap gap-1.5">{seen.text_on_things.map((t, i) => <Badge key={i}>{t}</Badge>)}</div>}
          </CardContent>}
        </Card>
      </div>
      <Card className="mb-6">
        <CardHeader><div><CardTitle>So với video của mình</CardTitle><CardDescription>Dự án cần có board (build/board.json).</CardDescription></div></CardHeader>
        <CardContent className="grid gap-5">
          <div className="grid items-end gap-3 md:grid-cols-[1fr_auto_auto]">
            <Field label="Dự án"><Select value={slug} onChange={e => setSlug(e.target.value)}><option value="">Chọn dự án…</option>{projects.map(p => <option key={p.slug} value={p.slug}>{p.title || p.slug}</option>)}</Select></Field>
            <Check checked={lessons} onChange={setLessons} className="pb-2">Claude rút bài học vào lessons.md</Check>
            <Button disabled={!slug} onClick={() => act.mutate({ path: `samples/${name}/compare`, body: { slug, lessons }, ok: 'Đã xếp việc so sánh: kết quả hiện ở đây khi xong' })}><GitCompare />So sánh</Button>
          </div>
          {!d.compares.length ? <p className="text-[13px] text-muted-foreground">Chưa so sánh với dự án nào.</p> : d.compares.map(c => {
            const off = c.rows.filter(r => r.verdict !== 'ok' && r.verdict !== '–').length
            return (
              <div key={c.slug + c.made} className="rounded-lg border">
                <div className="flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
                  <Link to={`/p/${c.slug}`} className="font-medium hover:text-primary">{c.slug}</Link>
                  <span className="text-xs text-muted-foreground">{c.made}{c.story ? ` · câu chuyện ${c.story.total}/25, lộ đáp án ở ${c.story.reveal_at}` : ''}</span>
                  <div className="flex-1" /><Badge tone={off ? 'warning' : 'success'}>{c.rows.length - off}/{c.rows.length} khớp</Badge>
                </div>
                <Table head={['Chỉ số', 'Của mình', 'Mẫu', '']}>
                  {c.rows.map(r => { const [l, tone] = VERDICT[r.verdict] ?? [r.verdict, 'neutral' as const]; return (
                    <tr key={r.metric}><td>{METRIC_VI[r.metric] ?? r.metric}</td><td className="tabular-nums font-medium">{r.ours ?? '–'}</td><td className="tabular-nums text-muted-foreground">{r.sample ?? '–'}</td><td><Badge tone={tone}>{l}</Badge></td></tr>) })}
                </Table>
              </div>)
          })}
        </CardContent>
      </Card>
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Hồ sơ</CardTitle></CardHeader><CardContent><div className="max-h-[70vh] overflow-auto whitespace-pre-wrap text-[13px] leading-relaxed scrollbar-thin">{d.md}</div></CardContent></Card>
        <Card className="overflow-hidden"><CardHeader><div className="flex-1"><CardTitle>Sheet khung hình</CardTitle><CardDescription>Một khung đánh số cho mỗi cảnh</CardDescription></div>{d.sheet && <Button size="xs" variant="outline" onClick={() => setZoom(true)}><Maximize2 />Phóng to</Button>}</CardHeader>
          <CardContent>{d.sheet ? <img src={sampleFileUrl(name, 'sheet.jpg') + `?m=${P.measured}`} alt="sheet" onClick={() => setZoom(true)} className="w-full cursor-zoom-in rounded-lg border" /> : <p className="text-[13px] text-muted-foreground">Chưa có sheet</p>}</CardContent></Card>
      </div>
      <Dialog open={zoom} onOpenChange={setZoom}>
        <DialogContent className="max-w-[95vw] w-auto bg-black border-0 p-0"><DialogTitle className="sr-only">Sheet</DialogTitle>
          <img src={sampleFileUrl(name, 'sheet.jpg')} alt="" className="max-h-[92vh] max-w-[95vw] rounded-xl object-contain" /></DialogContent>
      </Dialog>
    </>
  )
}
