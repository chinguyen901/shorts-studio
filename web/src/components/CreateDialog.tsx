import * as React from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ArrowLeft, ArrowRight, Sparkles, Check as CheckIcon } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { Field, Textarea, Select, Input, Check, Chip } from './ui/input'
import { api } from '@/lib/api'
import { useQueryClient } from '@tanstack/react-query'
import { THEMES, TONES, PROVIDERS } from '@/lib/labels'
import { cn } from '@/lib/utils'
import type { CreatePreset } from './ui-context'

const STEPS = ['Câu chuyện', 'Giọng & nhịp', 'Bối cảnh', 'Xác nhận']

export function CreateDialog({ open, preset, onClose }: { open: boolean; preset?: CreatePreset; onClose: () => void }) {
  const nav = useNavigate(); const qc = useQueryClient()
  const [step, setStep] = React.useState(0)
  const [busy, setBusy] = React.useState(false)
  const [f, setF] = React.useState({ topic: '', length: 60, tone: '', provider: 'chatterbox', voice: '', themes: [] as string[], notes: '', autoRender: true, draftVoice: false })
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }))

  React.useEffect(() => {
    if (!open) return
    setStep(0); setBusy(false)
    setF({ topic: preset?.topic ?? '', notes: preset?.notes ?? '', tone: preset?.tone ?? '', provider: 'chatterbox', voice: '',
      length: preset?.length ? [30, 45, 60].reduce((a, b) => Math.abs(b - preset.length!) < Math.abs(a - preset.length!) ? b : a) : 60,
      themes: (preset?.themes ?? []).filter(t => THEMES.includes(t)), autoRender: true, draftVoice: !!preset?.draft })
  }, [open, preset])

  const canNext = step !== 0 || f.topic.trim().length >= 5
  async function submit() {
    setBusy(true)
    try {
      const r = await api<{ slug: string }>('projects', { ...f, topic: f.topic.trim(), notes: f.notes.trim(), voice: f.voice.trim(), themes: f.themes.join(', ') })
      toast.success('Đã đưa vào hàng đợi: Claude bắt đầu viết kịch bản'); qc.invalidateQueries(); onClose(); nav('/p/' + r.slug)
    } catch (e) { toast.error((e as Error).message); setBusy(false) }
  }

  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Tạo video mới</DialogTitle>
          <DialogDescription>Claude kiểm chứng nguồn, viết kịch bản, dựng cảnh theo chuẩn studio, rồi dashboard render và kiểm tra rủi ro.</DialogDescription>
          <ol className="mt-4 flex items-center gap-2">
            {STEPS.map((s, i) => (
              <li key={s} className="flex items-center gap-2 text-xs">
                <button type="button" disabled={i > step && !canNext} onClick={() => (i <= step || canNext) && setStep(i)}
                  className={cn('flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium transition-colors cursor-pointer',
                    i === step ? 'bg-primary text-primary-foreground' : i < step ? 'bg-primary/12 text-primary' : 'bg-muted text-muted-foreground')}>
                  <span className="grid size-4 place-items-center rounded-full bg-current/15 text-[10px]">{i < step ? <CheckIcon className="size-3" /> : i + 1}</span>{s}
                </button>
                {i < STEPS.length - 1 && <span className="h-px w-4 bg-border" />}
              </li>
            ))}
          </ol>
        </DialogHeader>
        <DialogBody className="min-h-[300px]">
          {step === 0 && <div className="grid gap-4">
            <Field label="Câu chuyện / chủ đề" hint="bắt buộc">
              <Textarea autoFocus className="min-h-36" value={f.topic} onChange={e => set('topic', e.target.value)}
                placeholder="VD: Năm 1995 thị trưởng Bogotá thay cảnh sát giao thông bằng diễn viên kịch câm…" />
            </Field>
            <Field label="Ghi chú thêm" hint="nhân vật, cảnh bắt buộc, điều cần tránh">
              <Textarea value={f.notes} onChange={e => set('notes', e.target.value)} />
            </Field>
          </div>}
          {step === 1 && <div className="grid gap-5">
            <div className="grid grid-cols-3 gap-2">
              {[30, 45, 60].map(n => (
                <button key={n} type="button" onClick={() => set('length', n)}
                  className={cn('rounded-lg border px-3 py-3 text-left transition-colors cursor-pointer', f.length === n ? 'border-primary bg-primary/[0.06] ring-1 ring-primary' : 'hover:bg-accent')}>
                  <div className="font-semibold">~{n} giây</div><div className="text-xs text-muted-foreground">{{ 30: '95–105', 45: '145–160', 60: '190–215' }[n]} từ</div>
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
            <div className="flex flex-wrap gap-2">{THEMES.map(t => <Chip key={t} on={f.themes.includes(t)} onClick={() => set('themes', f.themes.includes(t) ? f.themes.filter(x => x !== t) : [...f.themes, t])}>{t}</Chip>)}</div>
          </div>}
          {step === 3 && <div className="grid gap-4">
            <div className="rounded-lg border bg-muted/40 p-4 text-[13px] grid gap-1.5">
              <div className="line-clamp-3"><span className="text-muted-foreground">Chủ đề: </span>{f.topic}</div>
              <div><span className="text-muted-foreground">Độ dài: </span>~{f.length} giây · <span className="text-muted-foreground">Giọng: </span>{f.provider}{f.tone && ` · ${f.tone}`}</div>
              <div><span className="text-muted-foreground">Bối cảnh: </span>{f.themes.join(', ') || 'Claude tự chọn'}</div>
            </div>
            <Check checked={f.autoRender} onChange={v => set('autoRender', v)}>Tự render video sau khi Claude viết xong</Check>
            <Check checked={f.draftVoice} onChange={v => set('draftVoice', v)}>Render nháp bằng Kokoro trước (nhanh; khi đăng thì render lại bằng giọng đã chọn)</Check>
            <p className="rounded-lg border border-info/25 bg-info/[0.06] p-3 text-[12.5px] text-muted-foreground">
              Claude Code chạy ngầm bằng gói Claude của anh, mất khoảng 10–25 phút trước khi render. Video nào cũng có nhạc nền và nút Subscribe động ở góc trong vài giây cuối.
            </p>
          </div>}
        </DialogBody>
        <DialogFooter>
          {step > 0 && <Button variant="ghost" onClick={() => setStep(step - 1)}><ArrowLeft />Quay lại</Button>}
          <div className="flex-1" />
          <Button variant="outline" onClick={onClose}>Hủy</Button>
          {step < 3 ? <Button disabled={!canNext} onClick={() => setStep(step + 1)}>Tiếp<ArrowRight /></Button>
            : <Button disabled={busy} onClick={submit}><Sparkles />Bắt đầu</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
