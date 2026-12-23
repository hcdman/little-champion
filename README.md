# Little Champion

MVP giao diện cho website theo dõi thói quen học tập và hoạt động gia đình của trẻ lớp 9, với phụ huynh duyệt trước khi thưởng.

## Chạy local

```bash
npm install
npm run dev
```

Mở `http://localhost:3000`.

## Nối Supabase

1. Tạo `.env.local` từ `.env.example` và điền Project URL cùng Publishable key.
2. Trong Supabase Dashboard mở **SQL Editor**.
3. Chạy lần lượt các migration trong `supabase/migrations/` một lần, theo thứ tự tên file. Nếu migration đầu đã chạy, chỉ chạy migration mới chưa chạy.
4. Khởi động lại Next.js sau khi cấu hình môi trường.

Migrations bật RLS, giới hạn các bảng theo gia đình và tạo ledger thưởng idempotent cho nhiệm vụ/điểm được duyệt.

## Có trong bản hiện tại

- Dashboard của trẻ với nhiệm vụ, XP, xu và hoạt động gần đây.
- Đăng nhập / tạo tài khoản email-password; trẻ tham gia gia đình bằng mã mời.
- Gửi hoạt động và điểm kiểm tra vào hàng chờ phụ huynh duyệt.
- Anh Hoài tạo nhiệm vụ và thiết lập XP/xu; nhiệm vụ xuất hiện ở chế độ Tùng Dương.
- Tùng Dương gửi hoàn thành; nhiệm vụ chuyển sang trạng thái chờ duyệt.
- Phụ huynh duyệt hoặc yêu cầu bổ sung; ledger ghi thưởng idempotent.
- Nhật ký chờ Anh Hoài xem, có phản hồi và ảnh riêng tư trong Storage.
- Lịch sử hiển thị trạng thái và khoản thưởng sau khi duyệt.
- Tùng Dương đề xuất quà kèm giá xu để Anh Hoài duyệt; cửa hàng và yêu cầu đổi quà dùng Supabase.
- UI preview: thiết lập thưởng điểm và ảnh minh chứng cho bài kiểm tra/nhiệm vụ.

Tài khoản, nhiệm vụ, nhật ký, ảnh minh chứng, điểm kiểm tra, duyệt và quà chạy qua Supabase. Luật xu thưởng điểm 9/10 được lưu theo gia đình; migration `202612230006_score_reward_rules.sql` cần được chạy để bật cấu hình này. Không commit `.env.local`.
