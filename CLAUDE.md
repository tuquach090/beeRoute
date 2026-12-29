# CLAUDE.md – BeeRoute (MVP)

> File này hướng dẫn Claude Code xây dựng BeeRoute. Đọc hết trước khi viết dòng code đầu tiên.
> Ngôn ngữ giao tiếp với chủ dự án: **tiếng Việt**, xưng hô thân mật, ngắn gọn.
>
> Cập nhật 18/10/2026, sau khi xong Giai đoạn 0–5. Các mục mô tả **hiện trạng**, không
> phải dự định. Chỗ nào code khác file này thì code đúng — sửa file này lại.

---

## 1. Bối cảnh

- **BeeRoute** là ứng dụng web giúp người giao hàng **sắp xếp thứ tự các điểm giao theo kiểu gần trước, xa sau** (mục 6.2), rồi mở tuyến đã sắp trên Google Maps để chạy.
- Giai đoạn này là **MVP cho chính chủ dự án dùng hằng ngày** (một shipper chạy xe máy ở TP.HCM, mỗi ngày 2 chuyến, mỗi chuyến khoảng 5–10 điểm). Chưa làm multi-tenant, chưa làm SaaS.
- Người dùng chủ yếu thao tác **trên điện thoại, một tay, ngoài đường**. Mọi quyết định UI phải ưu tiên điều này.

## 2. Công nghệ

| Phần | Lựa chọn |
|---|---|
| Frontend | **Next.js 16** (App Router), **TypeScript** strict |
| Style | **Tailwind CSS v4** (cấu hình bằng `@theme` trong CSS, không có `tailwind.config`) |
| Component | **shadcn/ui** — preset `radix-nova`, code nằm trong `src/components/ui/` |
| Backend/DB | **Supabase**: Auth (Google OAuth) + Postgres + Row Level Security |
| Kết nối Supabase | `@supabase/supabase-js` + `@supabase/ssr` (cookie-based session) |
| Form | `react-hook-form` + `zod` |
| Test | `vitest` cho toàn bộ logic thuần |
| Bản đồ | **Leaflet** + ảnh nền OpenStreetMap — chỉ ở trang bản đồ chuyến (thêm 08/12/2026) |
| Đọc chữ từ ảnh | **Tesseract.js** (OCR chạy ngay trên điện thoại, không AI) — chỉ ở trang tạo công ty (thêm 13/12/2026) |
| Deploy | Vercel (FE) + Supabase Cloud (gói free) |

Không thêm thư viện ngoài danh sách này nếu chưa hỏi chủ dự án.

**Supabase là dịch vụ ngoài duy nhất.** Không gọi API bản đồ, geocoding hay gì khác.
Dùng cả Auth, Postgres và **Storage** (ảnh chứng từ giao hàng).

**Ngoại lệ thứ nhất (thêm 02/12/2026): OSRM**, và **chỉ khi người dùng chọn "Tối ưu
đường thật"** ở trang tối ưu (mục 6.4). Cách xếp "Gần trước" không gọi dịch vụ ngoài
nào ngoài Supabase. Gọi OSRM luôn đi qua server của mình, không từ trình duyệt.

**Ngoại lệ thứ hai (thêm 08/12/2026): ảnh nền bản đồ OpenStreetMap**
(`tile.openstreetmap.org`), chỉ ở trang bản đồ chuyến (mục 5.5). Trình duyệt tải ảnh
nền trực tiếp; server OSM thấy **vùng bản đồ đang xem**, không thấy toạ độ các điểm —
ghim do Leaflet vẽ ngay trên trình duyệt. Dùng nhẹ, có ghi công OSM, đúng chính sách
của họ; dùng nhiều thì chuyển sang nhà cung cấp ảnh nền khác.

**Tesseract.js không phải dịch vụ ngoài**: engine (worker + WASM) được `postinstall`
(`scripts/copy-ocr-assets.mjs`) chép từ `node_modules` vào `public/ocr/engine/`
(gitignore), dữ liệu tiếng Việt **bản chuẩn** `vie.traineddata` (chủ dự án chọn hơn bản
"fast" 0.5MB vì đọc dấu tốt hơn) được **commit** nén ở `public/ocr/lang/vie.traineddata.gz`
(3.8MB). Mọi file đều tải từ chính site, không CDN; ảnh không rời điện thoại, không lưu.
`ocr/` được loại khỏi matcher của middleware như `brand/` — file mã nguồn mở, không bí mật.

Hai chỗ lệch so với cách làm thông thường, có lý do:

- **Không dùng `@hookform/resolvers`.** Peer dependency của nó đòi zod v3, trong khi
  `shadcn` kéo zod v4 — xung đột không gỡ được. Thay bằng
  `src/lib/validation/zod-resolver.ts`, khoảng 30 dòng.
- **`cacheComponents` tắt** trong `next.config.ts`. Mọi màn hình đều nằm sau đăng nhập và
  đọc dữ liệu riêng từng người, nên bật nó chỉ bắt mọi route phải bọc `<Suspense>` mà
  không cache được gì. Đáng bật lại nếu sau này có phần tìm công ty `is_public` — truy vấn
  đó giống nhau với mọi người.

## 3. Quy tắc làm việc cho Claude Code

1. **Làm theo đúng thứ tự giai đoạn** ở mục 9. Không nhảy sang giai đoạn sau khi giai đoạn trước chưa được chủ dự án xác nhận.
2. Mỗi giai đoạn xong: tóm tắt ngắn đã làm gì, cách chạy thử, và những gì còn thiếu.
3. Kết quả tối ưu **được** lưu vào database dưới dạng **chuyến** (mục 7). Quy tắc cũ
   cấm việc này; chủ dự án đã gỡ ngày 25/10/2026. Vẫn giữ nguyên tinh thần ban đầu:
   không tự ý thêm bảng mới khi chưa hỏi.
4. Không commit file `.env*` hay key bí mật. Có file `.env.example` liệt kê đủ biến.
5. Code, tên biến, tên file bằng **tiếng Anh**. Chữ hiển thị trên giao diện bằng **tiếng Việt**, gom hết vào `src/lib/i18n/vi.ts`.
6. Có gì chưa rõ thì **hỏi**, đừng đoán ở những chỗ ảnh hưởng tới dữ liệu hoặc luồng chính.
7. **Không bao giờ sửa migration đã chạy.** Viết migration mới.
8. **Một hàm Postgres chỉ được định nghĩa ở đúng một migration.** `create or replace` với
   cùng chữ ký thì cái chạy sau đè cái trước, nên hai migration cùng khai báo một hàm sẽ
   cho kết quả khác nhau tuỳ thứ tự chạy. Đã dính lỗi này một lần với `save_company`
   (002 và 003 cùng khai báo, phải thêm 004 để chữa).
9. Sửa logic thuần thì **viết test trước khi báo xong**. Chạy `npm test`.

## 4. Giai đoạn 0 — các quyết định thiết kế (ĐÃ CHỐT)

Chi tiết đầy đủ, kèm bảng màu và lý do, nằm ở **[docs/design.md](docs/design.md)**.

| # | Câu hỏi | Đã chốt |
|---|---|---|
| 1 | Ưu tiên thiết bị | Mobile-first, nhắm 390px; desktop chỉ cần không vỡ |
| 2 | Phong cách | Thẻ bo góc lớn, viền rõ, màu thương hiệu mạnh, bố cục gọn |
| 3 | Sáng / tối | **Làm cả hai**, có nút đổi ở thanh đầu trang |
| 4 | Font | Be Vietnam Pro, số dùng tabular |
| 5 | Điều hướng | Thanh tab dưới đáy: Tuyến đường / Công ty |
| 6 | Bản đồ trong app | Không làm bản đồ chỉ đường. **Từ 08/12/2026 có một trang xem vị trí các điểm của chuyến** (mục 5.5); chỉ đường vẫn do Google Maps |
| 7 | Nút hành động chính | Cố định dưới đáy, cao ≥ 52px |
| 8 | Phương tiện mặc định | Xe máy (`two-wheeler`), đổi được sang ô tô |
| — | Thư viện component | shadcn/ui |

