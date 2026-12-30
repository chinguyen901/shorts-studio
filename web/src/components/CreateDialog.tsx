import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Sparkles, Check as CheckIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { Field, Textarea, Select, Input, Check, Chip } from './ui/input'
import { api, uploadSample, useStatus } from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { THEMES, CITY_THEMES, THEME_NAMES, GENRES, LENGTHS, TONES, PROVIDERS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import type { CreatePreset } from './ui-context'

const STEPS = ['Câu chuyện', 'Giọng & nhịp', 'Bối cảnh', 'Xác nhận']

export function CreateDialog({ open, preset, onClose }: { open: boolean; preset?: CreatePreset; onClose: () => void }) {
  const nav = useNavigate(); const qc = useQueryClient()
  const [step, setStep] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [f, setF] = React.useState({ topic: '', links: '', series: 'in-city' as 'in-city' | '', genre: '', pitchFirst: true, length: 120, tone: '', provider: 'chatterbox', voice: '', themes: [] as string[], notes: '', autoRender: true, draftVoice: false, samplePath: '', own: false })
  const [video, setVideo] = React.useState<File | null>(null)
  const [percent, setPercent] = React.useState(0)
  const { data: status } = useStatus()
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }))

  React.useEffect(() => {
    if (!open) return
    setStep(0); setBusy(false); setVideo(null); setPercent(0)
    const series = preset?.series ?? (preset?.topic ? '' : 'in-city')   // an idea from the true-story search stays a true story
    const lengths = LENGTHS[series || 'true'].map(x => x[0])
    setF({ topic: preset?.topic ?? '', links: '', series, genre: preset?.genre ?? '', pitchFirst: true, notes: preset?.notes ?? '', tone: preset?.tone ?? '', provider: 'chatterbox', voice: '',
      length: preset?.length ? lengths.reduce((a, b) => Math.abs(b - preset.length!) < Math.abs(a - preset.length!) ? b : a) : series ? 120 : 60,
      themes: (preset?.themes ?? []).filter(t => (series ? CITY_THEMES : THEMES).includes(t)), autoRender: true, draftVoice: !!preset?.draft, samplePath: '', own: false })
  }, [open, preset])

  const city = f.series === 'in-city'
  const lengths = LENGTHS[city ? 'in-city' : 'true']
  const lengthLabel = lengths.find(x => x[0] === f.length)?.[1] ?? `${f.length} giây`
  const setSeries = (series: 'in-city' | '') => setF(s => ({ ...s, series, genre: '', length: series ? 120 : 60, themes: [] }))
  const remake = !!video || !!f.samplePath.trim()
  const canNext = step !== 0 || remake || f.topic.trim().length >= 5
  async function submit() {
    setBusy(true)
    try {
      const sample = video ? (await uploadSample(`ref-${Date.now().toString(36)}`, video, status?.mode, setPercent, true)).name : ''
      const r = await api<{ slug: string }>('projects', { ...f, sample, pitchFirst: f.pitchFirst || remake, samplePath: video ? '' : f.samplePath.trim(), topic: f.topic.trim(), links: f.links.trim(), notes: f.notes.trim(), voice: f.voice.trim(), themes: f.themes.join(', ') })
      toast.success(f.pitchFirst || remake ? 'Đã đưa vào hàng đợi: Claude đang tìm nguồn và đề xuất kịch bản' : 'Đã đưa vào hàng đợi: Claude bắt đầu viết kịch bản'); qc.invalidateQueries(); onClose(); nav('/p/' + r.slug)
    } catch (e) { toast.error((e as Error).message); setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo video mới</DialogTitle>
          <DialogDescription>{city ? 'Claude đề xuất truyện hư cấu cho bạn duyệt, rồi dựng cảnh và render.' : 'Claude tìm và kiểm chứng nguồn, đề xuất kịch bản cho bạn duyệt, rồi dựng cảnh và render.'}</DialogDescription>
          <ol className="mt-4 flex items-center gap-2 max-sm:gap-1">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2 max-sm:gap-1 text-xs">
                <button type="button" disabled={i > step && !canNext} onClick={() => (i <= step || canNext) && setStep(i)}
                  className={cn('flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 pointer-coarse:py-2.5 font-medium transition-colors cursor-pointer',
                    i === step ? 'bg-primary text-primary-foreground' : i < step ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground')}>
                  <span className="grid size-4 place-items-center rounded-full bg-current/15 text-[10px]">{i < step ? <CheckIcon className="size-3" /> : i + 1}</span><span className={cn(i !== step && 'max-sm:sr-only')}>{s}</span>
                </button>
                {i < STEPS.length - 1 && <span className="h-px w-4 max-sm:w-3 bg-border" />}
              </li>
            ))}
          </ol>
        </DialogHeader>
        <DialogBody className="sm:min-h-[300px]">
          {step === 0 && <div className="grid gap-4">
            <Field label="Loại video"><div className="flex flex-wrap gap-2">
              <Chip on={city} onClick={() => setSeries('in-city')}>In City (hư cấu, 2–3 phút)</Chip>
              <Chip on={!city} onClick={() => setSeries('')}>Chuyện thật (60 giây)</Chip>
            </div></Field>
            {city && <Field label="Thể loại"><div className="flex flex-wrap gap-2">{GENRES.map(([v, l]) => <Chip key={v} on={f.genre === v} onClick={() => set('genre', v)}>{l}</Chip>)}</div></Field>}
            <Field label="Câu chuyện / chủ đề" hint={remake ? 'không bắt buộc khi có video tham khảo' : 'bắt buộc'}>
              <Textarea autoFocus={!matchMedia('(pointer: coarse)').matches} className="min-h-36" value={f.topic} onChange={e => set('topic', e.target.value)}
                placeholder={city ? 'VD: Thang máy chung cư dừng ở một tầng không tồn tại…' : 'VD: Năm 1995 thị trưởng Bogotá thay cảnh sát giao thông bằng diễn viên kịch câm…'} />
            </Field>
            <Field label="Video tham khảo" hint="không bắt buộc: video hay bạn muốn làm lại thành hoạt hình">
              <Input type="file" accept="video/mp4,video/quicktime,video/webm,.mkv,.m4v" className="py-1.5" onChange={e => setVideo(e.target.files?.[0] ?? null)} />
              {status?.mode !== 'web' && !video && <Input value={f.samplePath} onChange={e => set('samplePath', e.target.value)} placeholder="hoặc dán đường dẫn file video trên máy này" />}
            </Field>
            {remake && <div className="grid gap-1.5 rounded-lg border border-info/25 bg-info/[0.06] p-3 text-[12.5px] text-muted-foreground">
              <Check checked={f.own} onChange={v => set('own', v)}>Đây là video của tôi, hoặc tác giả đã cho phép tôi dùng</Check>
              <p>{f.own ? 'Claude kể sát bản gốc.' : 'Claude chỉ lấy chủ đề, sự kiện và cách kể rồi viết kịch bản mới. Chuyển người thật thành hoạt hình không làm hết bản quyền của bản gốc.'}</p>
            </div>}
            {!city && <Field label="Link nguồn" hint="không bắt buộc, mỗi dòng một link">
              <Textarea value={f.links} onChange={e => set('links', e.target.value)} placeholder="Để trống thì Claude tự tìm 1–2 nguồn cụ thể" />
            </Field>}
            <Field label="Ghi chú thêm" hint="nhân vật, cảnh bắt buộc, điều cần tránh">
              <Textarea value={f.notes} onChange={e => set('notes', e.target.value)} />
            </Field>
          </div>}
          {step === 1 && <div className="grid gap-5">
            <div className="grid grid-cols-3 gap-2 max-sm:[&>button]:px-2">
              {lengths.map(([n, label, words]) => (
                <button key={n} type="button" onClick={() => set('length', n)}
                  className={cn('rounded-lg border px-3 py-3 text-left transition-colors cursor-pointer', f.length === n ? 'border-primary bg-primary/[0.06] ring-1 ring-primary' : 'hover:bg-accent')}>
                  <div className="font-semibold">{label}</div><div className="text-xs text-muted-foreground">{words} từ</div>
                </button>))}
            </div>
            <Field label="Giọng điệu"><Select value={f.tone} onChange={e => set('tone', e.target.value)}>{TONES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
            <div className="grid gap-1.5">
              <span className="text-[13px] font-medium">Giọng đọc</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {PROVIDERS.map(([v, l, d]) => (
                  <button key={v} type="button" onClick={() => set('provider', v)}
                    className={cn('rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer', f.provider === v ? 'border-primary bg-primary/[0.06] ring-1 ring-primary' : 'hover:bg-accent')}>
                    <div className="text-[13px] font-semibold">{l}</div><div className="text-xs text-muted-foreground leading-snug">{d}</div>
                  </button>))}
              </div>
            </div>
            <Field label="Ghi chú giọng" hint="để trống = mặc định"><Input value={f.voice} onChange={e => set('voice', e.target.value)} placeholder="vd: trầm, kể chuyện" /></Field>
          </div>}
          {step === 2 && <div className="grid gap-3">
            <p className="text-[13px] text-muted-foreground">Chọn bối cảnh mong muốn, hoặc để trống cho Claude tự chọn theo câu chuyện.</p>
            <div className="flex flex-wrap gap-2">{(city ? CITY_THEMES : THEMES).map(t => <Chip key={t} on={f.themes.includes(t)} onClick={() => set('themes', f.themes.includes(t) ? f.themes.filter(x => x !== t) : [...f.themes, t])}>{THEME_NAMES[t] ?? t}</Chip>)}</div>
          </div>}
          {step === 3 && <div className="grid gap-4">
            <div className="rounded-lg border bg-muted/40 p-4 text-[13px] grid gap-1.5">
              <div className="line-clamp-3"><span className="text-muted-foreground">Chủ đề: </span>{f.topic}</div>
              <div><span className="text-muted-foreground">Độ dài: </span>{lengthLabel} · <span className="text-muted-foreground">Giọng: </span>{f.provider}{f.tone && ` · ${f.tone}`}</div>
              <div><span className="text-muted-foreground">Bối cảnh: </span>{f.themes.join(', ') || 'Claude tự chọn'}</div>
            </div>
            <Check checked={f.pitchFirst || remake} onChange={v => set('pitchFirst', v)}>Cho tôi duyệt kịch bản trước khi dựng (tắt đi là tự làm một mạch)</Check>
            <Check checked={f.autoRender} onChange={v => set('autoRender', v)}>Tự render video sau khi Claude viết xong</Check>
            <Check checked={f.draftVoice} onChange={v => set('draftVoice', v)}>Render nháp bằng Kokoro trước (nhanh; khi đăng thì render lại bằng giọng đã chọn)</Check>
            <p className="rounded-lg border border-info/25 bg-info/[0.06] p-3 text-[12.5px] text-muted-foreground">
              Claude Code chạy ngầm bằng gói Claude của bạn. Đề xuất kịch bản mất vài phút, dựng cảnh khoảng 10–25 phút. Video nào cũng có nhạc nền và nút Subscribe động ở góc trong vài giây cuối.
            </p>
          </div>}
        </DialogBody>
        <DialogFooter>
          {step > 0 && <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft />Quay lại</Button>}
          <div className="flex-1" />
          <Button variant="outline" className="max-sm:hidden" onClick={onClose}>Hủy</Button>
          {step < 3 ? <Button disabled={!canNext} onClick={() => setStep(step + 1)}>Tiếp<ArrowRight /></Button>
            : <Button disabled={busy} onClick={submit}><Sparkles />{busy && video && percent < 100 ? `Đang tải video ${percent}%` : 'Bắt đầu'}</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
