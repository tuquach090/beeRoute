<p align="center">
  <img src="public/brand/BeeRoute-192.png" alt="" width="96" height="96">
</p>

<h1 align="center">BeeRoute</h1>

<p align="center"><b>Tối ưu tuyến giao hàng</b> — cho người chạy xe máy, dùng một tay trên điện thoại.</p>

---

Chọn các điểm cần giao, bấm **Tối ưu tuyến**: BeeRoute xếp thứ tự **gần trước, xa
sau** rồi mở thẳng tuyến đó trên Google Maps. Giao xong, chuyến được lưu lại kèm ảnh
chứng từ để tra cứu theo ngày. App được làm cho một shipper ở TP.HCM dùng hằng ngày.

## Tính năng

- **Xếp tuyến** từ GPS, link Google Maps hoặc điểm xuất phát mặc định; mở cả tuyến
  hay từng điểm trên Google Maps.
- **Danh bạ công ty**: thêm bằng cách dán link Google Maps, nhiều người liên hệ, ảnh
  mã vào cổng, gom nhóm, gộp công ty trùng, tìm không cần gõ dấu ("kho tan binh" ra
  "Kho Tân Bình").
- **Lịch chuyến**: lưu theo ngày và buổi, đánh dấu đã giao, lấy mẫu, chụp ảnh chứng
  từ ngay trong app; lịch tháng đánh dấu chuyến đi tỉnh xa và ngày có lấy mẫu.

## Lựa chọn có chủ ý

- **Không bản đồ trong app, không dịch vụ tra địa chỉ** — Google Maps lo dẫn đường,
  toạ độ lấy thẳng từ link Maps người dùng dán vào.
- **Gần trước, xa sau thay vì "ngắn nhất"** — thứ tự ngắn nhất trên giấy hay bắt
  chạy ra điểm xa nhất rồi giao ngược về; cách đơn giản này đoán trước được từ yên xe.
- **Dữ liệu ai người nấy thấy** — Row Level Security trên mọi bảng, ảnh chứng từ
  trong bucket private.

## Công nghệ

Next.js 16 · TypeScript · Tailwind CSS v4 · shadcn/ui · Supabase (Postgres, Auth,
Storage) · vitest · Vercel

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/setup.md](docs/setup.md) | Cài đặt, Supabase, đăng nhập Google, deploy |
| [docs/design.md](docs/design.md) | Thiết kế, bảng màu |
| [docs/database.md](docs/database.md) | Schema, RLS |
| [CLAUDE.md](CLAUDE.md) | Đặc tả đầy đủ |