### Thương hiệu

- Tên: **BeeRoute** – "Tối ưu tuyến giao hàng".
- Logo: con ong thân là ghim định vị, bay theo đường chấm. File ở `public/brand/`
  (`BeeRoute-icon.svg`, PNG 1024/512/192, `favicon-64.png`).
  Dùng trong app qua component `src/components/logo.tsx`.
- Màu: xanh `#2F5BEA`, vàng mật `#FFC21A`, đen than `#1C1A17`, xanh nhạt `#E8F0FF`.
- Tương phản chữ tối thiểu 4.5:1. **Trên nền vàng luôn dùng chữ đen than** (chữ trắng chỉ
  đạt 1.9:1). Kiểm tra bằng `npm run check:contrast` — đổi màu thì chạy lại trước khi commit.

## 5. Chức năng MVP

### 5.1 Đăng nhập (bắt buộc) — ĐÃ LÀM

- **Toàn bộ app yêu cầu đăng nhập.** Chưa đăng nhập thì mọi đường dẫn đều chuyển về `/login`.
- Chỉ có **Đăng nhập bằng Google** (Supabase Auth). Chưa làm email/mật khẩu.
- Luồng: `/login` → Google → `/auth/callback` → về `/`.
- Bảo vệ hai lớp: `middleware.ts` **và** kiểm tra lại session trong `(app)/layout.tsx`.
  Middleware có thể thủng do matcher cấu hình sai, kiểm tra phía server thì không.
- Luôn dùng `getUser()`, **không dùng `getSession()`** — `getSession()` chỉ giải mã cookie,
  client giả được.
- Đăng xuất: `POST /auth/signout` (dùng POST để prefetch không làm đăng xuất nhầm).

### 5.2 Trang chính: Tối ưu tuyến (`/`) — ĐÃ LÀM

**a) Điểm bắt đầu** (bắt buộc), chọn 1 trong 2:
- **Vị trí hiện tại**: Geolocation API, lấy **đúng lúc bấm Tối ưu** chứ không dùng toạ độ cũ.
  Có xử lý từ chối quyền / quá hạn / trình duyệt không hỗ trợ.
- **Nhập địa chỉ**: dán link Google Maps hoặc toạ độ (xem mục 8).

Có đặt **điểm bắt đầu mặc định** trong Cài đặt (mục 5.4) thì ô này **tự điền sẵn**
chỗ đó khi mở trang. Đổi sang cái khác vẫn được, và có nút "Dùng điểm mặc định" để
quay lại bằng một lần bấm.

Việc tự điền chỉ chạy **một lần cho mỗi bản nháp**, đánh dấu bằng cờ `startSeeded`
trong `route-draft.ts`. Không có cờ đó thì không phân biệt được "chưa đụng vào form"
với "đã cố ý đổi sang Vị trí hiện tại", và điểm mặc định sẽ nhảy lại mỗi lần
chuyển trang.

**b) Các điểm đến** (bắt buộc ít nhất 1):
- Nút **"+ Thêm điểm đến"** → màn hình chọn công ty **toàn màn hình, ô tìm nằm trên cùng** (để bàn phím không che), **xổ theo nhóm** và tìm như ở danh sách công ty (mục 5.3),
  chọn nhiều bằng checkbox, bấm "Xong". Huỷ thì không áp dụng gì.
- Chưa có công ty nào hoặc không tìm thấy → nút **"Tạo công ty mới"** →
  `/companies/new?returnTo=/`.
- Tạo xong quay lại thì **giữ nguyên lựa chọn cũ** và **tự chọn sẵn công ty vừa tạo**
  (`?added=<id>`). Trạng thái form nằm trong `sessionStorage`, quản lý ở
  `src/lib/route-draft.ts`.

**c) Cách xếp thứ tự** (thêm 09/12/2026): hai nút **Gần trước** (mục 6.2) và **Tối ưu
đường thật** (mục 6.4), kèm một dòng giải thích dưới. Người dùng chọn **cho từng tuyến**;
lựa chọn lưu trong bản nháp (`ordering` trong `route-draft.ts`, `null` = chưa chọn).
Chưa chọn thì lấy theo `ROUTE_ALGORITHM` (mặc định `nearest`). Đổi cách xếp thì kết quả
cũ biến mất như khi đổi bất kỳ ô nào khác.

**c2) Phương tiện**: xe máy / ô tô.

**d) Nút "Tối ưu tuyến"** → chạy module mục 6 **ngay trên trình duyệt**, không gọi server.
Riêng khi chọn **Tối ưu đường thật**, trình duyệt xin ma trận khoảng cách đường thật từ
`/api/route-matrix` trước, rồi mới xếp thứ tự tại chỗ.

**e) Kết quả** hiện ngay trên trang: thứ tự đã tối ưu, khoảng cách từng chặng, tổng km
(ghi rõ là đường chim bay), số điện thoại bấm gọi được (`tel:`), ghi chú của công ty,
và nút **"Mở trên Google Maps"**.

> **Không còn ô "Điểm kết thúc"** (gỡ 16/11/2026). Chuyến kết thúc ở điểm giao cuối
> cùng. Ép thêm một chặng về kho là cộng vào tổng km một đoạn đường không ai chạy.
> Các chuyến lưu trước ngày đó vẫn giữ điểm kết thúc của chúng — ba cột `end_*` chỉ
> được cho phép NULL chứ không bị xoá.

### 5.3 Quản lý công ty — ĐÃ LÀM

**Danh sách** `/companies` · **Tạo** `/companies/new` · **Sửa** `/companies/[id]/edit`

| Trường | Bắt buộc | Ghi chú |
|---|---|---|
| Tên hiển thị | ✅ | Tối đa 120 ký tự. **Không trùng** với công ty khác của mình |
| Địa chỉ | ✅ | **Bắt buộc có toạ độ** mới lưu được (xem mục 8) |
| Liên hệ | ❌ | Nhiều dòng. Mỗi dòng: tên người/phòng ban + số điện thoại |
| Ghi chú | ❌ | Việc cần làm khi tới nơi |
| Mã vào cổng | ❌ | **Một ảnh** (QR, thẻ, bảng hướng dẫn). Chụp hoặc chọn từ thư viện, đổi, xoá được |
| Nhóm | ❌ | Tối đa một nhóm. Chọn bằng `<select>` gốc; có nút "Tạo nhóm" ngay cạnh |
| Cho người khác tìm thấy | ❌ | Cờ `is_public`, mặc định tắt (xem mục 7) |

- **Nhóm** (thêm 29/11/2026): danh sách hiện **các nhóm dạng accordion trước** (bấm để
  xổ ra), **công ty chưa có nhóm nằm sau, cùng cấp**. Cả hai xếp theo tên, theo thứ
  tự chữ cái tiếng Việt ("Đ" đứng sau "D", không phải sau "Z"). Nút **Tạo nhóm** ở
  đầu danh sách và trong form công ty. Mỗi nhóm có hai nút trên đầu: **✏️ Sửa nhóm**
  mở màn hình toàn màn hình (như bảng chọn ở trang tối ưu) để đổi tên **và thêm/bớt
  công ty** bằng checkbox. Danh sách chỉ gồm **thành viên của nhóm (đã tick) và công
  ty chưa có nhóm**; công ty đã ở nhóm khác **không hiện** — mỗi công ty một nhóm,
  chủ dự án không muốn kéo nó từ nhóm khác sang (server cũng chỉ nhận công ty đang
  chưa có nhóm). Bỏ tick là đưa ra ngoài; thành viên xếp trước, không nhảy chỗ khi tick. **🗑
  Xoá nhóm** thì công ty trong đó **ra ngoài thành công ty lẻ, không bị xoá**.
  Đang tìm thì nhóm nào có kết quả tự xổ ra, nhóm không có kết quả bị ẩn; gõ đúng
  tên nhóm thì ra cả nhóm. Không tìm thì nhóm rỗng vẫn hiện, kẻo vừa tạo xong đã
  không thấy đâu. Bảng chọn ở trang tối ưu xổ theo nhóm y vậy (ẩn nhóm rỗng, tự mở
  sẵn nhóm đang có công ty được chọn), nhưng **vẫn tick từng công ty** — chủ dự án
  không muốn tick cả nhóm một lần. Logic ở `src/lib/companies/grouping.ts`.
  **Thẻ nhóm phải nổi hơn thẻ công ty**: đầu thẻ nền `tint` chữ `tint-foreground`,
  vạch `primary` dày bên trái, biểu tượng thư mục trong ô `primary` đặc
  (`src/components/group-section.tsx`). Huy hiệu trên đầu nhóm vì thế dùng nền
  `primary` đặc, không dùng `tint` kẻo chìm.
