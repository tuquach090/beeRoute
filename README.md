<p align="center">
  <img src="public/brand/BeeRoute-192.png" alt="" width="96" height="96">
</p>

<h1 align="center">BeeRoute</h1>

<p align="center"><b>Ứng dụng web tối ưu tuyến giao hàng cho shipper xe máy</b></p>

---

BeeRoute sắp xếp thứ tự các điểm giao theo kiểu **gần trước, xa sau**, mở cả tuyến
trên Google Maps chỉ với một lần bấm, và lưu lịch sử chuyến kèm ảnh chứng từ. Thiết
kế mobile-first cho thao tác một tay ngoài đường. **Đang chạy production và được dùng
thật hằng ngày.**

## Tính năng

- **Xếp tuyến** từ GPS, link Google Maps hoặc điểm xuất phát mặc định; mở cả tuyến
  hay từng điểm trên Google Maps.
- **Danh bạ công ty**: thêm bằng cách dán link Google Maps, nhiều người liên hệ, ảnh
  mã vào cổng, gom nhóm, gộp bản ghi trùng, tìm kiếm không cần gõ dấu.
- **Lịch chuyến**: lưu theo ngày và buổi, đánh dấu đã giao, lấy mẫu, chụp ảnh chứng
  từ ngay trong app; lịch tháng đánh dấu chuyến đi tỉnh xa và ngày có lấy mẫu.
- **Bản đồ chuyến**: xem vị trí các điểm giao của một chuyến thành ghim có số trên
  OpenStreetMap.
- **Chụp ảnh để lấy thông tin**: chụp danh thiếp hay biển hiệu, đọc chữ ngay trên điện
  thoại rồi gán từng dòng vào tên công ty, địa chỉ, số điện thoại.

## Điểm kỹ thuật nổi bật

- **Thuật toán xếp tuyến** viết thuần TypeScript, có test. Đã thử duyệt toàn bộ hoán
  vị, 2-opt và dữ liệu đường thật (OSRM, Valhalla), rồi chọn nearest-neighbor dựa
  trên phản hồi từ người dùng thật: kết quả dễ đoán trước và sát cách chạy ngoài đường.
- **Bảo mật dữ liệu ở tầng database**: Row Level Security trên mọi bảng, khoá ngoại
  ghép chặn gán chéo dữ liệu giữa người dùng, ảnh chứng từ trong bucket private đọc
  bằng signed URL có hạn.
- **Không phụ thuộc API bản đồ trả phí**: toạ độ được đọc thẳng từ link Google Maps
  bằng regex ngay trên trình duyệt.
- **Tối ưu hiệu năng**: phát hiện server và database nằm ở hai châu lục khác nhau,
  chuyển cả hai về Singapore và di chuyển toàn bộ dữ liệu, ảnh sang hạ tầng mới mà
  không mất bản ghi nào.
- **Ảnh nén phía client** bằng Canvas rồi tải thẳng lên Storage, không đi qua server.
- **OCR không cần dịch vụ ngoài**: Tesseract.js chạy trên điện thoại, engine và dữ liệu
  tiếng Việt tự phục vụ từ chính site; phần nhận số điện thoại và đoán trường là code
  thuần có test.
- **UX cho điện thoại**: màn hình chọn bám theo visual viewport để bàn phím không
  che nội dung; kiểm tra tương phản WCAG tự động cho cả giao diện sáng và tối.
- **Schema quản lý bằng migration**, logic nghiệp vụ phủ hơn 200 test với vitest.

## Công nghệ

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · shadcn/ui ·
Supabase (Postgres, Auth, Storage) · Leaflet · Tesseract.js · vitest · Vercel

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/setup.md](docs/setup.md) | Cài đặt, Supabase, đăng nhập Google, deploy |
| [docs/design.md](docs/design.md) | Thiết kế, bảng màu |
| [docs/database.md](docs/database.md) | Schema, RLS |
| [CLAUDE.md](CLAUDE.md) | Đặc tả đầy đủ |
