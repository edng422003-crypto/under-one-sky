# Under One Sky — triển khai bản dùng chung

## 1) Cấu hình Supabase

1. Tạo project tại https://supabase.com/.
2. Mở **SQL Editor → New query**, dán toàn bộ `supabase-schema.sql`, rồi bấm **Run**.
3. Vào **Project Settings → API** (hoặc **Data API / API Keys** tùy giao diện).
4. Sao chép **Project URL** và **Publishable key** (hoặc `anon` public key cũ).
5. Mở `config.js`, điền hai giá trị:

```js
window.UOS_CONFIG = {
  url: 'https://YOUR_PROJECT.supabase.co',
  anonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY'
};
```

Chỉ dùng publishable/anon public key ở frontend. **Không bao giờ dùng `service_role` hoặc secret key trong website.**

## 2) Tạo tài khoản Ban Tổ Chức

1. Trong Supabase Dashboard, mở **Authentication → Users → Add user**.
2. Tạo tài khoản bằng email BTC và mật khẩu mạnh.
3. Sao chép UUID của user vừa tạo.
4. Mở **SQL Editor** và chạy lệnh sau, thay UUID bằng giá trị thật:

```sql
insert into public.admin_users (user_id)
values ('PASTE-AUTH-USER-UUID-HERE');
```

Chỉ user có UUID trong `admin_users` mới vào được Organizer Space. Không dùng mật khẩu demo ở trình duyệt.

## 3) Chạy thử trên máy

- Giải nén thư mục website.
- Điền `config.js`.
- Mở terminal tại thư mục và chạy `python -m http.server 8000` (hoặc dùng VS Code Live Server).
- Truy cập `http://localhost:8000`.
- Thử đăng ký tên/nhóm từ hai trình duyệt hoặc hai thiết bị; dữ liệu được lưu chung và cập nhật realtime.

Không nên mở file bằng đường dẫn `file://` khi kiểm tra kết nối; hãy chạy qua local server.

## 4) Deploy lên Vercel

1. Đưa toàn bộ thư mục này lên một GitHub repository.
2. Vào https://vercel.com/ → **Add New → Project**, import repository.
3. Framework preset chọn **Other**; Build Command và Output Directory để trống/mặc định.
4. Deploy. Vì đây là website tĩnh, Vercel sẽ phục vụ `index.html` trực tiếp.
5. Thử đường link Vercel trên điện thoại và máy tính.

Nếu đổi tên miền, thêm domain tại Vercel. Nếu sau này bật email login/magic link, thêm domain vào Supabase Authentication → URL Configuration.

## 5) Chức năng và giới hạn hiện tại

- Memory Wall, Wish Box, danh sách thành viên và Vision Board chia sẻ dùng Supabase khi `config.js` đã có thông tin.
- Các bảng được đăng ký Supabase Realtime để tự cập nhật giữa người tham gia.
- BTC đăng nhập bằng Supabase Auth và phải có mặt trong `admin_users`; quyền ẩn/xóa dữ liệu được kiểm tra bởi Row Level Security.
- Vision Board riêng tư hiện lưu trên trình duyệt của người tạo; nút chia sẻ mới đưa bản đồ lên cộng đồng.
- Đăng nhập người tham gia hiện là tên/biệt danh + nhóm theo yêu cầu, không phải tài khoản xác thực. Vì vậy không nên dùng nội dung người tham gia như dữ liệu bí mật; người khác có thể nhập cùng biệt danh. Nếu cần chống giả mạo danh tính hoặc chống spam mạnh hơn, cần thêm mã sự kiện/OTP hoặc xác thực người tham gia.
- Ảnh Vision Board hiện thêm bằng URL ảnh công khai. Chưa có upload ảnh vào Supabase Storage.

## 6) Checklist bảo mật trước sự kiện

- Tạo tài khoản BTC riêng, mật khẩu mạnh, không chia sẻ tài khoản chung nếu có thể.
- Không công khai Service Role/Secret key.
- Trong Supabase Authentication, bật CAPTCHA/rate limits nếu sự kiện có nguy cơ spam; cân nhắc giới hạn đăng ký và nội dung.
- Chỉ chia sẻ URL website cho người tham gia; không chia sẻ quyền Supabase Dashboard.
- Kiểm tra thử quyền ẩn/xóa bằng tài khoản BTC và thử gửi nội dung bằng cửa sổ ẩn danh.