- **Tìm kiếm** ở đầu danh sách (dính dưới thanh đầu trang khi cuộn): tìm theo tên,
  địa chỉ, tên người liên hệ, số điện thoại; **không cần gõ dấu** ("dai hoa" ra
  "Đại Hoa"); mọi từ phải có mặt nhưng không cần đúng thứ tự. Bảng chọn công ty ở
  trang tối ưu dùng chung logic này (`src/lib/companies/match.ts`).
- **Tên trùng bị chặn** (thêm 20/11/2026), cả khi tạo lẫn khi đổi tên: lỗi hiện dưới
  ô tên, kèm link mở công ty trùng. So không phân biệt hoa thường và khoảng trắng
  thừa, nhưng **có phân biệt dấu** ("Hoà" khác "Hoa"). Chỉ so với công ty của chính
  mình. Kiểm tra trong server action, **không có unique index**: dữ liệu cũ có thể
  đã trùng sẵn (chính vì vậy mới có chức năng gộp) và index sẽ không tạo được. Gộp
  hết công ty trùng rồi thì có thể thêm index sau.
- **Liên hệ trong form là danh sách gọn, không phải một chồng ô nhập** (thêm
  08/12/2026, `src/components/contact-list-field.tsx`): mỗi liên hệ một dòng (tên + số).
  Chạm vào dòng mở popup **Mở Zalo** (`https://zalo.me/<số dạng 0…>`, chỉ khi số hợp
  lệ), **Chép số**, **Sửa**, **Xoá**. Ô nhập chỉ hiện khi bấm "Thêm liên hệ" hoặc "Sửa",
  kiểm tra ngay bằng `contactSchema` trước khi đưa vào form; "Huỷ" không đổi gì. Công
  ty mới bắt đầu với **không** dòng liên hệ nào. Dòng bị lỗi khi lưu thì đỏ lên, chạm
  vào là mở thẳng phần sửa. Popup neo ở **đầu màn hình** để bàn phím không che.
- **Danh sách công ty có dải "Bản đồ" bên phải mỗi thẻ**: mở vị trí công ty trên Google
  Maps (`buildPlaceLink`, cùng luật chữ-hay-toạ-độ với mục 6.3). Hai vùng bấm nằm cạnh
  nhau chứ không lồng nhau: thân thẻ mở trang sửa, dải bên phải mở Maps. Ẩn khi đang
  ở chế độ gộp. Chữ xanh nhỏ dùng `brand-light` ở giao diện tối — `primary` chỉ đạt
  3.58:1 trên nền thẻ tối.
- **Chụp ảnh để lấy thông tin** (thêm 13/12/2026, **chỉ ở trang tạo công ty**, chủ dự án
  chọn): ảnh thật là **phiếu giao hàng bỏ trong túi nilon**, chụp trên thảm / yên xe, nhiều
  khi chụp dọc. Luồng: chụp → **kéo khung ôm sát tờ phiếu + nút Xoay** (`photo-cropper.tsx`,
  khung xoay theo ảnh) → Tesseract.js đọc chữ **ngay trên máy, không AI** (chủ dự án loại
  AI) → màn hình toàn màn hình liệt kê **từng dòng**: sửa chữ tại chỗ, **chép** từng dòng
  (dòng có đúng một số thì chép số), chọn **trường** cho từng dòng (Bỏ qua / Tên công ty /
  Địa chỉ / Số điện thoại / Người liên hệ / Ghi chú), hoặc **tick nhiều dòng rồi gán một
  lần**. Dòng đọc không chắc **gập vào mục "Dòng đọc không rõ"**, không đoán trường. Mỗi
  dòng rõ được **đoán sẵn** một trường, người dùng đổi được hết; có nút "Cắt lại khung".
  **Mỗi dòng kèm mẩu ảnh cắt đúng chỗ chữ được đọc** (canvas nhỏ riêng từng dòng, không
  dùng CSS background của cả ảnh — iOS sẽ giữ một bản to cho mỗi dòng). Chế độ **"Trên
  ảnh"**: ảnh đã đọc (đã xoay thẳng) với **khung quanh từng dòng**; chạm khung là **chép
  luôn** dòng đó và mở nó ở dưới để sửa / gán trường; có nút Phóng to (`scan-photo-view.tsx`,
  vị trí khung ở `src/lib/ocr/boxes.ts`). Đọc cả trang đôi khi **sót từ** ("…MAY CH", địa chỉ
  mất số nhà) → nút **Khoanh vùng**: kéo khung quanh chữ, app **đọc riêng vùng đó**
  (`readRegion`: ảnh màu đã xoay thẳng, đúng cỡ, Tesseract chế độ một khối) và **thay các
  dòng cũ nằm trong vùng**, giữ thứ tự đọc. Trên ảnh mẫu cả hai dòng sót đều ra đủ.
  "Điền vào form" thì: tên công ty và địa chỉ được đặt, liên hệ **nối thêm**, ghi chú
  **nối vào cuối**. Địa chỉ từ ảnh **không có toạ độ** (không geocoding, mục 8) — dưới ô
  địa chỉ hiện nút **"Tìm địa chỉ này trên Google Maps"** (`buildAddressSearchLink`) để
  lấy link dán lại; nếu ô địa chỉ đã có toạ độ từ link thì địa chỉ từ ảnh vào ghi chú.

  **Vì sao có nhiều bước xử lý ảnh** (đo trên 2 ảnh mẫu của chủ dự án, ghi trong test):
  đưa thẳng ảnh vào Tesseract tìm được 0/10 chuỗi cần lấy. Giờ: cắt khung từ **ảnh gốc
  đủ độ phân giải** (không nén 1600px như ảnh chứng từ), phóng về cạnh dài 2400px →
  **trắng đen theo vùng** (Bradley, chống bóng/loá túi nilon) → **tự đo độ nghiêng và
  xoay thẳng** (projection profile) → **xoá đường kẻ bảng** → Tesseract chế độ **sparse
  text**, **đọc hai lượt** (cỡ đầy đủ và 0.4×, chỗ nào hai lượt trùng thì giữ lượt máy
  chắc hơn — chữ tiêu đề to "VP CÔNG TY TNHH MAY HOÀNG LONG" chỉ đọc đúng ở cỡ nhỏ) →
  **tự gom lại dòng** từ toạ độ chữ (nối nhãn với giá trị: "Ship to VP …", chịu được ảnh
  nghiêng). Đo trên Chrome desktop: khoảng 3–4 giây một ảnh; điện thoại chậm hơn. Đoán trường hiểu **nhãn trên phiếu**: "Deliver to / Ship to / Giao
  đến" là công ty và **thắng** các dòng giống tên công ty khác (công ty mẹ, người gửi);
  "Shipping Address / Địa chỉ", "Requester / Người nhận"; ngày giờ không bị nhận là số
  điện thoại; "Anh/Chị" so **có dấu** ("ánh xanh", "CHỈ MAY" không phải người). Logic
  thuần: `src/lib/ocr/preprocess.ts`, `crop.ts`, `layout.ts`, `card-text.ts`, đều có test.
- **Một dòng liên hệ chỉ cần có tên HOẶC có số** — cả hai đều không bắt buộc. Dòng trống
  cả hai thì bị bỏ khi lưu, không tạo bản ghi rác.
- Số điện thoại có nhập thì phải đúng định dạng VN: 10–11 số bắt đầu bằng `0`, hoặc `+84`.
  Chấp nhận dấu cách, gạch, ngoặc — sẽ được chuẩn hoá trước khi lưu.
