// Typed client for the dashboard API. The same contract is served by dashboard/server.py (offline, files on this
// computer) and by the Vercel functions in web/api (Neon, a worker on the PC runs the jobs).
import { useQuery, useMutation, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { toast } from 'sonner'

export type ProjectStatus = 'pitch' | 'new' | 'writing' | 'checking' | 'rendering' | 'draft' | 'review' | 'changes' | 'approved' | 'failed'
export type JobStatus = 'queued' | 'running' | 'done' | 'failed' | 'cancelled'
export type JobKind = 'pitch' | 'create' | 'revise' | 'render' | 'risk' | 'ideas' | 'sample' | 'compare' | 'lessons'
export type Level = 'ok' | 'warn' | 'high'

export interface Status {
  mode?: 'local' | 'web'
  claude: boolean; ffmpeg: boolean; node: boolean; engine: boolean; pylibs: boolean; gitbash: boolean; windows: boolean
  eleven: boolean; chatterbox: boolean; sketchfab: boolean; skill: string; home: string; models: number; surfaces: number
  worker?: { online: boolean; last_seen?: string | null; id?: string }   // web mode only
}

export interface Probe { duration?: number; w?: number; h?: number; audio?: boolean; lufs?: number | null; error?: string }
export interface Version { v: number; file: string; thumb: string; created: string; draft: boolean; probe?: Probe; secs?: number
  vi?: { file: string; thumb: string; probe?: Probe }   // the Vietnamese twin (final_vi.mp4); file/thumb above are the English one
  vi_skipped?: string
  only?: 'en' | 'vi'   // a video made before the two-video feature: only this language exists
  cloud?: boolean /* web only: false = the file is on the PC, not on the web */ }
export interface HistoryItem { t: string; action: string; note: string }

export interface Job {
  id: string; kind: JobKind; slug: string; status: JobStatus; created: string; started: string | null; ended: string | null
  progress: [number, number] | null; eta: number | null; note: string; opts: Record<string, unknown>; secs?: number
}

export interface ProjectSummary {
  slug: string; title: string; status: ProjectStatus; created: string; updated: string; thumb: string | null
  versions: number; engine: string; retired: boolean; worlds: string[]
  duration?: number | null; story?: number | null
}

export interface CheckRow { group: string; name: string; passed: boolean }
export interface BoardShot {
  id: string; t0: number; t1: number; world?: string; size?: string; declared?: string; angle?: string
  luma?: number; spread?: number; objects?: number; people?: number
}
export interface Story { total?: number; concept?: string; hook_type?: string; reveal_at?: number; score?: Record<string, number> }

export interface Pitch {
  title: string; hook?: string; script: string; script_vi?: string; visuals?: string[]; score?: Record<string, number>; total?: number
  concept?: string; sources?: ({ title?: string; url?: string; fact?: string } | string)[]; risk?: Level; risk_vi?: string; ref?: { own: boolean; overlap: number | null }
}

export interface ProjectDetail extends ProjectSummary {
  brief: { topic?: string; links?: string; length?: number; themes?: string; tone?: string; voice?: string; provider?: string; notes?: string; draftVoice?: boolean; series?: string; genre?: string }
  history: HistoryItem[]; script: string; shots: number; voice: { provider?: string; voice?: string; ref_audio?: string }
  music: string | null; publish: { title?: string; description?: string; hashtags?: string[] }; sources: string
  stills: string[]; jobs: Job[]; approved_version?: number | null; credits: string; sheet: string | null
  checks: { passed: boolean; rows: CheckRow[] } | null
  board?: BoardShot[]; sets?: string[]; story_info?: Story | null
  pitches?: Pitch[]; picked?: { title: string; script: string; edited: boolean } | null
}
// detail() returns versions as a list (summary() as a count): keep both readable
export type ProjectFull = Omit<ProjectDetail, 'versions'> & { versions: Version[] }

export interface RiskItem { id: string; level: Level; area: string; detail: string; fix: string; source: 'auto' | 'claude'; ack?: { t: string; note: string } | null }

export interface IdeaRun { id: string; created?: string; opts: { cats?: string[]; eras?: string[]; keyword?: string; count?: number; geo?: string }; note: string; status: JobStatus; count: number }
export interface Idea {
  title_en?: string; title_vi?: string; era?: string; hook_en?: string; summary_vi?: string; why_hot_vi?: string; hot_links?: string[]
  category?: string; genre?: string; sources?: ({ title?: string; url?: string } | string)[]; fit?: number; fit_vi?: string; risk?: Level; risk_vi?: string
  worlds?: string[]; length?: number; score?: Record<string, number>; total?: number; concept_en?: string
}

export interface SampleRow { name: string; duration?: number; shots?: number; per_min?: number; first?: number; wpm?: number; lufs?: number; measured?: string; seen: boolean; hook: string }
export interface SampleShot { i: number; t0: number; t1: number; len: number; luma?: number; spread?: number }
export interface CompareRow { metric: string; ours: number | string | null; sample: number | string | null; verdict: string }
export interface SampleDetail {
  name: string; md: string; sheet: boolean; dir: string
  profile: {
    duration?: number; width?: number; height?: number; measured?: string; audio?: { lufs?: number }
    pace?: { shots?: number; first?: number; first5_avg?: number; cuts_first5?: number; mean?: number; median?: number; longest?: number; over5?: number; cv?: number; per_min?: number }
    light?: { mean_luma?: number; mean_spread?: number; dark_share?: number; flat_share?: number }
    shots?: SampleShot[]; speech?: { words?: number; wpm?: number; hook?: string; transcript?: string }
    seen?: { sizes?: Record<string, number>; angles?: Record<string, number>; text_on_things?: string[]; night_shots?: number; dialogue_lines?: number; notes?: string }
  }
  compares: { slug: string; made?: string; rows: CompareRow[]; story?: Story | null }[]
}

// ---------------------------------------------------------------- transport
export class ApiError extends Error { constructor(msg: string, public status: number) { super(msg) } }

export async function api<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch('/api/' + path, body !== undefined
    ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' }
    : { credentials: 'same-origin' })
  let j: any = null
  try { j = await r.json() } catch { /* empty body */ }
  if (r.status === 401 && !path.startsWith('auth/')) window.dispatchEvent(new Event('auth-required'))
  if (!r.ok) throw new ApiError(j?.error || `Lỗi ${r.status}`, r.status)
  return j as T
}

