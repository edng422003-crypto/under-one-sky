# Cập nhật Under One Sky lên GitHub và Vercel

## Các tệp cần đưa vào thư mục gốc của GitHub repository
- `index.html`
- `config.js`
- `vercel.json`

Có thể tải thêm các tệp hướng dẫn và SQL để lưu trữ trong repository:
- `README.md`
- `README_DEPLOY.md`
- `README_GITHUB_UPDATE.md`
- `supabase-schema.sql`
- `supabase-extensions.sql`

**Không tải file ZIP lên GitHub thay cho các tệp website.** Hãy giải nén ZIP trên máy tính, mở thư mục `under-one-sky`, chọn các tệp bên trong rồi tải lên GitHub bằng Add file → Upload files. Các tệp website phải nằm ở cấp gốc repository (đừng để lồng thêm một thư mục `under-one-sky`).

## Kích hoạt Lucky Wheel và Photo Booth
- Lucky Wheel sử dụng danh sách thành viên trong bảng `members`. Lịch sử người trúng được lưu trên trình duyệt đang quay.
- Photo Booth có thể chụp bằng camera hoặc tải ảnh từ thiết bị; ảnh được tạo khung và tải về ngay trên trình duyệt.
- Muốn chia sẻ ảnh vào thư viện chung, cần chạy `supabase-extensions.sql` trong Supabase SQL Editor. SQL này tạo bảng `photo_gallery`, bucket công khai `uos-photos` và chính sách truy cập tương ứng.

Ảnh trong bucket là ảnh công khai cho người tham gia sự kiện xem. Không tải ảnh riêng tư hoặc nhạy cảm lên thư viện.

## Triển khai
Sau khi tải và commit các tệp lên repository đã kết nối với Vercel, Vercel sẽ tự tạo deployment mới. Giữ nguyên repository và project Vercel `under-one-sky`; không tạo project mới. Kiểm tra Deployment mới nhất ở Vercel sau khi GitHub báo commit thành công.