- Lưu xong: có `returnTo` thì quay về đó kèm `?added=<id>`, không thì về `/companies`.
- Xoá công ty: có hộp xác nhận. Xoá luôn file ảnh mã vào cổng.
- **Ảnh mã vào cổng chỉ được tải lên lúc bấm Lưu**, không phải lúc chọn ảnh — chọn
  rồi bỏ ngang thì không có file rác. Lưu hỏng thì trình duyệt xoá file vừa tải.

**Gộp công ty trùng** (thêm 20/11/2026): ở `/companies` bấm "Gộp công ty trùng", tick
từ 2 công ty trở lên, rồi chọn công ty **giữ lại**. Các công ty còn lại bị xoá; số
liên hệ (bỏ số trùng), ghi chú (nối vào cuối), ảnh mã vào cổng (công ty giữ lại
không có ảnh thì lấy ảnh của công ty được tick đầu tiên) và **toàn bộ chuyến cũ**
chuyển sang công ty giữ lại. Chuyến cũ **đổi luôn tên/địa chỉ/toạ độ** sang công ty
giữ lại — chủ dự án chọn vậy, vì gộp nghĩa là chúng vốn là một công ty. Chi tiết ở
mục 7.

Ở trang xem chuyến, liên hệ dưới mỗi điểm nằm sau nút **📞 n**, bấm mở **bảng trượt từ
đáy màn hình** (thêm 29/12/2026: xổ tại chỗ thì nằm trên cao, ngón cái tay trái không với
tới — chủ dự án chọn popup). Bảng đóng bằng **nút "Đóng" rộng ở đáy**, không dùng dấu X
ở góc trên phải. Bố cục cả trang: mục 5.5. Mỗi liên hệ (dưới từng điểm, trong hộp thông tin công ty, trong hộp liên hệ ở
bản đồ — chung `src/components/contact-rows.tsx`): **tên nằm một dòng riêng, hiện đủ,
không cắt** (trước đây tên đứng sau số và bị cắt mất trên điện thoại), dưới là số —
**bấm số là gọi**, bên cạnh có nút **Zalo** và **Chép số**, cùng component với popup
trong form (`src/components/phone-actions.tsx`, thêm 09/12/2026).

Ở trang xem chuyến, **bấm tên công ty** mở hộp thông tin: địa chỉ, ảnh mã vào cổng,
số liên hệ, ghi chú — đọc sống từ `companies`, không phải snapshot.

### 5.4 Cài đặt — ĐÃ LÀM

`/settings`, vào bằng menu avatar ở góc trên phải (không chiếm chỗ thanh tab dưới đáy).

| Thiết lập | Ghi chú |
|---|---|
| Điểm bắt đầu mặc định | Dán link Google Maps như mọi chỗ khác (mục 8). Để trống = hỏi lại mỗi lần |

Lưu vào ba cột trên `profiles`, không phải bảng mới: đây là tuỳ chọn của một người,
và `profiles` đã có sẵn RLS chỉ-chủ-sở-hữu.

**Nhãn và toạ độ phải đi cùng nhau** — có cái này thiếu cái kia thì điểm mặc định
không điền được vào đâu mà trông vẫn như đã lưu. Ràng buộc nằm ở cả `check` trong
database lẫn `.refine` trong `src/lib/validation/settings.ts`.

### 5.5 Lịch chuyến (`/trips`) — ĐÃ LÀM

Lưới tháng, chọn một ngày thì hiện khung **Sáng** và **Chiều**, mỗi khung một chuyến
chính và các chuyến phụ.

**Làm lại giao diện 29/12/2026** theo bản mô phỏng chủ dự án duyệt (`mockups/trip-ui.html`,
không commit), cho người chạy xe **một tay**:

- **Lịch** (`trip-calendar.tsx`): bốn ô **tóm tắt tháng** trên cùng (chuyến, điểm giao,
  tỉnh xa, lần lấy mẫu — `monthSummary`); nút **Hôm nay**; **vuốt ngang** khung lịch để
  đổi tháng (`touch-pan-y` để cuộn dọc vẫn của trình duyệt); chọn ngày thì **tự cuộn**
  tới chuyến của ngày đó; khi tiêu đề tháng cuộn khuất thì **một hàng tuần**
  (`weekContaining`) ghim ngay dưới thanh đầu trang. Buổi trống chỉ còn **một dòng**
  "— chưa có chuyến · Tạo". Thẻ chuyến có **thanh tiến độ giao** và tuyến rút gọn
  "điểm đầu → … → điểm cuối (+n điểm giữa)" (`routeSummary`).
- **Chi tiết tuyến** (`trip-detail.tsx`): khối tóm tắt trên cùng (số điểm, km, **Đã giao
  x/y** + thanh tiến độ, "Kế tiếp: điểm k", **Bản đồ**, **Mở Google Maps**); **Sửa tuyến**
  và **Xoá chuyến** dồn vào nút **⋯** (bảng từ đáy, xoá phải xác nhận). Thẻ điểm **gọn**:
  tên, địa chỉ một dòng, hàng nút nhỏ **📞 n · Ghi chú · 📷 n · Mẫu** (liên hệ, ảnh mở
  bảng từ đáy; ghi chú mở bảng **từ trên** vì bàn phím; Mẫu bật/tắt tại chỗ), hai nút to
  **Dẫn đường / Giao xong**; chạm thẻ để mở phần còn lại (địa chỉ đủ, thông tin công ty).
  **Điểm kế tiếp** viền vàng mật + nhãn "Kế tiếp". **Điểm đã giao thu thành một dòng**
  có giờ giao, chạm để mở lại. **Thanh cố định trên thanh tab** cho điểm kế tiếp: 📞 ·
  Dẫn đường · Giao xong; giao xong thì thanh tự sang điểm sau và trang tự cuộn tới đó
  (`nextStopIndex`). Mở trang là cuộn tới điểm chưa giao đầu tiên. Đánh dấu giao đổi
  trên màn hình trước, gọi server sau; lỗi thì trả lại.

**Dưới mỗi ngày** (thêm 20/11/2026): hai vạch Sáng/Chiều — **xanh** = có chuyến,
**đỏ và dày hơn** = đi tỉnh xa — cộng **chấm vàng mật** nếu hôm đó có lấy mẫu. Có chú
thích màu dưới lịch, và mỗi ô có `aria-label` đọc thành lời. Ngày đang chọn dùng
nền nhạt + viền xanh chứ không tô đặc, để màu các vạch không bị nuốt.

**Bản đồ chuyến** (`/trips/[id]/map`, thêm 08/12/2026): nút **Bản đồ** ở đầu trang xem
chuyến mở một trang riêng hiện **các điểm đến** của chuyến thành ghim tròn **có số đúng
thứ tự trong danh sách** (xanh = chưa giao, vàng mật = đã giao), **không nối đường đi**,
**không hiện điểm xuất phát** (chủ dự án chọn). Bấm ghim hiện tên, địa chỉ, trạng thái, nút **Liên hệ (n)**
(thêm 09/12/2026; chỉ hiện khi có liên hệ) mở một hộp riêng liệt kê các số — bấm số là
gọi, bên cạnh **Zalo** và **Chép số**, dùng chung `src/components/contact-rows.tsx` với
trang chuyến, liên hệ đọc sống từ `companies`. Không liệt kê thẳng trong ghim nữa vì làm
popup cao và chật trên điện thoại. Rồi tới **hai nút
ngang nhau, cùng cỡ, cạnh nhau có khoảng hở**: **Dẫn đường** (sang Google Maps) và **Giao
xong / Bỏ giao xong** (thêm 09/12/2026, gọi cùng `setStopDelivered` với trang chuyến; chỉ
vẽ lại đúng ghim đó và popup, **không** tải lại trang để không mất vị trí đang kéo/phóng).
Hai nút để cạnh nhau chứ không chồng lên nhau, vì nút to nằm sát link nhỏ làm bấm nhầm.
Popup Leaflet luôn nền trắng kể cả giao diện tối, nên màu nút trong popup **cố định**
(`text-ink`, `bg-brand`, viền `#878FA3`), không dùng token đổi theo giao diện. Dùng **Leaflet + OpenStreetMap**, toạ độ lấy từ snapshot
`trip_stops`. Leaflet chỉ nạp trong `useEffect` (nó đụng `window` ngay khi load); popup
dựng bằng `textContent`, không chuỗi HTML, vì tên/địa chỉ do người dùng gõ. Điểm có toạ
độ hỏng bị bỏ khỏi bản đồ nhưng **vẫn giữ số của nó** để ghim khớp với dòng trong danh
sách (`src/lib/trips/map-points.ts`, có test).

