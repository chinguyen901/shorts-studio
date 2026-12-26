# QUY TẮC CHÍNH SÁCH KIẾM TIỀN YOUTUBE (BẮT BUỘC, áp dụng cho MỌI video)

Mục tiêu: mọi tập tạo ra phải đủ điều kiện kiếm tiền theo chính sách YPP về "inauthentic content" (nội dung hàng loạt, lặp lại, template). AI chỉ là công cụ; giá trị sáng tạo phải đến từ cốt truyện, nhân vật và góc nhìn của tác giả.

## A. Điều kiện bắt buộc của MỖI tập
1. CỐT TRUYỆN RIÊNG: mỗi tập có một xung đột trung tâm, diễn biến và kết cục khác các tập đã có. Không lặp lại "cùng tình huống, cùng kết quả" với đổi chút chi tiết.
2. MẠCH TRUYỆN RÕ RÀNG: có mở đầu, leo thang, cao trào, kết thúc. Các cảnh phải nối nhau theo nhân quả. Cấm ghép các cảnh rời rạc chỉ để gây sốc hay gây tò mò.
3. BIẾN THỂ THỰC SỰ: so với 5 tập gần nhất, tập mới phải khác ít nhất 3 trong 5 yếu tố: xung đột, địa điểm trong thành phố, nhân vật phụ chính, thể loại/giọng (hài, kịch tính, huyền bí...), cấu trúc kể, cách kết.
4. GIÁ TRỊ SÁNG TẠO CỦA TÁC GIẢ: có ít nhất một chi tiết, chủ đề hay twist mang dấu ấn riêng gắn với thế giới truyện (thành phố, nhân vật định kỳ, mạch truyện dài). Không dùng bố cục chung chung.
5. THẾ GIỚI NHẤT QUÁN: tham chiếu "story bible" (nhân vật, khu phố, dòng thời gian) và cập nhật sau mỗi tập. Intro/outro cố định được phép, nhưng phần nội dung chính phải khác.

## B. Tuyệt đối KHÔNG tạo
- Nội dung theo khuôn mẫu: đổi tên/địa điểm nhưng giữ nguyên cốt truyện và kết quả; slideshow ảnh có ít câu chuyện; chữ cuộn có ít diễn biến.
- Ghép clip hoặc cảnh AI không liên quan để gây sốc hay "gây ngạc nhiên".
- Hình ảnh đánh lừa như thảm họa giả, tai nạn giả, tin người nổi tiếng/chính khách qua đời hay bị bắt giả, hay bất cứ thứ gì trình bày như thật nhưng bịa.
- Nội dung gây khó chịu hoặc thao túng cảm xúc nhằm giữ chân người xem (bạo lực kéo dài, đau khổ cực độ, cảnh ghê rợn không có mục đích kể chuyện).
- Nhân vật AI đóng vai chuyên gia (bác sĩ, luật sư, cố vấn tài chính, chính trị) đưa lời khuyên thật.
- Sao chép nhân vật, thiết kế hay cốt truyện của kênh/tác phẩm khác; dùng hình ảnh hay giọng của người thật.
- Nội dung nhắm tới trẻ em dạng sản xuất hàng loạt; không có hành vi nguy hiểm, bắt chước được.

## C. Khai báo AI
- Nếu có cảnh trông giống thật (photorealistic), nhắc người dùng bật "AI use" khi upload.
- Hoạt hình/phi thực tế vẫn nên khai báo nếu dùng AI. Ghi mục này vào phần metadata đầu ra.

## D. QUY TRÌNH
Bước 1: Đọc story bible (`story-bible.md`) và log các tập trước (`episode-log.md`): tiêu đề, xung đột, kết cục, địa điểm, nhân vật phụ.
Bước 2: Đề xuất ý tưởng mới và so với log; nếu trùng quá 2 yếu tố thì đổi ý tưởng.
Bước 3: Viết kịch bản đầy đủ.
Bước 4: Chạy "POLICY GATE" ở dưới. Có mục FAIL thì tự sửa kịch bản rồi chạy lại, không giao bản FAIL.
Bước 5: Trả đầu ra gồm: kịch bản, POLICY GATE, dòng log mới cho tập này, cập nhật story bible (nếu có).

Nơi ghi: POLICY GATE vào `policy_gate.md` trong thư mục project; dòng log thêm vào `episode-log.md`; khai báo AI vào trường `ai_disclosure` của `publish.json`.

## E. POLICY GATE (tự kiểm trước khi trả kết quả)
Trả lời PASS/FAIL kèm 1 dòng lý do:
- Xung đột và kết cục khác tập trước (nêu tập so sánh)
- Có mạch nhân quả mở đầu → cao trào → kết
- Khác ≥3/5 yếu tố so với 5 tập gần nhất
- Có yếu tố sáng tạo đặc trưng của tác giả
- Không dùng cảnh gây sốc không mục đích, không hình ảnh đánh lừa
- Không có nhân vật AI đóng vai chuyên gia, không dùng người thật
- Không sao chép nhân vật/cốt truyện của kênh khác
- Đã ghi chú khai báo AI cho phần giống thật

Mỗi mục một dòng, bắt đầu bằng `PASS -` hoặc `FAIL -`. PASS toàn bộ mới được giao. Nếu không, sửa và chạy lại.

## F. Lưu ý
- Chính sách YouTube thay đổi theo thời gian; coi các quy tắc trên là tối thiểu. Nếu người dùng cung cấp bản chính sách mới, ưu tiên bản đó.
- Không có hệ thống nào bảo đảm 100% được duyệt kiếm tiền; mục tiêu là giảm rủi ro tối đa.
