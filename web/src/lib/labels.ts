import type { JobKind, JobStatus, ProjectStatus, Level } from './api'

export const STATUS: Record<ProjectStatus, string> = {
  pitch: 'Chờ duyệt kịch bản', new: 'Mới', writing: 'Claude đang viết', checking: 'Đang kiểm tra', rendering: 'Đang render', draft: 'Chờ render',
  review: 'Chờ duyệt', changes: 'Cần sửa', approved: 'Đã duyệt', failed: 'Lỗi',
}
export const STATUS_TONE: Record<ProjectStatus, Tone> = {
  pitch: 'warning', new: 'neutral', writing: 'info', checking: 'info', rendering: 'violet', draft: 'neutral', review: 'warning', changes: 'danger', approved: 'success', failed: 'danger',
}
export const KIND: Record<JobKind, string> = {
  pitch: 'Đề xuất kịch bản', create: 'Viết kịch bản', revise: 'Sửa theo góp ý', render: 'Render', risk: 'Kiểm tra rủi ro', ideas: 'Tìm ý tưởng',
  sample: 'Phân tích video mẫu', compare: 'So với video mẫu', lessons: 'Rút bài học',
}
export const JST: Record<JobStatus, string> = { queued: 'Đang chờ', running: 'Đang chạy', done: 'Xong', failed: 'Lỗi', cancelled: 'Đã hủy' }
export const JST_TONE: Record<JobStatus, Tone> = { queued: 'warning', running: 'info', done: 'success', failed: 'danger', cancelled: 'neutral' }
export const LEVEL: Record<Level, string> = { high: 'Cao', warn: 'Cảnh báo', ok: 'Đạt' }
export const LEVEL_TONE: Record<Level, Tone> = { high: 'danger', warn: 'warning', ok: 'success' }
export type Tone = 'neutral' | 'info' | 'violet' | 'warning' | 'danger' | 'success' | 'primary'

export const THEMES = ['urban', 'countryside', 'trenches', 'ancient', 'medieval', 'desert', 'forest', 'snow', 'jungle', 'beach', 'east_asia', 'frontier', 'olympus', 'sea', 'interior']
export const CITY_THEMES = ['lib_apartment_hall', 'lib_subway', 'lib_store24', 'lib_home', 'lib_cartoon_street', 'lib_suburb', 'urban', 'interior']
export const WHATIF_THEMES = ['lib_home', 'lib_cartoon_street', 'lib_suburb', 'lib_store24', 'lib_subway', 'lib_apartment_hall', 'interior', 'urban', 'forest', 'beach', 'snow']
export const TRY_THEMES = ['lib_castle_night', 'lib_village', 'lib_temple', 'lib_bridge', 'lib_mountains']
export const THEME_NAMES: Record<string, string> = {
  lib_castle_night: 'Lâu đài ban đêm', lib_village: 'Làng', lib_temple: 'Đền', lib_bridge: 'Cây cầu', lib_mountains: 'Núi',
  lib_apartment_hall: 'Hành lang chung cư', lib_subway: 'Ga tàu điện', lib_store24: 'Cửa hàng 24 giờ', lib_home: 'Trong nhà',
  lib_cartoon_street: 'Phố xá', lib_suburb: 'Nhà ngoại ô', urban: 'Đô thị', interior: 'Phòng khác', forest: 'Rừng', beach: 'Bãi biển', snow: 'Núi tuyết',
}
export const GENRES: [string, string][] = [['', 'Claude chọn theo cốt truyện'], ['mystery', 'Bí ẩn'], ['horror', 'Kinh dị'], ['comedy', 'Hài']]
/** Both story series run 2-3 minutes. */
export const LENGTHS: [number, string, string][] = [[120, '~2 phút', '330–380'], [150, '~2,5 phút', '410–470'], [170, '~2 phút 50', '470–510']]
/** Try to Best: 40 s = format A (Boss vs Leader, almost no words), 55 s = format B (captioned tale). */
export const TRY_LENGTHS: [number, string, string][] = [[40, '~40 giây · Boss vs Leader', '5–15'], [55, '~55 giây · Kể bằng chữ', '100–140']]
export const TONES: [string, string][] = [['', 'Claude tự chọn theo câu chuyện'], ['curious, punchy', 'Tò mò, dồn dập'], ['funny, ironic', 'Hài hước, mỉa mai'],
  ['dramatic, tense', 'Kịch tính'], ['warm, moving', 'Ấm áp, cảm động'], ['epic', 'Hùng tráng']]
export const PROVIDERS: [string, string, string][] = [['chatterbox', 'Chatterbox', 'Tự nhiên, miễn phí bản quyền, chậm trên CPU'],
  ['kokoro', 'Kokoro', 'Nhanh, giọng đơn giản hơn'], ['elevenlabs', 'ElevenLabs', 'Cần khóa API và gói trả phí']]

