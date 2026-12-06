# Under One Sky – Dưới Một Bầu Trời

Website Year End với Supabase + Vercel.

## Bản cập nhật giao diện và hoạt động
- Memory Wall: chọn sticker khi đăng ký ức; sticker được lưu trong Supabase sau khi chạy migration.
- Vision Board: 6 template trang trí, tải ảnh cá nhân, thêm mục tiêu và sticker, tải bản hoàn chỉnh dạng PNG về máy.
- Lucky Wheel: vòng quay 12 thông điệp Kinh Thánh, quay không giới hạn; lịch sử thông điệp lưu trên trình duyệt của người tham gia.
- Photo Booth: 5 template, tải ảnh hoặc chụp camera, tạo ảnh mới và tải JPG không giới hạn. Có thể tự nguyện chia sẻ vào thư viện cộng đồng.
- Trang chủ: 6 khu vực được sắp xếp thành lưới 3 cột trên màn hình lớn và tự co giãn trên điện thoại.

## Triển khai phiên bản mới
1. Giải nén gói ZIP.
2. Tải toàn bộ nội dung bên trong thư mục `under-one-sky` lên GitHub repository đang kết nối với Vercel; ghi đè tệp trùng tên.
3. Commit lên nhánh `main`. Vercel sẽ tự động triển khai.
4. Trong Supabase > SQL Editor, chạy nội dung `supabase-visual-update.sql` một lần để thêm cột sticker cho Memory Wall.
5. Kiểm tra các chức năng trên website.

## Cấu hình
`config.js` giữ URL Supabase và Publishable/anon key hiện tại. Không đặt Service Role Key hoặc secret key trong website.
