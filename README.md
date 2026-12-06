# Under One Sky – Dưới Một Bầu Trời

Website Year End responsive gồm Participant Space và Organizer Space.

## Cấu hình đã điền
- Supabase Project URL đã được điền vào `config.js`.
- Supabase Publishable Key đã được điền vào `config.js`.
- Đây là publishable key dành cho frontend; không dùng Secret/Service Role key.

## File trong dự án
- `index.html`: giao diện và chức năng website.
- `config.js`: cấu hình kết nối Supabase.
- `supabase-schema.sql`: tạo database, Row Level Security và Realtime.
- `README_DEPLOY.md`: hướng dẫn cấu hình Supabase, tạo tài khoản BTC và deploy Vercel.
- `vercel.json`: cấu hình static hosting.

## Bắt đầu
1. Trong Supabase Dashboard, mở SQL Editor → New query.
2. Dán và chạy toàn bộ `supabase-schema.sql`.
3. Tạo tài khoản BTC trong Authentication → Users.
4. Thêm UUID của tài khoản BTC vào `public.admin_users` theo hướng dẫn trong `README_DEPLOY.md`.
5. Deploy toàn bộ thư mục lên Vercel hoặc chạy thử bằng `python -m http.server 8000`.

Không bao giờ đặt Service Role/Secret Key vào frontend. Xem `README_DEPLOY.md` để biết checklist triển khai và các giới hạn hiện tại.
