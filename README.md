<p align="center">
  <img src="public/brand/BeeRoute-192.png" alt="" width="96" height="96">
</p>

<h1 align="center">BeeRoute</h1>

<p align="center"><b>Tối ưu tuyến giao hàng</b> — cho người chạy xe máy, dùng một tay, ngay ngoài đường.</p>

---

Mỗi sáng một shipper ở TP.HCM nhận 5–10 điểm giao và phải tự nghĩ xem đi điểm nào
trước. BeeRoute làm việc đó: chọn các công ty cần giao, bấm **Tối ưu tuyến**, app
xếp thứ tự **gần trước, xa sau**, rồi mở thẳng tuyến đó trên Google Maps để chạy.
Giao xong, chuyến được lưu lại kèm ảnh phiếu, để tra cứu theo ngày.

BeeRoute ra đời để chính người viết nó dùng hằng ngày — hai chuyến mỗi ngày, trên
điện thoại. Mọi quyết định giao diện đều xuất phát từ đó: nút to, đặt ở dưới đáy
màn hình cho ngón cái, chữ đọc được ngoài nắng.

## Làm được gì

**Xếp tuyến**
- Điểm xuất phát lấy từ GPS lúc bấm, từ link Google Maps, hoặc tự điền sẵn điểm
  mặc định (thường là kho) đặt trong Cài đặt.
- Xếp thứ tự gần trước, xa sau: từ điểm xuất phát tới điểm gần nhất, rồi luôn tới
  điểm gần điểm vừa giao nhất.
- Mở cả tuyến trên Google Maps bằng một nút, tự chia chặng khi quá giới hạn điểm
  dừng của Maps; hoặc mở từng điểm một.
- Hiện khoảng cách từng chặng, số điện thoại bấm là gọi, và ghi chú của từng nơi.

**Danh bạ công ty**
- Thêm công ty bằng cách **dán link Google Maps** — tên và toạ độ lấy thẳng từ link.
- Nhiều người liên hệ mỗi nơi, ghi chú việc cần làm khi tới, và một ảnh **mã vào cổng**.
- Gom công ty thành **nhóm** (theo khu vực, theo tuyến), xổ ra như ngăn kéo.
- Tìm **không cần gõ dấu** — "dai hoa" ra "Đại Hoa" — theo tên, địa chỉ, người liên
  hệ hay số điện thoại.
- **Gộp công ty trùng** thành một, kéo theo cả liên hệ, ghi chú và lịch sử chuyến.

**Lịch chuyến**
- Lưu mỗi tuyến thành một chuyến theo ngày, buổi sáng hoặc chiều.
- Đánh dấu đã giao từng điểm (tự ghi giờ), có lấy mẫu hay không, ghi chú giao hàng.
- Chụp ảnh chứng từ ngay trong app — đơn hàng, biên nhận, phiếu xuất kho, mẫu — ảnh
  tự nén trước khi tải lên.
- Lịch tháng đánh dấu bằng màu ngày nào có chuyến, chuyến **đi tỉnh xa**, ngày có
  **lấy mẫu**.

Và: giao diện sáng / tối, đăng nhập bằng Google.

## Vài lựa chọn có chủ ý

**Không có bản đồ trong app.** Google Maps đã làm việc dẫn đường tốt hơn bất cứ thứ
gì tự dựng. BeeRoute chỉ lo phần Maps không làm: thứ tự các điểm, và mọi thứ cần
biết khi đứng trước cổng.

**Không dùng dịch vụ tra địa chỉ.** Người dùng vốn tìm địa điểm trên Google Maps
trước rồi mới thêm vào app, mà link Maps đã chứa sẵn cả tên lẫn toạ độ chính xác.
Một bộ tra địa chỉ thứ hai chỉ tạo thêm cơ hội để hai bên lệch nhau — và nó từng xảy
ra: tra ngược toạ độ một xưởng may ra tên một trường học gần đó, rồi cái tên sai ấy
dẫn tài xế đi lạc. Giờ app đọc link bằng regex, ngay trên trình duyệt, không gọi
mạng.

**Gần trước, xa sau — không phải "ngắn nhất".** Bản đầu tìm thứ tự có tổng quãng
đường ngắn nhất, rồi thêm cả luật ưu tiên giao bên phải đường. Thử với tuyến thật
thì thứ tự "ngắn nhất trên giấy" hay bắt chạy thẳng ra điểm xa nhất rồi giao ngược
về, bên trái đường, chờ đèn qua đường lớn mãi. Dữ liệu đường thật (OSRM, Valhalla)
cũng không xếp ra cách người chạy thật đi. Nên thuật toán giờ cố ý đơn giản: mỗi
bước chỉ nhìn một chặng tới, và chính vì thế mà **đoán trước được từ yên xe**.
Khoảng cách là đường chim bay, chỉ dùng để xếp thứ tự; quãng đường thật do Google
Maps tính.

**Dữ liệu của ai người nấy thấy.** Mọi bảng đều bật Row Level Security. Lịch sử
chuyến và ảnh chứng từ — có tên khách, có chữ ký — chỉ chủ tài khoản đọc được; ảnh
nằm trong bucket private, mở bằng link có hạn một giờ.

## Công nghệ

| Phần | Dùng |
|---|---|
| Giao diện | Next.js 16 (App Router), React 19, TypeScript strict |
| Style | Tailwind CSS v4, shadcn/ui, font Be Vietnam Pro |
| Dữ liệu | Supabase — Postgres, Row Level Security, Auth (Google), Storage |
| Form | react-hook-form + zod |
| Test | vitest cho toàn bộ logic thuần: xếp tuyến, đọc link Maps, tạo link Maps, ngày giờ VN, nén ảnh, tìm kiếm, gom nhóm |
| Deploy | Vercel + Supabase, cùng đặt ở Singapore |

Supabase là dịch vụ ngoài duy nhất. Không API key bản đồ, không dịch vụ tra địa chỉ.

## Trạng thái

MVP cho một người dùng thật, đang chạy hằng ngày. Chưa làm nhiều tài khoản dùng
chung, chưa có thống kê, chưa dùng được offline — danh sách đầy đủ những gì để sau
nằm ở mục 12 của [CLAUDE.md](CLAUDE.md).

## Tài liệu

| File | Nội dung |
|---|---|
| [docs/setup.md](docs/setup.md) | Chạy trên máy, tạo Supabase, bật đăng nhập Google, deploy Vercel |
| [docs/design.md](docs/design.md) | Quyết định thiết kế, bảng màu, design tokens |
| [docs/database.md](docs/database.md) | Schema, RLS, và lý do đằng sau từng bảng |
| [CLAUDE.md](CLAUDE.md) | Đặc tả đầy đủ và quy tắc làm việc trên codebase |
