import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogBody } from './ui/dialog'
import { Badge } from './ui/badge'
import type { Status } from '@/lib/api'

const Code = ({ children }: { children: string }) =>
  <pre className="my-2 rounded-md bg-[#0f1115] px-3.5 py-2.5 font-mono text-[12px] leading-relaxed text-zinc-300 whitespace-pre-wrap">{children}</pre>

export function SetupDialog({ open, onClose, s }: { open: boolean; onClose: () => void; s?: Status }) {
  const win = s?.windows ?? true, py = win ? 'python' : 'python3'
  const ok = (v?: boolean) => <Badge tone={v ? 'success' : 'danger'}>{v ? 'đã có' : 'chưa có'}</Badge>
  const steps: [string, boolean | undefined, string, string?][] = [
    ['Claude Code', s?.claude, win ? 'irm https://claude.ai/install.ps1 | iex\nclaude        # chạy 1 lần để đăng nhập' : 'curl -fsSL https://claude.ai/install.sh | bash\nclaude'],
    ...(win ? [['Git for Windows', s?.gitbash, 'winget install --id Git.Git -e', 'để Claude Code chạy được lệnh render'] as [string, boolean | undefined, string, string]] : []),
    ['ffmpeg', s?.ffmpeg, win ? 'winget install --id Gyan.FFmpeg -e' : 'brew install ffmpeg        # macOS\nsudo apt install ffmpeg    # Ubuntu'],
    ['Thư viện engine', s?.engine, 'cd engine\nnpm install\nnpx playwright install chromium\ncd ..'],
    ['Thư viện Python', s?.pylibs, `${py} -m pip install numpy scipy soundfile requests`],
    ['Asset 3D thật (CC0)', (s?.surfaces ?? 0) > 0, `${py} scripts/get_assets.py --polyhaven`],
    ['Giọng Chatterbox', s?.chatterbox, win ? 'powershell -ExecutionPolicy Bypass -File scripts\\setup.ps1' : 'bash scripts/setup.sh', 'mã nguồn mở, chạy offline, bật kiếm tiền được'],
  ]
  return (
    <Dialog open={open} onOpenChange={o => !o && onClose()}>
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Cài đặt ({win ? 'Windows' : 'macOS / Linux'})</DialogTitle>
          <DialogDescription>Cài xong, đóng terminal đang chạy dashboard, mở terminal mới rồi chạy lại để nhận PATH mới.</DialogDescription>
        </DialogHeader>
        <DialogBody className="text-[13.5px]">
          <h4 className="font-semibold">Cách nhanh: chạy script cài đặt tại thư mục skill</h4>
          <Code>{win ? 'powershell -ExecutionPolicy Bypass -File scripts\\setup.ps1' : 'bash scripts/setup.sh'}</Code>
          <h4 className="mt-5 mb-1 font-semibold">Hoặc từng bước</h4>
          <ol className="grid gap-3">
            {steps.map(([t, v, c, note], i) => (
              <li key={t}>
                <div className="flex items-center gap-2"><span className="text-muted-foreground tabular-nums">{i + 1}.</span><b>{t}</b>{ok(v)}{note && <span className="text-xs text-muted-foreground">— {note}</span>}</div>
                <Code>{c}</Code>
              </li>))}
          </ol>
          <p className="mt-3 text-xs text-muted-foreground">
            Tùy chọn ElevenLabs ({s?.eleven ? 'đã đặt khóa' : 'chưa đặt khóa'}): chỉ dùng nếu có gói trả phí. Tự đặt biến môi trường trong terminal, không dán khóa vào chat hay file nào.
          </p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}
