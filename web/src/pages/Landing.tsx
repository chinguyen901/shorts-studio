import * as React from 'react'
import { Clapperboard, Lightbulb, FileText, Film, ShieldCheck, CheckCircle2, LogIn, Volume2, VolumeX, Play, Mic, Users, Captions, History, ListChecks, MonitorSmartphone, ChevronDown, ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'

/** The public page: what the product does, shown to anybody who is not signed in. Only features that exist. */
const STEPS: [React.ElementType, string, string][] = [
  [Lightbulb, 'Ý tưởng', 'Nhập một câu chuyện, hoặc để Claude tìm ý tưởng và chấm điểm theo công thức kể chuyện.'],
  [FileText, 'Kịch bản', 'Claude đề xuất kịch bản tiếng Anh kèm bản dịch và nguồn. Bạn sửa và duyệt.'],
  [Film, 'Dựng phim', 'Cảnh 3D, nhân vật hoạt hình, giọng đọc, phụ đề và nhạc được ghép thành video dọc.'],
  [ShieldCheck, 'Kiểm tra rủi ro', 'Soát nguồn tin, từ nhạy cảm, giấy phép và thông số trước khi đăng.'],
  [CheckCircle2, 'Duyệt và đăng', 'Xem video, góp ý để sửa, duyệt rồi tải về cùng tiêu đề, mô tả, hashtag.'],
]
const FEATURES: [React.ElementType, string, string][] = [
  [Users, 'Nhân vật biết diễn', 'Nhân vật hoạt hình riêng của kênh: đi, nói, cầm đồ, biểu cảm theo lời kể.'],
  [Mic, 'Giọng đọc chạy trên máy', 'Chatterbox hoặc Kokoro, mã nguồn mở, không tính tiền theo ký tự.'],
  [Captions, 'Phụ đề khớp lời', 'Phụ đề theo từng cụm từ, đúng nhịp đọc.'],
  [ListChecks, 'Kiểm tra từng cảnh', 'Máy quay, khung hình, nhịp cắt và góc máy được chấm trước khi render.'],
  [History, 'Giữ mọi phiên bản', 'Mỗi lần sửa là một bản mới, xem lại và so sánh được.'],
  [MonitorSmartphone, 'Duyệt trên điện thoại', 'Giao việc và duyệt từ web; máy tính ở nhà làm phần nặng.'],
]
const FAQ: [string, string][] = [
  ['Cần những gì để chạy?', 'Một máy tính (Windows, macOS hoặc Linux) và gói Claude có Claude Code. Phần dựng và render chạy trên máy đó.'],
  ['Video làm ra bằng ngôn ngữ nào?', 'Lời đọc và phụ đề tiếng Anh. Kịch bản có bản dịch tiếng Việt để duyệt.'],
  ['Một video mất bao lâu?', 'Tùy độ dài và máy. Đề xuất kịch bản mất vài phút, dựng cảnh khoảng 10–25 phút, sau đó là render.'],
  ['Có tự đăng lên YouTube không?', 'Không. Bạn tải video đã duyệt về và tự đăng.'],
]
const SHOTS = [0, 1, 2, 3].map(i => `/demo/shot${i}.jpg`)

function Phone({ className }: { className?: string }) {
  const ref = React.useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = React.useState(true)
  const [playing, setPlaying] = React.useState(false)
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  return (
    <div className={className}>
      <div className="relative mx-auto w-full max-w-[300px] rounded-[2.4rem] border border-primary/30 bg-black p-2.5 shadow-[0_40px_90px_-30px_var(--glow)]">
        <video ref={ref} src="/demo/demo.mp4" poster="/demo/poster.jpg" muted={muted} autoPlay={!still} loop playsInline preload="metadata"
          onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} className="aspect-[9/16] w-full rounded-[1.9rem] object-cover" />
        {!playing && <button type="button" aria-label="Phát video mẫu" onClick={() => ref.current?.play()} className="absolute inset-0 grid place-items-center cursor-pointer">
          <span className="glow grid size-16 place-items-center rounded-full bg-primary text-primary-foreground"><Play className="size-7" /></span></button>}
        <button type="button" aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'} onClick={() => { setMuted(!muted); ref.current?.play() }}
          className="absolute bottom-6 right-6 grid size-11 place-items-center rounded-full bg-black/60 text-white backdrop-blur cursor-pointer">
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}</button>
      </div>
    </div>
  )
}

const Heading = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="reveal mx-auto mb-10 max-w-2xl text-center">
    <h2 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h2>
    {children && <p className="mt-3 text-muted-foreground">{children}</p>}
  </div>
)
const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })   // the app uses hash routes, so no #anchors

