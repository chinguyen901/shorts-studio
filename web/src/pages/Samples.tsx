import * as React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Target, Upload, FolderOpen, Loader2 } from 'lucide-react'
import { useSamples, useJobs, useStatus, api, uploadSample } from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input, Field } from '@/components/ui/input'
import { EmptyState, Skeleton, Table, Progress } from '@/components/ui/misc'
import { PageHeader, isOpen } from '@/components/shared'

export default function Samples() {
  const { data, isLoading } = useSamples()
  const { data: jobs = [] } = useJobs()
  const { data: st } = useStatus()
  const nav = useNavigate(); const qc = useQueryClient()
  const [name, setName] = React.useState(''); const [path, setPath] = React.useState('')
  const [file, setFile] = React.useState<File | null>(null)
  const [up, setUp] = React.useState<number | null>(null)
  const web = st?.mode === 'web'
  const busy = jobs.filter(j => j.kind === 'sample' && isOpen(j))

  async function add() {
    const n = name.trim().toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '')
    if (!n) return toast.error('Hãy đặt tên mẫu (a-z, 0-9)')
    try {
      if (file) { setUp(0); await uploadSample(n, file, st?.mode, setUp) }
      else { if (!path.trim()) return toast.error('Hãy nhập đường dẫn hoặc chọn file'); await api('samples', { name: n, path: path.trim() }) }
      toast.success('Đã xếp việc phân tích'); qc.invalidateQueries(); nav('/samples/' + n)
    } catch (e) { toast.error((e as Error).message) } finally { setUp(null) }
  }

  return (
    <>
      <PageHeader title="Video mẫu" description="Đo một video thành công (điểm cắt, nhịp, sáng tối, âm lượng, lời đọc), Claude xem từng cảnh, rồi so với video của mình." />
      <Card className="mb-6">
        <CardHeader><div><CardTitle>Thêm video mẫu</CardTitle><CardDescription>{web ? 'File (tối đa 150 MB) được gửi lên web, worker trên máy tải về và phân tích.' : `Lưu ở ${data?.root ?? '…'}. Chỉ phân tích trên máy, không tải video lên đâu cả.`}</CardDescription></div></CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid gap-3 md:grid-cols-[220px_1fr]">
            <Field label="Tên mẫu"><Input value={name} onChange={e => setName(e.target.value)} placeholder="vd: riskclip" /></Field>
            {!web && <Field label="Đường dẫn file trên máy"><div className="relative"><FolderOpen className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" value={path} onChange={e => setPath(e.target.value)} placeholder="D:\videos\mau.mp4" /></div></Field>}
          </div>
          <div className="grid items-end gap-3 md:grid-cols-[1fr_auto]">
            <Field label={web ? 'Chọn file video' : '…hoặc chọn file để tải lên'}><Input type="file" accept="video/*" onChange={e => setFile(e.target.files?.[0] ?? null)} /></Field>
            <Button disabled={up != null} onClick={add}>{up != null ? <Loader2 className="animate-spin" /> : <Upload />}Phân tích</Button>
          </div>
          {up != null && <div className="grid gap-1"><Progress value={up} /><span className="text-xs text-muted-foreground">Đang tải lên {up}%</span></div>}
        </CardContent>
      </Card>
      {busy.length > 0 && <div className="mb-4 flex items-center gap-2 rounded-lg border border-info/25 bg-info/[0.06] px-3.5 py-2.5 text-[13px]"><Loader2 className="size-4 animate-spin text-info" />Đang phân tích: {busy.map(j => j.slug).join(', ')} · <Link to="/queue" className="text-primary hover:underline">Hàng đợi</Link></div>}
      <Card>
        {isLoading ? <div className="p-5"><Skeleton className="h-24" /></div> : !data?.samples.length ? <EmptyState icon={<Target />} title="Chưa có video mẫu nào">Thêm một Short thành công để đo nhịp cắt, độ sáng và lời đọc của nó.</EmptyState> :
          <Table stack head={['Video mẫu', 'Dài', 'Nhịp cắt', 'Cảnh đầu', 'Từ/phút', 'LUFS', 'Đo ngày']}>
            {data.samples.map(x => (
              <tr key={x.name} className="cursor-pointer" onClick={() => nav('/samples/' + x.name)}>
                <td className="max-w-96"><Link to={`/samples/${x.name}`} className="font-medium hover:text-primary" onClick={e => e.stopPropagation()}>{x.name}</Link><div className="truncate text-xs text-muted-foreground">{x.hook}</div></td>
                <td className="tabular-nums">{x.duration ? `${x.duration.toFixed(0)} s` : '–'}</td>
                <td className="tabular-nums">{x.shots ?? '–'} cảnh · {x.per_min ?? '–'}/ph</td>
                <td className="tabular-nums">{x.first ?? '–'} s</td>
                <td className="tabular-nums">{x.wpm ?? '–'}</td>
                <td className="tabular-nums">{x.lufs ?? '–'}</td>
                <td className="text-xs text-muted-foreground">{x.measured}{!x.seen && <div><Badge tone="warning">Claude chưa xem sheet</Badge></div>}</td>
              </tr>))}
          </Table>}
      </Card>
    </>
  )
}
