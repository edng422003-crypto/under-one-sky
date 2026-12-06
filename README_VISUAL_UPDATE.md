# Under One Sky – Visual Update

## Nội dung cập nhật
- Memory Wall: bộ sticker trang trí; cần chạy `supabase-visual-update.sql` một lần để lưu sticker lên Supabase.
- Vision Board: 6 template, tải ảnh cá nhân, thêm mục tiêu/sticker, xuất PNG về máy. Vision Board cá nhân được lưu cục bộ trên trình duyệt; chia sẻ cộng đồng vẫn gửi nội dung mục tiêu như trước.
- Lucky Wheel: thay vòng quay thành 12 thông điệp Kinh Thánh đã cung cấp; không giới hạn lượt quay; lịch sử lưu trên thiết bị người tham gia.
- Photo Booth: 5 khung ảnh, tải ảnh/chụp camera, tạo ảnh mới không giới hạn, tải JPG về máy. Chia sẻ thư viện vẫn yêu cầu bucket `uos-photos` đã được tạo theo SQL mở rộng trước đó.
- Trang chủ: bố cục 6 tiện ích thành lưới gọn, màu sắc phân biệt theo chủ đề.

## Triển khai
1. Giải nén ZIP.
2. Tải toàn bộ nội dung thư mục `under-one-sky` lên GitHub repository hiện tại, ghi đè các tệp cùng tên nếu được hỏi.
3. Commit vào nhánh `main`; Vercel tự động deploy.
4. Mở Supabase SQL Editor, chạy nội dung `supabase-visual-update.sql` một lần.
5. Kiểm tra Memory Wall, Vision Board, Lucky Wheel và Photo Booth trên website.

Không thay đổi URL Supabase, publishable key, hay cấu trúc các bảng hiện có. Không thêm secret/service_role key vào mã nguồn.