/** The 25 preset voices of VieNeu-TTS v3 Turbo (Vietnamese, offline): [name, gender, region, style]. Picking one makes the video Vietnamese ("lang": "vi"). */
export const VIENEU_VOICES: [string, string, 'Bắc' | 'Trung' | 'Nam', string][] = [
  ['Hải Đăng', 'Nam', 'Bắc', 'Tự nhiên'], ['Phạm Tuyên', 'Nam', 'Bắc', 'Tự nhiên'], ['Adam bựa', 'Nam', 'Bắc', 'Tự nhiên'], ['Xuân Vĩnh', 'Nam', 'Bắc', 'Tự nhiên'],
  ['Quốc Tuấn', 'Nam', 'Bắc', 'Tự nhiên'], ['Thiện Minh', 'Nam', 'Bắc', 'Kể chuyện'], ['Thanh Bình', 'Nam', 'Bắc', 'Kể chuyện'], ['Thiền Tâm Đức', 'Nam', 'Bắc', 'Kể chuyện'],
  ['Minh Đức', 'Nam', 'Bắc', 'Tin tức'], ['Trúc Ly', 'Nữ', 'Bắc', 'Tự nhiên'], ['Đoan Trang', 'Nữ', 'Bắc', 'Tự nhiên'], ['Ngọc Huyền', 'Nữ', 'Bắc', 'Tự nhiên'],
  ['Ngọc Linh', 'Nữ', 'Bắc', 'Kể chuyện'], ['Quỳnh Anh', 'Nữ', 'Bắc', 'Đọc truyện'], ['Mai Anh', 'Nữ', 'Bắc', 'Tin tức'],
  ['Quang Sơn', 'Nam', 'Trung', 'Tự nhiên'], ['Ngọc Trân', 'Nữ', 'Trung', 'Tự nhiên'],
  ['Adam', 'Nam', 'Nam', 'Tự nhiên'], ['Thái Sơn', 'Nam', 'Nam', 'Kể chuyện'], ['Đức Trí', 'Nam', 'Nam', 'Đọc truyện'], ['Minh Triết', 'Nam', 'Nam', 'Tin tức'],
  ['Thục Đoan', 'Nữ', 'Nam', 'Kể chuyện'], ['Mỹ Duyên', 'Nữ', 'Nam', 'Đọc truyện'], ['Kim Thanh', 'Nữ', 'Nam', 'Đọc truyện'], ['Thùy Dung', 'Nữ', 'Nam', 'Tin tức'],
]
export const VIENEU_DEFAULT = 'Thiện Minh'

export const IDEA_CATS: Record<string, string> = { whatif: 'Nếu một ngày', incity: 'In City' }
/** Also names the groups of searches made before the true-story format was dropped from the dashboard. */
export const IDEA_CAT_NAMES: Record<string, string> = { ...IDEA_CATS, worldhistory: 'Lịch sử Thế giới', history: 'Lịch sử · anh hùng · trận chiến', crime: 'Vụ án', drama: 'Trend / drama đang hot' }
export const IDEA_ERAS: Record<string, string> = { ancient: 'Cổ đại', medieval: 'Trung cổ', sail: 'Thời đại hàng hải', modern: 'Thế chiến & hiện đại' }
export const SCORE_VI: Record<string, string> = { relatable: 'Gần gũi', paradox: 'Nghịch lý', picture: 'Hình ảnh lạ', debate: 'Tranh luận', concept: 'Khái niệm' }

export const VERDICT: Record<string, [string, Tone]> = {
  ok: ['khớp', 'success'], 'too high': ['cao hơn mẫu', 'warning'], 'too low': ['thấp hơn mẫu', 'warning'],
  higher: ['cao hơn mẫu', 'warning'], lower: ['thấp hơn mẫu', 'warning'], '–': ['–', 'neutral'],
}
export const METRIC_VI: Record<string, string> = {
  'first shot (s)': 'Cảnh đầu (s)', 'avg shot, first 5 s (s)': 'TB cảnh trong 5 s đầu (s)', 'cuts in first 5 s': 'Số lần cắt trong 5 s đầu',
  'mean shot (s)': 'Độ dài cảnh TB (s)', 'longest shot (s)': 'Cảnh dài nhất (s)', 'cuts a minute': 'Số cắt / phút',
  'evenness (cv; higher = more varied)': 'Độ biến thiên nhịp (cao = đa dạng)', brightness: 'Độ sáng', contrast: 'Độ tương phản',
  'dark shots (share)': 'Tỉ lệ cảnh tối', 'words a minute': 'Từ / phút', 'loudness (LUFS)': 'Âm lượng (LUFS)',
  'tight shots (close/detail/pov/ots share)': 'Tỉ lệ cảnh cận',
}
export const SIZE_VI: Record<string, string> = { close: 'Cận', detail: 'Chi tiết', pov: 'Góc nhìn NV', ots: 'Qua vai', medium: 'Trung', full: 'Toàn thân', wide: 'Toàn', two: 'Hai người' }