export default function Landing({ onLogin, loginLabel = 'Đăng nhập' }: { onLogin: () => void; loginLabel?: string }) {
  return (
    <div className="min-h-dvh overflow-x-clip">
      <header className="sticky top-0 z-30 border-b bg-background/75 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-3 px-5">
          <div className="glow grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground"><Clapperboard className="size-4" /></div>
          <span className="font-semibold tracking-tight">Shorts Studio</span>
          <nav className="ml-8 flex gap-1 max-md:hidden">
            {[['quy-trinh', 'Quy trình'], ['tinh-nang', 'Tính năng'], ['hoi-dap', 'Hỏi đáp']].map(([id, l]) =>
              <button key={id} type="button" onClick={() => go(id)} className="rounded-full px-3 py-1.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground cursor-pointer">{l}</button>)}
          </nav>
          <Button className="ml-auto" variant="outline" onClick={onLogin}><LogIn />{loginLabel}</Button>
        </div>
      </header>

      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 md:grid-cols-[1fr_340px] md:py-20">
        <div className="stagger max-md:text-center">
          <p className="mb-4 inline-flex rounded-full border border-primary/40 bg-primary/10 px-3 py-1 text-xs font-medium">Xưởng video ngắn hoạt hình</p>
          <h1 className="text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl">Từ một ý tưởng đến <span className="bg-gradient-to-r from-primary to-info bg-clip-text text-transparent">video hoạt hình</span> để đăng</h1>
          <p className="mt-5 max-w-xl text-base text-muted-foreground max-md:mx-auto sm:text-lg">Claude viết kịch bản, máy của bạn dựng cảnh 3D, đọc lời và ghép phụ đề. Bạn chỉ duyệt ở hai chỗ quan trọng: kịch bản và video.</p>
          <div className="mt-8 flex flex-wrap gap-3 max-md:justify-center">
            <Button size="lg" onClick={() => go('quy-trinh')}>Xem cách hoạt động<ArrowRight /></Button>
            <Button size="lg" variant="outline" onClick={onLogin}><LogIn />{loginLabel}</Button>
          </div>
        </div>
        <Phone className="float" />
      </section>

      <section id="quy-trinh" className="scroll-mt-20 border-y bg-sidebar/40 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <Heading title="Năm bước, một nơi">Bạn luôn biết video đang ở đâu và việc tiếp theo là gì.</Heading>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {STEPS.map(([I, t, d], i) => (
              <li key={t} className="reveal surface rounded-lg border bg-card p-5">
                <div className="mb-4 flex items-center justify-between"><span className="grid size-10 place-items-center rounded-full bg-primary/15 text-primary"><I className="size-5" /></span><span className="text-2xl font-semibold text-muted-foreground/40 tabular-nums">{i + 1}</span></div>
                <h3 className="font-semibold">{t}</h3><p className="mt-1.5 text-[13.5px] text-muted-foreground">{d}</p>
              </li>))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <Heading title="Cảnh từ video mẫu">Dựng hoàn toàn bằng công cụ, không quay, không dựng tay.</Heading>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {SHOTS.map((s, i) => <img key={s} src={s} alt={`Cảnh ${i + 1} trong video mẫu`} loading="lazy" className="reveal aspect-[9/16] w-full rounded-xl border object-cover transition-transform duration-300 hover:-translate-y-1" />)}
        </div>
      </section>

      <section id="tinh-nang" className="scroll-mt-20 border-y bg-sidebar/40 py-16">
        <div className="mx-auto max-w-6xl px-5">
          <Heading title="Những gì có sẵn" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([I, t, d]) => (
              <div key={t} className="reveal surface rounded-lg border bg-card p-5 transition-colors hover:border-primary/60">
                <I className="mb-3 size-5 text-primary" /><h3 className="font-semibold">{t}</h3><p className="mt-1.5 text-[13.5px] text-muted-foreground">{d}</p>
              </div>))}
          </div>
        </div>
      </section>

      <section id="hoi-dap" className="mx-auto max-w-2xl scroll-mt-20 px-5 py-16">
        <Heading title="Hỏi đáp" />
        <div className="grid gap-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="reveal group surface rounded-lg border bg-card px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center gap-3 font-medium">{q}<ChevronDown className="ml-auto size-4 shrink-0 transition-transform group-open:rotate-180" /></summary>
              <p className="rise mt-2.5 text-muted-foreground">{a}</p>
            </details>))}
        </div>
      </section>

      <footer className="border-t px-5 py-8 text-center text-[13px] text-muted-foreground">Shorts Studio · video ngắn hoạt hình</footer>
    </div>
  )
}
