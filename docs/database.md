# BeeRoute — Database

Schema nằm ở `supabase/migrations/`. File này giải thích **vì sao** nó như vậy.

| Migration | Nội dung |
|---|---|
| `20261018000001_init.sql` | `profiles`, `companies`, `company_contacts` |
| `20261018000004_fix_contact_without_phone.sql` | định nghĩa hiện hành của RPC `save_company` |
| `20261025000001_trips.sql` | `trips`, `trip_stops`, `trip_stop_photos` + RPC `save_trip` |
| `20261025000002_delivery_photos_bucket.sql` | bucket Storage `delivery-photos` + policy |
| `20261116000001_optional_end_and_default_start.sql` | bỏ điểm kết thúc bắt buộc + điểm bắt đầu mặc định |

## Bảy bảng

```
auth.users  (Supabase quản lý)
    │
    ├─ 1:1 ─→ public.profiles          thông tin cơ bản lấy từ Google
    │
    ├─ 1:N ─→ public.company_groups    nhóm do người dùng tự đặt (từ 29/11/2026)
    │              │
    │              └─ 0..1 ← public.companies.group_id
    │
    ├─ 1:N ─→ public.companies         user_id = chủ sở hữu
    │              │
    │              └─ 1:N ─→ public.company_contacts
    │
    └─ 1:N ─→ public.trips             một chuyến = một tuyến đã tối ưu, có ngày
                   │
                   └─ 1:N ─→ public.trip_stops
                                  │
                                  └─ 1:N ─→ public.trip_stop_photos
```

