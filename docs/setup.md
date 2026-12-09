# Cài đặt và deploy BeeRoute

Hướng dẫn dựng một bản BeeRoute từ đầu: chạy trên máy, tạo Supabase, bật đăng nhập
Google, deploy lên Vercel. Giới thiệu dự án nằm ở [README](../README.md).

---

## Chạy trên máy

```bash
npm install
cp .env.example .env.local   # rồi điền giá trị, xem "Thiết lập Supabase"
npm run dev
```

Mở http://localhost:3000 — chưa đăng nhập sẽ tự chuyển về `/login`.

| Lệnh | Việc |
|---|---|
| `npm run dev` | Dev server |
| `npm run build` | Build production |
| `npm start` | Chạy bản đã build |
| `npm test` | Test logic thuần (vitest) |
| `npm run lint` | ESLint |
| `npm run format` | Prettier, ghi đè file |
| `npm run format:check` | Prettier, chỉ kiểm tra |
| `npm run check:contrast` | Kiểm tra tương phản màu đạt WCAG |

> **Không có `.env.local` thì app sẽ báo lỗi ngay.** Đó là cố ý — thà hỏng lúc
> khởi động còn hơn chạy được rồi mới lặng lẽ sai khi gọi database.

---

## Thiết lập Supabase

Làm một lần. Khoảng 15 phút.

### 1. Tạo project

1. Vào https://supabase.com → **New project**.
2. **Region**: bấm **"Need a specific region?"** rồi chọn **Southeast Asia
   (Singapore)**. Để "Auto" hoặc chọn chung chung "Pacific" có thể ra Tokyo.
   Tạo xong không đổi vùng được.
3. **Data access**: giữ **Enable Data API**, tick **Grant API access to new tables
   automatically** (các migration cũ không tự cấp quyền đọc ghi bảng; thiếu ô này
   app báo `permission denied`).
4. Đặt mật khẩu database và **lưu lại** — Supabase không cho xem lại.

### 2. Lấy key cho `.env.local`

**Project Settings → API Keys**, chép hai giá trị:

```
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<Publishable key, dạng sb_publishable_…>
```

Chỉ cần hai biến này. App không gọi dịch vụ bản đồ nào khác — vị trí lấy từ
link Google Maps bạn dán vào.

Tuỳ chọn, cho cách xếp theo đường thật (CLAUDE.md mục 6.4):

```
ROUTE_ALGORITHM=optimal   # cách xếp được chọn sẵn; mặc định nearest
OSRM_BASE_URL=            # trống = server demo công cộng, chỉ để thử
```

Người dùng đổi cách xếp được ngay trên trang tối ưu, nên `ROUTE_ALGORITHM` chỉ quyết
định lựa chọn nào được chọn sẵn. Đổi biến trên Vercel thì phải **Redeploy**. Mỗi lần
người dùng chọn "Tối ưu đường thật", toạ độ các điểm giao được gửi tới server OSRM.

Chỉ dùng key **publishable / anon**. Key **secret / service_role** bỏ qua mọi quy
tắc RLS, không bao giờ đưa vào biến có tiền tố `NEXT_PUBLIC_` (Next sẽ nhúng thẳng
vào JavaScript gửi xuống trình duyệt).

### 3. Chạy migration

**SQL Editor → New query**, chạy **lần lượt từng file** trong
`supabase/migrations/`, đúng thứ tự tên file (cũ trước, mới sau).

Hoặc bằng CLI:

```bash
npx supabase link --project-ref <project-ref>
npx supabase db push
```

Kiểm tra: **Table Editor** phải thấy 7 bảng — `profiles`, `companies`,
`company_contacts`, `company_groups`, `trips`, `trip_stops`, `trip_stop_photos` —
và cột **RLS enabled** đều bật.

### 4. Kiểm tra bucket ảnh

Migration `20261025000002_delivery_photos_bucket.sql` tạo bucket `delivery-photos` và
các policy. Vào **Storage** xem bucket đã có và đang ở chế độ **private** chưa.

Nếu migration báo lỗi quyền ở phần `create policy ... on storage.objects` — bảng đó
thuộc `supabase_storage_admin`, một số project không cho đụng từ SQL thường — thì tạo
tay 4 policy trong **Storage → Policies** cho bucket `delivery-photos`, mỗi policy một
thao tác (select/insert/update/delete), cùng một điều kiện:

```sql
bucket_id = 'delivery-photos'
and (storage.foldername(name))[1] = auth.uid()::text
```

### 5. Bật đăng nhập Google

**a) Google Cloud Console** — https://console.cloud.google.com

1. Tạo project (hoặc chọn project có sẵn).
2. **APIs & Services → OAuth consent screen**: chọn **External**, điền tên app
   và email. Ở phần **Test users**, thêm email Gmail của bạn — nếu không, app ở
   chế độ Testing sẽ từ chối đăng nhập.
3. **Credentials → Create credentials → OAuth client ID**, loại **Web application**.
4. **Authorized redirect URIs** — thêm đúng URI này:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   Đây là callback của **Supabase**, không phải của app. Người ta hay nhầm chỗ này.

5. Chép **Client ID** và **Client secret**. Secret là khoá bí mật: không dán vào
   chat, issue hay commit.

**b) Supabase Dashboard**

1. **Authentication → Sign In / Providers → Google**: bật lên, dán Client ID +
   Client secret, **Save**.
2. **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000` (khi deploy thì đổi thành domain thật)
   - **Redirect URLs**: thêm cả hai dòng
     ```
     http://localhost:3000/**
     https://<domain-khi-deploy>/**
     ```

### 6. Thử

```bash
npm run dev
```

Vào http://localhost:3000 → bị đẩy về `/login` → bấm **Đăng nhập bằng Google** →
chọn tài khoản → quay lại trang chính, góc phải header hiện ảnh đại diện.

Vào **Table Editor → profiles**, phải thấy một dòng vừa được tạo tự động.

---

## Deploy lên Vercel

1. Import repo vào Vercel.
2. **Settings → Environments → Production → Environment Variables**: thêm
   `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_ANON_KEY`, kiểu **Config**
   (hai giá trị này vốn công khai; dữ liệu được bảo vệ bằng RLS).
3. **Settings → Functions → Function Region**: chọn **cùng vùng với Supabase**
   (Singapore → `sin1`). Server và database cách nhau một đại dương thì mỗi truy
   vấn mất ~200ms, mỗi trang lại có vài truy vấn nối đuôi nhau — đã gặp, trang
   chậm hẳn 1–2 giây.
4. Quay lại Supabase → **Authentication → URL Configuration**, đổi **Site URL**
   thành domain thật và thêm `https://<domain>/**` vào Redirect URLs.

Không cần sửa gì trong Google Cloud Console — redirect URI vẫn trỏ về Supabase.

Đổi biến môi trường xong phải **Redeploy** mới có tác dụng: Next nhúng các biến
`NEXT_PUBLIC_` vào lúc build.

Có migration mới thì chạy nó trên Supabase **trước** khi push code dùng tới nó —
Vercel tự deploy ngay khi push `main`.