**Thẻ chuyến** hiện: số điểm, km, tên các điểm theo thứ tự, nhãn **Tỉnh xa**, nhãn
**Có mẫu** (kèm số điểm lấy mẫu), và **Đã giao x/y**.

**Tỉnh xa = đúng 1 điểm và `total_straight_km` > 60** (`FAR_TRIP_MIN_KM` trong
`src/lib/trips/classify.ts`) — luật của chủ dự án. Dùng đúng con số chim bay đang
hiện trong app để nhãn khớp với số ghi bên cạnh; 60km chim bay ≈ 75–80km đường thật.
**Hoặc** (thêm 29/12/2026) chuyến có ghé **bất kỳ** công ty nào thuộc một **nhóm được
bật "Nhóm tỉnh xa / đi xa"** (`company_groups.is_far`), bất kể km và số điểm. Công tắc
nằm trong hộp tạo nhóm và màn hình sửa nhóm; nhóm bật có huy hiệu đỏ **Tỉnh xa** ở đầu
nhóm. Tính lúc đọc, không lưu cột nào lên chuyến — bật/tắt nhóm thì chuyến cũ đổi nhãn
theo; công ty đã xoá (`company_id` NULL) thì không còn tính.

Màu đỏ là token `--far` / `--far-foreground` (`#E11D48` sáng, `#F43F5E` tối), đã có
trong `npm run check:contrast`. Đã thử tím trước nhưng nhìn lẫn với xanh. Chấm vàng mật chỉ đạt 1.6:1 trên nền trắng nên
**phải giữ viền đen than** (`ring-foreground`).

## 6. Module tối ưu tuyến — ĐÃ LÀM

`src/lib/route-optimizer/`. **Thuần TypeScript**, không phụ thuộc React, Next.js hay
Supabase. Test ở `optimize.test.ts`.

### 6.1 Giao diện hàm

```ts
type LatLng = { lat: number; lng: number };
type Stop = { id: string; label: string; location: LatLng };

// end là tuỳ chọn. Tuyến mới không có; chuyến lưu trước 16/11/2026 thì có.
type OptimizeInput = { start: LatLng; stops: Stop[]; end?: LatLng | null };

type OptimizeResult = {
  orderedStops: Stop[];
  // start→stop1, … Có end thì dài orderedStops.length + 1, không có thì = length.
  legsKm: number[];
  totalKm: number;     // haversine, đường chim bay
  method: "heuristic"; // luôn vậy; chuyến lưu trước 20/11/2026 có thể ghi "exact"
};

export function optimizeRoute(input: OptimizeInput): OptimizeResult;
```

### 6.2 Thuật toán — gần nhất trước (đổi 20/11/2026)

**Nearest Neighbor thuần**, theo đúng yêu cầu của chủ dự án:

1. Từ điểm xuất phát, đi tới điểm giao **gần điểm xuất phát nhất**.
2. Từ đó, đi tới điểm **gần điểm vừa giao nhất** trong số còn lại. Lặp tới hết.

Ví dụ: kho → A (5km) → C (8km tính từ A) → B (2km tính từ C).

- Khoảng cách **Haversine** (km, bán kính 6371), ma trận tính sẵn một lần.
- Hai điểm cách đều nhau thì **điểm đứng trước trong danh sách** được chọn — kết quả
  luôn lặp lại được.
- Có điểm kết thúc (chỉ chuyến cũ) thì nó **chỉ thêm một chặng cuối**, không kéo thứ
  tự về phía nó.
- **Không** duyệt hoán vị, **không** 2-opt, **không** luật bên phải. Cả ba đã có và đã
  bị gỡ: chúng cho ra thứ tự ngắn hơn trên giấy (chạy thẳng tới điểm xa nhất rồi
  giao ngược về, bên trái đường) nhưng không phải cách người chạy thật đi. Mỗi bước
  chỉ nhìn một chặng tới chính là thứ làm kết quả **đoán trước được từ yên xe**.
  Đừng "cải tiến" thêm bước tối ưu khi chưa hỏi.
- Không giới hạn số điểm — 25 điểm vẫn chạy tức thì.
- Luôn ghi rõ trong code và trên giao diện: đây là **khoảng cách đường chim bay**, chỉ
  dùng để sắp thứ tự. Đường đi thật do Google Maps tính.

Test có ví dụ của chủ dự án và 6 điểm thật ở Bình Dương (`optimize.test.ts`).

### 6.3 Tạo link Google Maps

`src/lib/google-maps/build-links.ts`, test ở `build-links.test.ts`. Không cần API key.

```
https://www.google.com/maps/dir/?api=1&origin=…&destination=…&waypoints=…|…&travelmode=two-wheeler
```

**Mỗi điểm dừng gửi đi dưới dạng nào** — đây là chỗ dễ gây hại nhất trong dự án:

| Dữ liệu có | Gửi sang Google |
|---|---|
| Địa chỉ thật | `"Tên công ty, địa chỉ"` → Maps hiện tên đọc được |
| Địa chỉ chỉ là toạ độ | `lat,lng` → Maps hiện "Đã thả ghim" |

Gửi chuỗi chữ nghĩa là **Google tự tìm lại địa điểm từ chữ đó**. Chữ đúng thì ra tên đẹp,
chữ sai thì dẫn tài xế tới chỗ khác. Nên chỉ gửi chữ khi chữ đó đến từ nguồn đáng tin
(mục 8). Thiếu dữ kiện thì luôn lùi về toạ độ: **một điểm đúng mà không tên vẫn hơn một
cái tên dẫn sai chỗ**.

Điểm đầu luôn gửi toạ độ — nó đến từ GPS hoặc người dùng gõ, không có bản ghi công ty
nào đứng sau. Từ 16/11/2026 không còn điểm kết thúc riêng, nên **`destination` của link
chính là điểm giao cuối cùng** — đó là một công ty có địa chỉ thật, nên nó được gửi
dạng chữ và hiện tên đàng hoàng trên Maps.

Toạ độ làm tròn 6 chữ số (~11cm) để URL không dính nhiễu dấu phẩy động.

`buildPlaceLink` mở **một địa điểm** (`maps/search/?api=1&query=…`) thay vì chỉ đường —
dùng cho nút "Bản đồ" ở danh sách công ty — theo đúng luật `pointToParam` ở trên.

**Giới hạn waypoint**: `MAX_WAYPOINTS_PER_LINK = 8`. Vượt thì chia nhiều chặng, điểm cuối
chặng trước là điểm đầu chặng sau, hiện nhiều nút "Mở chặng 1", "Mở chặng 2"…

### 6.4 Tối ưu theo đường thật ("Tối ưu đường thật") — thêm 02/12/2026

**Từ 09/12/2026 người dùng tự chọn** giữa "Gần trước" và "Tối ưu đường thật" ngay trên
trang tối ưu, cho từng tuyến (mục 5.2c). Biến môi trường **`ROUTE_ALGORITHM`**
(`nearest` | `optimal`, mặc định `nearest`), đọc ở server trong
`src/lib/route-algorithm.ts`, giờ chỉ quyết định **lựa chọn nào được chọn sẵn**.
Route Handler `/api/route-matrix` không còn khoá theo biến này, chỉ đòi đăng nhập.

Khi chọn "Tối ưu đường thật":

1. Trình duyệt gửi `[điểm xuất phát, …các điểm dừng]` lên **`POST /api/route-matrix`**
   (`src/app/api/route-matrix/route.ts`): kiểm tra đăng nhập, kiểm tra dữ liệu (zod, tối
   đa 26 điểm), rồi gọi **OSRM Table** `table/v1/driving/…?annotations=distance` —
   **kinh độ trước, vĩ độ sau** — timeout 5 giây (`src/lib/road-distance/osrm.ts`).
   **Không dùng OSRM Trip**: đã thử, nó trả về tuyến không bắt đầu ở điểm xuất phát dù
   đặt `source=first`.
