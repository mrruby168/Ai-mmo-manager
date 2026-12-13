# MMO Manager

Ứng dụng desktop Windows giúp quản lý hạng mục Sales, MMO và AI Work: thông tin nền tảng, các bước tiến trình, doanh thu nhập theo ngày và tự chốt theo tuần, mục tiêu tuần và lịch sử hoạt động trên Dashboard. Dữ liệu lưu cục bộ trên máy (SQLite), AI chạy qua API của người dùng tự cấu hình.

> Dự án cá nhân, đang thử nghiệm, chưa có cam kết hỗ trợ.

## Trạng thái

- Bản phát hành gần nhất: **v0.1.8**
- Đang phát triển: **v0.2.0** (chưa phát hành, chưa bump phiên bản)

## Tính năng

| Tab | Mô tả |
|---|---|
| Dashboard | Doanh thu hôm nay/tuần này, tiến độ mục tiêu tuần, biểu đồ 5 tuần, tỷ trọng 3 mảng và lịch sử hoạt động nhập tay |
| Sales | Hạng mục nhóm bán hàng (category cũ `event_mmo`): lưới card; trang chi tiết 3 card Thông tin nền tảng / Ghi chú / Các bước |
| MMO | Hạng mục nhóm MMO (category cũ `airdrop`), giao diện như Sales |
| AI Work | Hạng mục công việc AI (`ai_work`), giao diện như Sales |
| Doanh thu | Bảng doanh thu tuần (Thứ Hai → Chủ nhật, GMT+7) + panel mục tiêu tuần; bấm một hạng mục để nhập doanh thu từng ngày; tự chốt tuần (không reset) |
| Settings | Provider/Model, chuỗi AI chính/dự phòng tách khung Provider/Model, Web Search, thư mục dữ liệu, giao diện |

## Điểm chính

- **Chat AI chỉ đọc ở mọi tab** (kể cả Settings): đọc dữ liệu app, “Check doanh thu hôm nay” do code tính, tìm web và form “Tra cứu” theo mẫu báo cáo. Chat không sửa/xóa dữ liệu — mọi thay đổi làm trực tiếp trên giao diện; chat chạy không khóa tab nào.
- **Khóa theo tab khi sửa tay:** form thêm/sửa/ghi chú đang mở sẽ chặn việc khởi chạy AI; các tab khác dùng bình thường.
- **AI luôn bật** (không còn chế độ No AI).
- **Model Configuration đúng 3 dòng:** AI chính, AI dự phòng 1, AI dự phòng 2. AI chính lỗi thì tự chuyển sang dự phòng theo thứ tự.
- **Web Search của app:** Tavily, Brave, Serper, Exa, Firecrawl hoặc SearXNG tự host — dùng khi model không có tìm kiếm gốc.

## Cấu trúc mã nguồn

```text
src/
├── main/        Tiến trình chính: DB (migration), IPC, AI (provider/tool/chat), services
├── preload/     Cầu nối typed giữa main và renderer (window.api)
├── renderer/    Giao diện React: dashboard, projects, revenue, chat, settings
└── shared/      Kiểu, hằng, schema zod và hàm thuần dùng chung 3 tiến trình
tests/           Vitest (logic thuần, migration trên DB tạm, hợp đồng IPC, bố cục UI)
docs/            design-pack (kiến trúc/UI spec/yêu cầu) và hướng dẫn phát hành
```

## Chạy phát triển

Yêu cầu: Node.js 22+, Windows 10/11 x64.

```powershell
npm install
npm run dev        # mở app ở chế độ phát triển
npm run typecheck  # kiểm tra kiểu node + web
npm test           # chạy Vitest
npm run build      # build electron-vite (main/preload/renderer)
npm run dist       # đóng gói exe portable + setup (electron-builder)
```

## Dữ liệu

- Thư mục dữ liệu mặc định: `Documents\MMO-APP-DATA` (đổi được trong Settings → Data Path), gồm `database/mmo-manager.db` và `logos/`.
- API key nằm trong `secrets.json` ngoài thư mục dữ liệu, không ghi log và không trả về giao diện.
- Nâng cấp từ bản cũ: app tự chạy migration lên schema v4, tạo sao lưu `mmo-manager.db.bak-v2` (khi nâng từ v2) và `mmo-manager.db.bak-v3` (khi nâng từ v3) cạnh DB. Các bảng cũ (`revenue_entries`, `news_items`, `scan_latest`) được giữ nguyên trong DB nhưng không còn hiển thị.

## Giấy phép

Chưa công bố giấy phép.