/** URL of a project file (video, board, still). Offline it is served by server.py; on the web /files streams it from Neon. */
export const fileUrl = (slug: string, path: string) => `/files/${encodeURIComponent(slug)}/${path.split('/').map(encodeURIComponent).join('/')}`
/** A link that saves the file (on the web the server then names it and marks it as an attachment). */
export const downloadUrl = (slug: string, path: string) => fileUrl(slug, path) + '?dl=1'
export const sampleFileUrl = (name: string, file: 'sheet.jpg' | 'profile.md' | 'profile.json') => `/sfiles/${encodeURIComponent(name)}/${file}`

// ---------------------------------------------------------------- queries (polling)
const poll = <T,>(key: QueryKey, path: string | null, ms: number, enabled = true) =>
  useQuery<T>({ queryKey: key, queryFn: () => api<T>(path!), refetchInterval: ms, enabled: enabled && !!path, retry: 1 })

export const useStatus = () => poll<Status>(['status'], 'status', 30000)
export const useProjects = () => poll<ProjectSummary[]>(['projects'], 'projects', 4000)
export const useProject = (slug?: string) => poll<ProjectFull>(['project', slug], slug ? `projects/${slug}` : null, 3000)
export const useRisk = (slug?: string) => poll<RiskItem[]>(['risk', slug], slug ? `projects/${slug}/risk` : null, 5000)
export const useJobs = () => poll<Job[]>(['jobs'], 'jobs', 2500)
export const useIdeaRuns = () => poll<IdeaRun[]>(['ideas'], 'ideas', 3000)
export const useIdeas = (id?: string | null, enabled = true) => poll<{ ideas: Idea[]; trend_errors: string[] }>(['ideas', id], id ? `ideas/${id}` : null, 15000, enabled)
export const useSamples = () => poll<{ root: string; samples: SampleRow[] }>(['samples'], 'samples', 5000)
export const useSample = (name?: string) => poll<SampleDetail>(['sample', name], name ? `samples/${name}` : null, 5000)
export const useLog = (id: string | null) => poll<{ log: string }>(['log', id], id ? `jobs/${id}/log` : null, 2000)

/** POST an action, toast the result, refresh what it touched. */
export function useAction() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ path, body }: { path: string; body?: unknown; ok?: string }) => api<any>(path, body ?? {}),
    onSuccess: (_d, v) => { if (v.ok) toast.success(v.ok); qc.invalidateQueries() },
    onError: (e: Error) => toast.error(e.message),
  })
}

/** Upload a reference video. Offline: raw bytes to server.py. Web: in chunks to Neon, then register it. */
export async function uploadSample(name: string, file: File, mode: Status['mode'], onProgress?: (p: number) => void, measure = false) {
  if (mode === 'web') {
    const u = await api<{ key: string; chunk: number }>('samples/upload-url', { name, file: file.name, size: file.size, type: file.type })
    for (let at = 0, n = 0; at < file.size; at += u.chunk, n++) {
      await api('samples/chunk', { key: u.key, n, data: await base64(file.slice(at, at + u.chunk)) })
      onProgress?.(Math.round((Math.min(file.size, at + u.chunk) / file.size) * 100))
    }
    return api<{ name: string; job: string }>('samples', { name, key: u.key, measure })
  }
  return new Promise<{ name: string; job: string }>((res, rej) => {
    const x = new XMLHttpRequest(); x.open('POST', `/api/samples/upload?name=${encodeURIComponent(name)}&file=${encodeURIComponent(file.name)}${measure ? '&measure=1' : ''}`)
    x.upload.onprogress = e => e.lengthComputable && onProgress?.(Math.round((e.loaded / e.total) * 100))
    x.onload = () => { let j: any = null; try { j = JSON.parse(x.responseText) } catch { /* not JSON */ }
      x.status < 300 ? res(j) : rej(new Error(j?.error || `Tải lên lỗi ${x.status}`)) }
    x.onerror = () => rej(new Error('Mất kết nối khi tải lên')); x.send(file)
  })
}

const base64 = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result).split(',')[1] ?? '')
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})