2. Trình duyệt xếp thứ tự bằng **`sortStopsOptimal`** (`src/lib/route-optimizer/optimal.ts`):
   vét cạn mọi hoán vị có cắt nhánh, dùng đúng chiều `D[từ][tới]` vì ma trận đường thật
   **không đối xứng**. Quá **9 điểm** (`OPTIMAL_MAX_STOPS`) thì chạy
   **`sortStopsNearestNeighbor`** trên chính ma trận đường thật.
3. **Điểm xuất phát kiêm luôn điểm kết thúc** (quyết định của chủ dự án): app không có
   ô điểm kết thúc, nên quãng quay về điểm xuất phát chỉ là **điểm neo** để chọn thứ tự.
   Nó **không** hiện trên màn hình, **không** lưu vào chuyến (`end_*` vẫn NULL), **không**
   vào link Google Maps (vẫn kết thúc ở điểm giao cuối).
4. **Màn hình hiện km đường ô tô theo OSRM; database vẫn lưu km chim bay** của đúng thứ
   tự đó, để cột `total_straight_km` / `leg_km` không sai nghĩa (chủ dự án: "chỉ là số
   liệu, tính sau"). `method` lưu `exact` khi vét cạn, `heuristic` khi quá 9 điểm.
5. **Fallback**: OSRM lỗi mạng, quá 5 giây, HTTP lỗi, `code` khác `"Ok"`, ma trận sai
   kích thước hoặc có ô trống → server ghi `console.warn` và trả `{ ok: false }`, trình
   duyệt chạy đúng `optimizeRoute` mục 6.2 và hiện một dòng báo nhỏ dưới kết quả.

Ghép hai phần ở `src/lib/route-optimizer/plan.ts` (`planOptimalRoute`). Test:
`optimal.test.ts` (ma trận thật chủ dự án đưa: có điểm cuối 46845.8 m với [4,5,3,2,1]
hoặc [5,4,3,2,1]; thuật toán cũ 51348.9 m), `plan.test.ts`, `osrm.test.ts` (mọi kiểu
fallback), `route-algorithm.test.ts`.

**Giới hạn đã biết**: server demo `router.project-osrm.org` chỉ có hồ sơ **ô tô**, không
cam kết chạy ổn định, ~1 request/giây, và **toạ độ khách hàng bị gửi tới server công cộng
của bên thứ ba**. Dùng thật lâu dài thì tự dựng OSRM và đặt `OSRM_BASE_URL`. OSRM cũng
không tính thời gian chờ đèn để băng qua đường lớn (mục 12), nên đừng kỳ vọng nó giải
quyết chuyện giao bên phải.

**Khôi phục**: tag `backup-nearest-neighbor` (chỉ có trên máy chủ dự án, không push)
trỏ vào commit ngay trước thử nghiệm. Thuật toán cũ chỉ được **tách ra**
`src/lib/route-optimizer/nearest-neighbor.ts` và đổi tên thành
`sortStopsNearestNeighbor`, logic giữ nguyên.

## 7. Dữ liệu (Supabase)

Bảy bảng: `profiles`, `companies`, `company_contacts`, từ 25/10/2026 thêm
`trips`, `trip_stops`, `trip_stop_photos`, và từ 29/11/2026 thêm `company_groups`.

> **Thay đổi so với bản đặc tả đầu:** trước đây mục này ghi *"KHÔNG lưu kết quả tối ưu
> tuyến"*. Chủ dự án đã gỡ để tra cứu được lịch sử và đính kèm ảnh chứng từ.

Schema đầy đủ: `supabase/migrations/`. Giải thích lý do: **[docs/database.md](docs/database.md)**.

### Danh mục (`profiles`, `companies`, `company_contacts`)

`profiles` giữ thông tin cơ bản lấy từ Google, tạo tự động bằng trigger khi đăng nhập
lần đầu, cộng thêm **`default_start_label` / `default_start_lat` / `default_start_lng`**
(thêm 16/11/2026, mục 5.4). Ba cột này là "tất cả hoặc không cái nào", ép bằng
`check` chứ không chỉ tin vào form.

Khác với bản đặc tả ban đầu:

- `companies` có thêm cột **`is_public boolean not null default false`**.
  Đặt tên `is_public` chứ không phải `public` vì `public` cũng là tên schema trong Postgres.
- `company_contacts.phone` **cho phép NULL** (mục 5.3).
- `company_groups` + `companies.group_id` (thêm 29/11/2026, mục 5.3); cột
  `company_groups.is_far` (thêm 29/12/2026, nhóm tỉnh xa, mục 5.5). **Chỉ chủ sở hữu
  thấy.** Khoá ngoại ghép `(group_id, user_id)` để không xếp được công ty vào nhóm
  của người khác; `on delete set null (group_id)` để xoá nhóm không xoá công ty. Tên
  nhóm không trùng bằng unique index thật. Chi tiết ở `docs/database.md`.
- `companies.gate_photo_path text` (thêm 20/11/2026): đường dẫn ảnh mã vào cổng trong
  bucket, **không phải URL**. Một cột chứ không phải bảng: chủ dự án chốt mỗi công ty
  một ảnh, và không muốn thêm bảng. Check `companies_gate_photo_in_own_folder` bắt
  segment đầu phải là `user_id`.

### `is_public` công khai những gì

> **Quyết định của chủ dự án: công khai TẤT CẢ.** `is_public = true` thì mọi người dùng đã
> đăng nhập đọc được toàn bộ công ty đó, **kể cả số điện thoại và ghi chú nội bộ**.

Rủi ro đã được nêu trước khi làm và chủ dự án vẫn chọn phương án này. Đây là **hành vi cố
ý, không phải lỗi**. Muốn siết lại thì sửa đúng hai policy, xem `docs/database.md`.

**Ngoại lệ: ảnh mã vào cổng không đi theo `is_public`.** Người khác đọc được cột
`gate_photo_path` nhưng không mở được file — policy của bucket chỉ cho chủ thư mục.
Khi làm màn hình tìm công ty công khai thì phải quyết lại chỗ này.

### RLS

Bật trên mọi bảng, không có policy nào cho vai trò `anon`. Bảng danh mục:

| Bảng | Đọc | Ghi |
|---|---|---|
| `profiles` | dòng của mình | dòng của mình; insert do trigger |
| `companies` | của mình **hoặc** `is_public` | chỉ chủ sở hữu |
| `company_contacts` | theo quyền đọc công ty cha | chỉ chủ sở hữu công ty cha |
| `company_groups` | **chỉ của mình** | chỉ của mình |

### Lưu công ty

Qua RPC **`save_company`** — insert/update công ty và ghi lại toàn bộ danh sách liên hệ
trong **một transaction**. Hàm **không** dùng `security definer`, nên RLS vẫn áp dụng đầy đủ.

Hàm này hiện được định nghĩa ở migration `004`. Nếu cần sửa, viết migration mới và **xoá
định nghĩa ở các migration cũ** — xem quy tắc 3.8.

### Gộp công ty — RPC `merge_companies`

Migration `20261120000001`. Một transaction: chuyển liên hệ, ghi chú, ảnh, **sửa
`trip_stops`** (trỏ về công ty giữ lại và ghi đè snapshot tên/địa chỉ/toạ độ), rồi xoá
các công ty bị gộp. Không `security definer`; kiểm tra chủ sở hữu **tường minh** vì RLS
cho đọc cả công ty `is_public` của người khác.

Đây là **chỗ duy nhất được phép ghi đè snapshot** của `trip_stops`. Chuyến của
*người khác* từng ghé công ty bị gộp (công ty đó `is_public`) không bị sửa — RLS chặn
— và chỉ mất `company_id` như khi xoá thường.

Hàm trả về các đường dẫn ảnh không còn ai trỏ tới; server action xoá file **sau khi**
transaction xong. Ngược với quy tắc "xoá file trước" ở dưới, có chủ ý: gộp hỏng giữa
chừng thì không được mất ảnh mà công ty vẫn đang hiện.

### Chuyến (`trips`, `trip_stops`, `trip_stop_photos`)

Migration `20261025000001_trips.sql`, sửa thêm ở `20261116000001`. **Chỉ chủ sở hữu đọc được — không có nhánh
`or is_public` ở đâu cả.** Công ty có thể công khai, nhưng việc bạn ghé đó sáng thứ Ba
thì không.

Ba chi tiết cố ý:

- **`trip_date` là `date`, không phải `timestamptz`.** Postgres `now()` và `new Date()`
  trên Vercel đều chạy UTC; từ 0h đến 7h giờ Việt Nam chúng báo **hôm qua**. Mọi câu
  hỏi "hôm nay là ngày nào" đi qua `todayInVn()` trong `src/lib/dates/vn-date.ts`, đó là
  nơi duy nhất trong codebase dùng `Intl` cho múi giờ.
- **`total_straight_km`**, không phải `total_km` — giữ cảnh báo của mục 6.2 ngay trong
  tên cột, kẻo người sau đọc nhầm thành quãng đường thật.
- **`trip_stops` snapshot** tên/địa chỉ/toạ độ. `company_id` là `on delete set null`, nên
  xoá công ty không làm mất điểm trong chuyến cũ. Nhưng **số điện thoại đọc sống** từ
  `companies` — tài xế đứng ở cổng cần số của hôm nay, không phải số ba tháng trước.
- **`end_label` / `end_lat` / `end_lng` cho phép NULL** từ 16/11/2026. Form không hỏi
  điểm kết thúc nữa (mục 5.2). Ba cột được **nới lỏng chứ không xoá**: chuyến cũ có
  điểm kết thúc thật, xoá cột là viết lại lịch sử đã đúng lúc nó được ghi. Có ràng
  buộc `trips_end_all_or_nothing` để không ra được chuyến có nhãn mà thiếu toạ độ.

`save_trip` **không được khai báo lại** ở migration `20261116000001`: ba tham số
`p_end_*` của nó giờ nhận NULL là xong, nên không sinh ra định nghĩa thứ hai cho một
hàm (quy tắc 3.8).

### RPC `save_trip` — khác `save_company` một điểm sống còn

`save_company` xoá sạch con rồi chèn lại. **`save_trip` không được làm vậy**: tối ưu lại
tuyến sẽ xoá sạch ảnh chứng từ.

Client gửi kèm `stop_id` của từng điểm (null = điểm mới). Hàm cập nhật điểm cũ tại chỗ,
**không đụng** `delivered_at`, `sample_taken`, `note` và ảnh; xoá điểm không còn trong
danh sách; chèn điểm mới. Thứ tự trong hàm là xoá **trước** rồi mới chèn, để "điểm nào
không còn" là câu hỏi không mơ hồ.

Ai sửa hàm này nhớ: bỏ phần giữ nguyên dữ liệu giao hàng = xoá ảnh của người dùng.

### Storage — ảnh chứng từ

Bucket `delivery-photos`, **private**. Ảnh phiếu có tên khách và chữ ký; bucket public
nghĩa là ai đoán được URL đều xem được. Đọc bằng signed URL hạn 1 giờ.

Đường dẫn `<user_id>/<trip_id>/<stop_id>/<uuid>.jpg`, và ảnh mã vào cổng ở
`<user_id>/companies/<uuid>.jpg` (cùng bucket) — **segment đầu bắt buộc là
`user_id`**, vì mọi policy phân quyền bằng `(storage.foldername(name))[1] = auth.uid()`.
Đổi cấu trúc này thì upload hỏng với lỗi quyền không chỉ về đâu.

Trình duyệt tải thẳng lên Supabase bằng anon key, **không qua server action** (nên không
dính giới hạn body 1MB của Next) và **không cần service-role key**.

Hai quy tắc bắt buộc:

- **Ghi hàng thất bại thì phải xoá file vừa tải lên.** Không thì file nằm lại vĩnh viễn
  trong hạn mức 1GB mà không gì trỏ tới.
- **Xoá chuyến/ảnh thì xoá file trước, xoá hàng sau.** Cascade chỉ xoá hàng trong DB.
  Hai ngoại lệ có lý do: **đổi** ảnh mã vào cổng (ghi hàng trước, xoá file cũ sau) và
  **gộp công ty** (như trên) — ở cả hai, làm ngược lại thì một lần ghi hỏng sẽ để
  công ty trỏ vào một file đã mất.

Nếu sau này có route của Next phục vụ ảnh, **đường dẫn không được kết thúc bằng đuôi
ảnh** — matcher trong `middleware.ts` loại trừ chúng, route sẽ lọt qua tầng xác thực.

### Type TypeScript

`src/types/database.ts` đang **viết tay** cho khớp migration. Có project rồi thì nên thay bằng:

```bash
npx supabase gen types typescript --project-id <ref> > src/types/database.ts
```

## 8. Vị trí (toạ độ) — KHÔNG DÙNG DỊCH VỤ GEOCODING

> Mục này đã thay đổi hoàn toàn so với bản đặc tả đầu. Trước đây dùng Nominatim
> (OpenStreetMap) qua `/api/geocode`. **Đã gỡ bỏ toàn bộ.**

Lý do: luồng thật của người dùng là **tìm địa điểm trên Google Maps trước rồi mới thêm vào
app**. Link Google Maps đã chứa sẵn cả tên Google đặt cho chỗ đó lẫn toạ độ chính xác, nên
một bộ geocoding thứ hai không thêm được gì mà lại tạo ra một cách để hai bên mâu thuẫn —
và nó đã xảy ra: Nominatim tra ngược toạ độ của một công ty may ra tên một trường học gần
đó, rồi chính cái tên sai ấy được gửi sang Google khi dẫn đường.

Toàn bộ logic nằm ở `src/lib/geocoding/parse-location.ts`, chạy bằng regex **trong trình
duyệt**, không gọi mạng. Test ở `parse-location.test.ts`.

| Người dùng nhập | Kết quả |
|---|---|
| Link `/maps/place/<tên>/@lat,lng` | Tên Google + toạ độ |
| Link `/maps/@lat,lng` hoặc `?q=lat,lng` | Toạ độ |
| `10.749046, 106.635174` (phẩy, chấm phẩy, hoặc space) | Toạ độ |
| Link rút gọn `maps.app.goo.gl/...` | Báo lỗi, bảo mở ra lấy link đầy đủ |
| Chữ thường | Giữ toạ độ đang có; chưa có thì không lưu được |

Hai hành vi quan trọng:

- **Dán link thì ô nhập đổi ngay thành tên/toạ độ**, không bao giờ giữ nguyên URL dài. Nếu
  giữ, chính cái URL sẽ bị lưu làm địa chỉ.
- **Sửa chữ không làm mất toạ độ.** Tên Google trả về thường dài, người dùng hay rút gọn
  lại. Toạ độ chỉ mất khi xoá trắng ô.

Nếu sau này cần tìm theo tên trong app, dùng **Google Places API** (tốn phí, cần key) —
đừng quay lại Nominatim.

## 9. Lộ trình

| Giai đoạn | Nội dung | Trạng thái |
|---|---|---|
| **0. UI/UX** | design tokens, 4 màn hình | ✅ xong, đã duyệt |
| **1. Khởi tạo** | Next + TS + Tailwind + lint/format, Supabase, `.env.example`, logo | ✅ xong |
| **2. Đăng nhập** | Google OAuth, callback, middleware, đăng xuất | ✅ xong |
| **3. Công ty** | Migration + RLS, CRUD, liên hệ nhiều dòng, nhập vị trí | ✅ xong |
| **4. Tối ưu tuyến** | Module `route-optimizer` + test, trang chính | ✅ xong |
| **5. Google Maps** | `buildGoogleMapsLinks` + test, chia chặng | ✅ xong |
| **6. Hoàn thiện** | Trạng thái loading/lỗi/rỗng, kiểm tra trên điện thoại thật | ✅ xong |
| **7. Chuyến** | Lưu chuyến, lịch tra cứu, ảnh chứng từ, lấy mẫu, đã giao | ✅ xong |
| **8. Cài đặt + luật bên phải** | Bỏ điểm kết thúc, điểm bắt đầu mặc định, tối ưu theo hành lang | ✅ xong; luật bên phải gỡ ở GĐ 9 |
| **9. Mã cổng + gộp + core mới** | Ảnh mã vào cổng, gộp công ty trùng, hộp thông tin công ty, core gần nhất trước, tìm công ty, lịch có mẫu/tỉnh xa, nhóm công ty | ⏳ đang làm |

Đã deploy: GitHub `tuquach090/beeRoute` → Vercel tự build khi push `main`.

## 10. Cấu trúc thư mục

```
src/
  app/
    login/page.tsx
    auth/callback/route.ts          đổi code lấy session
    auth/signout/route.ts           POST
    auth/auth-code-error/page.tsx
    (app)/                          nhóm route sau đăng nhập
      layout.tsx                    header + thanh tab + chặn session
      page.tsx                      tối ưu tuyến
      companies/page.tsx
      companies/new/page.tsx
      companies/[id]/edit/page.tsx
      trips/page.tsx                lịch tháng
      trips/[id]/page.tsx           xem chuyến + ảnh
      trips/[id]/map/page.tsx       bản đồ các điểm của chuyến (Leaflet + OSM)
      trips/[id]/edit/page.tsx      sửa tuyến, dùng lại RouteForm
      settings/page.tsx             điểm bắt đầu mặc định
    api/route-matrix/route.ts       POST: ma trận đường thật từ OSRM (chỉ khi optimal)
  components/
    ui/                             shadcn, không sửa tay
    route-form.tsx  company-form.tsx  company-picker-sheet.tsx
    company-list.tsx                danh sách theo nhóm + chế độ gộp
    group-section.tsx               một nhóm dạng accordion (dùng chung với bảng chọn)
    group-name-dialog.tsx           hộp tạo nhóm nhanh
    group-edit-sheet.tsx            sửa nhóm: tên + thêm/bớt công ty
    gate-photo-field.tsx            ảnh mã vào cổng trong form công ty
    contact-list-field.tsx          danh sách liên hệ + popup Zalo / chép số / sửa / xoá
    phone-actions.tsx               nút Zalo + Chép số dùng chung (form + trang chuyến)
    contact-rows.tsx                các dòng liên hệ: gọi + Zalo + chép (trang chuyến + bản đồ)
    trip-map.tsx                    bản đồ Leaflet, ghim có số
    scan-card-sheet.tsx             chụp ảnh → khung cắt → các dòng chữ → gán trường (trang tạo công ty)
    photo-cropper.tsx               kéo khung + xoay ảnh trước khi đọc chữ
    scan-photo-view.tsx             mẩu ảnh từng dòng + xem khung các dòng trên ảnh
    settings-form.tsx
    address-input.tsx  account-menu.tsx  bottom-tabs.tsx
    logo.tsx  theme-script.tsx  theme-toggle.tsx  google-*.tsx
  lib/
    supabase/                       client / server / middleware / env
    companies/                      queries.ts (đọc) + actions.ts (ghi, gộp) + storage.ts (đường dẫn ảnh mã cổng)
                                    + match.ts (tìm không dấu, chặn tên trùng) + grouping.ts (gom nhóm)
                                    + contact-links.ts (link Zalo, số để chép), có test
    trips/                          queries/actions + storage.ts (đường dẫn ảnh) + classify.ts (tỉnh xa)
                                    + map-points.ts (ghim cho bản đồ), có test
    settings/                       queries/actions + types.ts (điểm bắt đầu mặc định)
    dates/vn-date.ts                múi giờ VN + lưới lịch, có test
    images/compress.ts              nén ảnh bằng canvas, có test
    route-optimizer/                thuần TS + test: optimize.ts (gần nhất trước, mặc định),
                                    nearest-neighbor.ts, optimal.ts (vét cạn), plan.ts (ghép)
    road-distance/                  osrm.ts (gọi OSRM ở server) + client.ts, có test
    route-algorithm.ts              cách xếp chọn sẵn (ROUTE_ALGORITHM) + schema API, có test
    google-maps/                    build-links + test
    geocoding/                      parse-location + test (regex, không gọi mạng)
    validation/                     zod schema + resolver tự viết + test
    i18n/vi.ts                      toàn bộ chữ tiếng Việt
    route-draft.ts                  sessionStorage store, tách ngăn theo chuyến
    use-current-location.ts         Geolocation API
    use-visual-viewport.ts          phần màn hình bàn phím không che
    clipboard.ts                    chép chữ, có đường lùi cho trình duyệt trong app
    ocr/                            recognize.ts (Tesseract.js + canvas, browser); thuần, có test:
                                    preprocess.ts (trắng đen, chống nghiêng, xoá kẻ bảng), crop.ts, boxes.ts,
                                    layout.ts (gom dòng), card-text.ts (đoán trường, ghép kết quả)
  types/database.ts
middleware.ts
supabase/migrations/
scripts/check-contrast.mjs  scripts/copy-ocr-assets.mjs (postinstall)
public/ocr/lang/vie.traineddata.gz  (commit)   public/ocr/engine/ (sinh ra, gitignore)
docs/design.md  docs/database.md  docs/setup.md
```

## 11. Biến môi trường (`.env.example`)

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
ROUTE_ALGORITHM=nearest   # cách xếp chọn sẵn: nearest | optimal, chỉ đọc ở server (6.4)
OSRM_BASE_URL=            # trống = server demo OSRM; chỉ gọi khi chọn "Tối ưu đường thật"
```

Hai biến Supabase là bắt buộc. Hai biến sau là tuỳ chọn, cho thử nghiệm mục 6.4; không
đặt thì app chạy như mặc định. Không có key bí mật nào khác.

Chỉ dùng key **anon public**. Key `service_role` bỏ qua mọi RLS — không bao giờ đặt vào
biến có tiền tố `NEXT_PUBLIC_`.

Cấu hình Supabase, Google OAuth và các bước deploy: xem **[docs/setup.md](docs/setup.md)**.
README là phần giới thiệu dự án cho người ghé repo, không phải hướng dẫn cài đặt.

## 12. Chưa làm (để sau)

- Đăng ký bằng email/mật khẩu.
- Giao diện tìm và thêm công ty `is_public` của người khác (cờ đã có trong DB và RLS, chưa có màn hình).
- Nhiều người dùng chung một công ty (multi-tenant), phân quyền điều phối/tài xế.
- Thống kê/biểu đồ theo tuần tháng, tính lương theo chuyến (lịch sử chuyến đã có).
- Khoảng cách theo đường thật, giờ mở cửa, khung giờ giao. Đã thử OSRM và Valhalla
  (16/11/2026) với 6 điểm thật: cả hai đều không xếp ra thứ tự chủ dự án chạy, kể cả
  khi ép ghé đúng lề phải, vì không tính thời gian chờ đèn để băng qua đường lớn.
- Giao đúng bên phải trên đường lớn (TL743B). Cách duy nhất đã test ra đúng là đánh
  dấu tay "xe chạy trước cổng đi hướng nào" cho từng công ty; chủ dự án để sau.
- Nhiều điểm bắt đầu mặc định (kho sáng khác kho chiều) — hiện chỉ có một.
- Seed dữ liệu mẫu (cần `user_id` thật nên phải có người đăng nhập trước).
- PWA cài lên màn hình chính, dùng offline.
- Bộ đếm ký tự cho ô "Tên hiển thị".
- Dọn ảnh rác trong Storage: khoá ngoại cascade xoá **hàng trong DB**, không xoá file.
  Các đường xoá hiện tại đều xoá file trước rồi mới xoá hàng, nhưng nếu bước xoá file
  hỏng thì file ở lại vĩnh viễn và chưa có công cụ rà soát.
- Chuyển chuyến phụ thành chuyến chính.
- Kéo thả đổi thứ tự điểm bằng tay.
- Hàng đợi tải ảnh khi mất mạng.