Bốn bảng đầu là danh mục — thứ người dùng khai báo một lần rồi dùng lại. Ba bảng
sau là lịch sử vận hành — sinh ra mỗi lần chạy xe. Hai nhóm này có luật phân
quyền **khác nhau**, xem mục [Chuyến](#chuyến-trips-trip_stops-trip_stop_photos).

### `profiles`

Supabase đã có sẵn `auth.users`, nhưng schema `auth` không nên truy vấn trực
tiếp từ app. `profiles` là bản sao của vài trường cần hiển thị:
`email`, `full_name`, `avatar_url`.

Dòng profile được tạo **tự động** bởi trigger `on_auth_user_created` chạy sau
khi Supabase chèn vào `auth.users`. App không phải tự insert.

Từ 16/11/2026 bảng này giữ thêm **tuỳ chọn của người dùng**:

```sql
default_start_label text
default_start_lat   double precision
default_start_lng   double precision
```

Đây là điểm xuất phát tự điền cho mọi tuyến mới — thường là kho lấy hàng. Nó nằm ở
`profiles` chứ không phải một bảng riêng vì nó là **một dòng cho một người**, và
`profiles` đã sẵn RLS chỉ-chủ-sở-hữu nên không phải viết policy mới.

Ràng buộc `profiles_default_start_complete` bắt ba cột phải đi cùng nhau. Thiếu toạ
độ thì cái nhãn không điền được vào đâu, nhưng nhìn vào màn Cài đặt vẫn tưởng đã lưu
xong — kiểu hỏng im lặng khó chịu nhất.

Trigger dùng `security definer` để bỏ qua RLS — lúc đó chưa có session nên
không chèn được bằng quyền thường.

Google trả metadata với tên trường không thống nhất, nên trigger thử lần lượt:
`full_name` rồi `name`, `avatar_url` rồi `picture`.

### `companies`

Giống đặc tả ở mục 7 CLAUDE.md, **cộng thêm một cột**:

```sql
is_public boolean not null default false
```

Tên là `is_public` chứ không phải `public` vì `public` cũng là tên schema trong
Postgres — viết `public` trần trong một policy đọc rất mơ hồ.

Từ `20261120000001` thêm **ảnh mã vào cổng**:

```sql
gate_photo_path text   -- null = chưa có ảnh
check (gate_photo_path is null or split_part(gate_photo_path, '/', 1) = user_id::text)
```

Một cột chứ không phải bảng, vì chủ dự án chốt **mỗi công ty một ảnh** và không
muốn thêm bảng. Cột giữ **đường dẫn** trong bucket `delivery-photos`
(`<user_id>/companies/<uuid>.jpg`), không phải URL: bucket private, URL là signed
URL sinh lúc đọc. Check ở trên lặp lại đúng điều kiện của policy bucket — một
hàng trỏ vào thư mục người khác là một ảnh chủ của nó không bao giờ mở hay xoá
được.

Ảnh được ghi bằng một câu `update` riêng sau `save_company`, **không** thêm tham
số vào hàm: đổi chữ ký nghĩa là khai báo hàm lần hai (quy tắc 3.8 CLAUDE.md). Cái
giá là hai lần ghi không chung transaction — lần sau hỏng thì công ty đã lưu mà
chưa có ảnh, và trình duyệt xoá file vừa tải.

### `company_contacts`

Bảng con, `on delete cascade` theo `companies`. Xoá công ty là mất luôn liên hệ.
`sort_order` để giữ thứ tự các dòng liên hệ người dùng nhập.

### `company_groups` — nhóm công ty

Migration `20261129000001`. Mỗi công ty thuộc **tối đa một** nhóm, qua
`companies.group_id` (cho phép NULL).

```sql
company_groups (id, user_id, name, created_at, updated_at, unique (id, user_id))
unique index (user_id, lower(btrim(name)))
companies.group_id → foreign key (group_id, user_id)
                     references company_groups (id, user_id)
                     on delete set null (group_id)
```

- **Bảng chứ không phải cột chữ**, chủ dự án chọn: tạo được nhóm rỗng trước khi
  xếp công ty vào, và đổi tên nhóm chỉ sửa một dòng.
- **Khoá ngoại ghép `(group_id, user_id)`**: công ty chỉ xếp được vào nhóm *cùng
  chủ*. Khoá ngoại thường chỉ trên `group_id` sẽ nhận bất kỳ id nhóm nào client gửi
  lên, vì kiểm tra khoá ngoại không đi qua RLS.
- **Xoá nhóm không xoá công ty**: `on delete set null (group_id)` (cú pháp Postgres
  15+) chỉ đưa `group_id` về NULL, giữ nguyên `user_id`. Công ty ra ngoài thành
  công ty lẻ.
- **Tên nhóm không trùng** (không phân biệt hoa thường, khoảng trắng hai đầu) bằng
  unique index thật — khác tên công ty, vì bảng mới nên không có dữ liệu cũ trùng.
  App còn gộp khoảng trắng giữa các chữ trước khi lưu (`src/lib/validation/group.ts`).
- **Chỉ chủ sở hữu thấy**, không có nhánh `or is_public`, kể cả khi công ty trong
  nhóm là công khai.
- **Có `grant` tường minh** cho `authenticated` ngay trong migration, không trông
  vào ô "Grant API access to new tables automatically" lúc tạo project.
- Gán nhóm khi lưu công ty bằng câu `update` riêng sau `save_company`, cùng câu với
  ảnh mã vào cổng — không đổi chữ ký hàm (quy tắc 3.8).
- **Gộp công ty**: công ty giữ lại giữ nhóm của nó; nhóm của các công ty bị gộp bỏ đi.
- **`is_far boolean not null default false`** (migration `20261229000001`): nhóm
  "tỉnh xa / đi xa". Chuyến nào ghé một công ty trong nhóm như vậy hiện là **Tỉnh xa**
  trên lịch. Cột trên nhóm chứ không trên từng công ty: chủ dự án vốn đã gom khách
  xa vào chung nhóm, bật một công tắc là đánh dấu cả nhóm. **Không lưu gì lên
  chuyến** — tính lúc đọc lịch (`src/lib/trips/queries.ts`), nên bật/tắt nhóm thì
  chuyến cũ cũng đổi nhãn theo.
- **Sửa nhóm** (`updateGroup` trong `src/lib/companies/actions.ts`): đổi tên trước,
  rồi tính ai vào ai ra **so với thành viên hiện có trong database** (không tin vào
  màn hình có thể đã cũ), rồi hai câu `update`. Ba câu riêng, **không chung
  transaction** — làm nguyên tử thì phải thêm hàm Postgres và một migration nữa. Hỏng
  giữa chừng thì nhóm cập nhật dở nhưng không mất gì, mở lại màn hình sửa là thấy
  đúng trạng thái. Tên trùng thì dừng ngay từ bước đổi tên, chưa ai bị chuyển.

Đã chạy thử migration bằng PGlite: xếp vào nhóm người khác bị chặn, tên trùng bị
chặn, xoá nhóm thì công ty còn nguyên và ra ngoài.

## Cờ `is_public` công khai những gì

> **Quyết định của chủ dự án: công khai TẤT CẢ.**
>
> Khi `is_public = true`, mọi người dùng đã đăng nhập đọc được toàn bộ dòng
> công ty đó — **bao gồm số điện thoại liên hệ và ghi chú nội bộ**.

Tôi đã nêu rủi ro trước khi làm: ghi chú thường chứa thông tin riêng kiểu "gọi
anh Hùng trước 15 phút", "thủ tục vào cổng"; số điện thoại là dữ liệu cá nhân
của người thứ ba và công khai rồi thì khó thu hồi. Chủ dự án vẫn chọn phương án
này, nên đây là **hành vi cố ý, không phải lỗi**.

Muốn siết lại sau này thì sửa đúng hai chỗ:

1. Policy `companies_select_own_or_public` — bỏ `or is_public` nếu muốn tắt hẳn
   chia sẻ, hoặc tạo một view chỉ lộ `display_name, address, lat, lng`.
2. Policy `company_contacts_select_via_company` — bỏ `or c.is_public` để giữ
   riêng số điện thoại trong khi vẫn cho người khác thấy tên và địa chỉ.

## Gộp công ty — `merge_companies(p_target_id, p_source_ids)`

Migration `20261120000001`. Gộp các công ty nguồn vào công ty giữ lại rồi xoá
nguồn, **trong một transaction**:

| Dữ liệu của công ty nguồn | Đi đâu |
|---|---|
| Liên hệ | Chuyển sang, bỏ dòng trùng (cùng số; dòng chỉ có tên thì cùng tên, không phân biệt hoa thường) — trùng với công ty giữ lại lẫn trùng giữa các nguồn với nhau |
| Ghi chú | Nối vào cuối ghi chú công ty giữ lại, bỏ ghi chú rỗng và trùng y hệt |
| Ảnh mã vào cổng | Công ty giữ lại có ảnh thì giữ ảnh đó; không có thì lấy ảnh của nguồn đầu tiên (theo thứ tự trong `p_source_ids`) có ảnh |
| `trip_stops` | Trỏ `company_id` về công ty giữ lại **và ghi đè snapshot** tên/địa chỉ/toạ độ |

**Ghi đè snapshot là cố ý và là chỗ duy nhất được làm vậy.** Ở mọi nơi khác
`trip_stops` giữ nguyên thông tin lúc chạy. Nhưng gộp nghĩa là các công ty đó
vốn là một — nhập trùng — nên chủ dự án muốn chuyến cũ hiện đúng một tên.

Kiểm tra chủ sở hữu **tường minh** (`user_id = auth.uid()`), không phó mặc RLS:
RLS cho *đọc* công ty `is_public` của người khác, và gộp công ty người khác vào
của mình phải báo lỗi rõ chứ không được chạy nửa vời.

Chuyến của **người khác** từng ghé một công ty nguồn (khi nó `is_public`) không bị
sửa — RLS trên `trip_stops` chặn — và chỉ mất `company_id` khi nguồn bị xoá, y như
xoá thường.

Hàm trả về `text[]` các đường dẫn ảnh không còn hàng nào trỏ tới. Server action
xoá các file đó **sau khi** transaction xong — ngược quy tắc "xoá file trước" ở
mục Storage, có chủ ý: gộp hỏng giữa chừng thì không được mất ảnh mà các công ty
vẫn đang hiện. Xoá file hỏng thì file thành rác (xem Chưa làm).

Không `security definer`, `revoke all from public, anon`, `grant execute to
authenticated`, lỗi tiếng Việt — như `save_company` và `save_trip`. Đã chạy thử
bằng PGlite: gộp trùng liên hệ, ghi chú, ảnh, snapshot, và bốn trường hợp từ chối.

## Chuyến (`trips`, `trip_stops`, `trip_stop_photos`)

Đặc tả đầu tiên ghi *"KHÔNG lưu kết quả tối ưu tuyến"*. Chủ dự án gỡ quy tắc đó
ngày 25/10/2026 để tra cứu được lịch sử và đính kèm ảnh chứng từ. Đảo một quy
tắc thì phải ghi lại, nên nó nằm ở đây thay vì âm thầm xuất hiện trong schema.

### `trips`

Một chuyến là một tuyến đã tối ưu, thuộc về một **ngày** và một **buổi**.

> **16/11/2026 — điểm kết thúc thành tuỳ chọn.** Form không hỏi nữa; chuyến kết thúc
> ở điểm giao cuối cùng. Ba cột `end_label` / `end_lat` / `end_lng` được cho phép
> NULL **chứ không bị xoá**: các chuyến ghi trước ngày đó thật sự có điểm kết thúc,
> và xoá cột là viết lại một dữ kiện đã đúng vào lúc nó được ghi. Ràng buộc
> `trips_end_all_or_nothing` giữ ba cột đi cùng nhau, vì một chuyến có nhãn mà thiếu
> toạ độ sẽ lặng lẽ mất điểm đến trong link Google Maps.
>
> `save_trip` **không được khai báo lại** ở migration đó. Ba tham số `p_end_*` chỉ
> cần nhận NULL, nên không sinh ra định nghĩa thứ hai cho cùng một hàm — bài học
> `save_company` ở quy tắc 3.8.

```sql
trip_date      date   not null                   -- không phải timestamptz
slot           text   check in ('morning','afternoon')
slot_position  int    not null default 0         -- 0 = chuyến chính, >0 = phụ
total_straight_km double precision
method         text   check in ('exact','heuristic')
```

Bốn cái tên ở trên đều là quyết định, không phải mặc định:

- **`trip_date` là `date`.** Postgres `now()` và `new Date()` trên Vercel đều
  chạy UTC; từ 0h đến 7h giờ Việt Nam chúng báo **hôm qua**. Một chuyến thuộc về
  ngày lịch ở UTC+7, không thuộc về một mốc thời gian. Mọi câu hỏi "hôm nay là
  ngày nào" đi qua `todayInVn()` trong `src/lib/dates/vn-date.ts` — đó là nơi duy
  nhất trong codebase dùng `Intl` cho múi giờ.
- **`slot_position`, không phải `position`.** `position` là tên hàm có sẵn của
  SQL (`position(x in y)`); đặt cột tên đó thì mọi truy vấn viết `position` trần
  đều mơ hồ. Giá trị do **server tự tính** (`coalesce(max(slot_position)+1, 0)`
  trong cùng `(user_id, trip_date, slot)`), không nhận từ client: chuyến đầu của
  buổi tự thành chính, các chuyến sau tự vào ô phụ.
- **`total_straight_km`, không phải `total_km`.** Mục 6.2 CLAUDE.md nhấn mạnh đây
  là khoảng cách **đường chim bay**, chỉ dùng để sắp thứ tự. Tên cột giữ luôn
  cảnh báo đó, kẻo người đọc sau hiểu thành quãng đường thật.
- **`method`** ghi lại thuật toán đã dùng. Từ 20/11/2026 luôn là `heuristic`
  (gần nhất trước); chuyến cũ có thể ghi `exact` (duyệt hết hoán vị, ≤ 8 điểm).

### `trip_stops`

Điểm dừng **snapshot** `display_name`, `address`, `lat`, `lng` tại thời điểm chạy.

```sql
company_id uuid references companies(id) on delete set null
```

`set null` chứ không `cascade`: xoá một công ty **không** được làm mất điểm dừng
trong chuyến cũ. Snapshot vẫn đọc được tên và địa chỉ của hôm đó.

Nhưng **số điện thoại thì đọc sống** từ `companies`, không snapshot — tài xế đứng
ở cổng cần số của hôm nay, không phải số ba tháng trước. Xem `getTrip()` trong
`src/lib/trips/queries.ts`.

Ba cột dữ liệu giao hàng: `delivered_at timestamptz` (null = chưa giao),
`sample_taken boolean`, `note text`.

### `trip_stop_photos`

`storage_path` trỏ tới file trong bucket, `kind` phân loại
(`order` / `receipt` / `warehouse` / `sample`), `taken_at` ghi giờ.

Bảng này **chỉ giữ đường dẫn**. File nằm trong Storage, và khoá ngoại cascade chỉ
xoá **hàng trong DB** — xem mục [Storage](#storage--ảnh-chứng-từ).

### RPC `save_trip` — khác `save_company` một điểm sống còn

`save_company` **xoá sạch con rồi chèn lại**. Nếu `save_trip` làm vậy thì mỗi lần
tối ưu lại tuyến sẽ **xoá hết ảnh chứng từ** của chuyến đó.

Nên `save_trip` làm diff, không làm replace. Client gửi kèm `stop_id` của từng
điểm:

| `stop_id` client gửi | Hàm làm gì |
|---|---|
| có giá trị | `update` `sort_order` + `leg_km` + snapshot. **Không đụng** `delivered_at`, `sample_taken`, `note`, ảnh |
| `null` | `insert` điểm mới |
| điểm cũ không còn trong danh sách gửi lên | `delete` (cascade xoá hàng ảnh của nó) |

Hai chi tiết về thứ tự và cách khớp:

- Trong hàm, **`delete` chạy trước `insert`**. Ngược lại thì "điểm nào không còn
  trong danh sách" trở thành câu hỏi mơ hồ, vì điểm mới vừa chèn cũng chưa có
  trong mảng client gửi.
- Khớp bằng `stop_id` tường minh chứ không bằng `company_id`, vì `company_id` có
  thể null (công ty đã xoá) và về lý thuyết một tuyến ghé cùng một công ty hai
  lần vẫn hợp lệ.

`tripSchema` ở `src/lib/validation/trip.ts` **chặn `stop_id` trùng nhau**.
`update ... from` với hai dòng cùng id không báo lỗi — Postgres lặng lẽ chọn một
dòng bất kỳ, nên phải loại ở tầng validate.

> Ai sửa hàm này nhớ: bỏ phần giữ nguyên dữ liệu giao hàng = **xoá ảnh của người
> dùng**. Đây là ca kiểm thử thủ công số 6 trong kế hoạch, không có test tự động
> nào phủ được vì cần database thật.

Giữ nguyên mọi quy ước của `save_company`: `p_trip_id` null = tạo mới,
`returning ... into` rồi kiểm tra null để báo lỗi quyền, **không** `security
definer` (RLS vẫn áp dụng đủ), `revoke all from public, anon` +
`grant execute to authenticated`, thông báo lỗi tiếng Việt.

Và theo quy tắc 3.8 CLAUDE.md: hàm này **chỉ được khai báo ở đúng một migration**.

## Storage — ảnh chứng từ

Bucket `delivery-photos`, **private**.

Ảnh phiếu có tên khách hàng và chữ ký. Bucket public nghĩa là ai đoán được URL
đều xem được, không cần đăng nhập. Đọc ảnh bằng `createSignedUrl()` hạn 1 giờ.

Đường dẫn: `<user_id>/<trip_id>/<stop_id>/<uuid>.jpg`

Ảnh mã vào cổng dùng chung bucket: `<user_id>/companies/<uuid>.jpg`. Segment thứ
hai `companies` không đụng được thư mục chuyến, vốn là uuid.

**Segment đầu bắt buộc là `user_id`**, vì cả bốn policy trên `storage.objects`
phân quyền bằng `(storage.foldername(name))[1] = auth.uid()::text`. Đổi cấu trúc
đường dẫn thì upload hỏng với lỗi quyền không chỉ về đâu.

Bucket giới hạn 5MB/file và chỉ nhận `image/jpeg`, `image/png`, `image/webp`.
**HEIC bị loại có chủ ý**: iPhone chọn từ thư viện có thể trả HEIC, Safari hiển
thị được nhưng Chrome trên Android thì không — nhận vào là tạo ra ảnh vỡ trên
nửa số thiết bị. Thay vào đó `src/lib/images/compress.ts` báo lỗi rõ ràng.

Trình duyệt tải thẳng lên Supabase bằng anon key + session hiện tại, **không qua
server action** (nên không dính giới hạn body 1MB của Next) và **không cần
service-role key**.

Hai quy tắc bắt buộc, cả hai đều về file rác:

1. **Ghi hàng thất bại thì phải xoá file vừa tải lên.** Không thì file nằm lại
   vĩnh viễn trong hạn mức 1GB mà không có gì trỏ tới để tìm lại.
2. **Xoá chuyến/ảnh thì xoá file trước, xoá hàng sau.** Cascade của khoá ngoại
   chỉ xoá hàng trong DB; Postgres không biết gì về bucket.

   Hai ngoại lệ, cùng một lý do — công ty không được trỏ vào file đã mất:
   **đổi** ảnh mã vào cổng (ghi hàng mới trước, xoá file cũ sau) và **gộp công
   ty** (xoá file thừa sau khi transaction xong).

Ảnh mã vào cổng **chỉ tải lên lúc bấm Lưu**, không phải lúc chọn, để chọn rồi bỏ
ngang không để lại file rác.

Dung lượng: gói free cho 1GB. Nén về cạnh dài 1600px / JPEG 0.8 đưa ảnh 2.5MB
xuống ~300KB. Với 2 chuyến/ngày × 7 điểm × 2 ảnh thì khoảng 3,5 tháng mới đầy.
Nút duy nhất cần xoay nếu muốn gấp đôi thời gian đó: `MAX_EDGE_PX` 1600 → 1280.

## Row Level Security

RLS bật trên cả bảy bảng. Không có policy nào cho vai trò `anon` — chưa đăng nhập
là không đọc được gì.

| Bảng | Đọc | Ghi |
|---|---|---|
| `profiles` | dòng của chính mình | sửa dòng của chính mình; insert do trigger |
| `companies` | của mình **hoặc** `is_public = true` | chỉ chủ sở hữu |
| *(bucket)* ảnh mã vào cổng | **chỉ chủ thư mục**, kể cả khi công ty `is_public` | chỉ chủ thư mục |
| `company_contacts` | theo đúng quyền đọc của công ty cha | chỉ chủ sở hữu công ty cha |
| `company_groups` | **chỉ của mình** | chỉ của mình |
| `trips` | **chỉ của mình** | chỉ của mình |
| `trip_stops` | theo quyền đọc chuyến cha | chỉ chủ sở hữu chuyến cha |
| `trip_stop_photos` | theo quyền đọc điểm dừng cha | chỉ chủ sở hữu điểm dừng cha |

### Chuyến không có nhánh `or is_public`

Ba bảng chuyến **chỉ chủ sở hữu đọc được**, không có ngoại lệ nào. Đây là điểm
khác `companies` một cách cố ý:

> Công ty có thể công khai, nhưng việc bạn ghé đó sáng thứ Ba thì không.

Danh mục công ty là thứ chia sẻ được — tên, địa chỉ, số điện thoại của một nơi
nhận hàng. Lịch sử chuyến là **dấu vết di chuyển của một người cụ thể**, cộng với
ảnh chứng từ có tên khách và chữ ký. Hai loại dữ liệu này không chung một luật
được, nên đừng copy policy của `companies` sang đây.

Hai điểm đáng chú ý trong policy ghi:

- `companies_insert_own` có `with check (user_id = auth.uid())`. Không có dòng
  này thì client gửi lên một row gắn `user_id` của người khác vẫn lọt.
- Policy của `company_contacts` kiểm tra quyền qua `exists (select 1 from
  companies …)`. Người khác **không** chèn được liên hệ vào công ty public của
  bạn — đọc được không có nghĩa là ghi được.

## Index

| Index | Phục vụ |
|---|---|
| `companies_user_id_idx` | danh sách công ty của một người |
| `companies_is_public_idx` | tìm công ty người khác chia sẻ (partial, chỉ index dòng `is_public = true`) |
| `company_contacts_company_id_idx` | lấy liên hệ theo công ty, đã sắp theo `sort_order` |
| `company_groups_user_name_key` | unique: không trùng tên nhóm của một người |
| `companies_group_id_idx` | công ty theo nhóm; xoá nhóm thì đặt NULL nhanh |
| `trips_user_date_idx` | `(user_id, trip_date)` — phục vụ cả lưới lịch tháng lẫn một ngày |
| `trip_stops_trip_id_idx` | lấy điểm dừng theo chuyến, đã sắp theo `sort_order` |
| `trip_stop_photos_stop_id_idx` | lấy ảnh theo điểm dừng |

Truy vấn tháng **không bao giờ `order by slot`**: xếp chữ thì `'afternoon'` đứng
trước `'morning'`, tức là buổi chiều lên trước buổi sáng. Thứ tự buổi do code sắp,
xem `listTripsForMonth()`.

## `updated_at`

Hàm `set_updated_at()` dùng chung, gắn trigger `before update` cho `profiles`,
`companies`, `trips` và `trip_stops`. App không cần tự set.

`company_contacts` không có `updated_at` — đúng theo đặc tả mục 7.
`trip_stop_photos` cũng không: một ảnh đã tải lên thì không sửa, chỉ xoá.

## TypeScript types

`src/types/database.ts` đang **viết tay** cho khớp migration. Khi project
Supabase đã có, thay bằng bản sinh tự động:

```bash
npx supabase gen types typescript --project-id <project-ref> > src/types/database.ts
```

Sửa migration thì nhớ sinh lại, nếu không type sẽ nói dối.

## Chưa làm

- **Seed dữ liệu mẫu** (mục 7 CLAUDE.md) — chưa có, vì seed cần `user_id` thật
  mà id đó chỉ tồn tại sau lần đăng nhập đầu tiên.
- **Dọn file rác trong Storage.** Mọi đường xoá hiện tại đều xoá file trước rồi
  mới xoá hàng, nhưng nếu bước xoá file hỏng thì file ở lại vĩnh viễn và chưa có
  công cụ nào rà soát bucket để tìm file không còn ai trỏ tới.
- **Thống kê theo tuần/tháng** (đếm chuyến, tổng km, tính lương) — dữ liệu đã
  đủ trong `trips`, chỉ còn thiếu màn hình.
- **Giao diện tìm công ty `is_public` của người khác** — cờ và policy đã có từ
  đầu, chưa có chỗ nào trong app dùng tới. Làm màn hình này thì phải quyết lại
  ảnh mã vào cổng: người khác đọc được `gate_photo_path` nhưng policy bucket
  không cho mở file.

(Hai mục cũ — RPC `save_company` và migration transaction — đã xong, xem
`20261018000004_fix_contact_without_phone.sql`.)
