# MMO Manager

Ứng dụng desktop Windows giúp quản lý hạng mục Sales, MMO và AI Work: thông tin nền tảng, các bước tiến trình, doanh thu theo tuần tự chốt và mục tiêu Dashboard. Dữ liệu lưu cục bộ trên máy (SQLite), AI chạy qua API của người dùng tự cấu hình.

> Dự án cá nhân, đang thử nghiệm, chưa có cam kết hỗ trợ.

## Trạng thái

- Bản phát hành gần nhất: **v0.1.8**
- Đang phát triển: **v0.2.0** (chưa phát hành, chưa bump phiên bản)

## Tính năng

| Tab | Mô tả |
|---|---|
| Dashboard | Biểu đồ doanh thu 12 tuần đã chốt + tuần hiện tại; danh sách mục tiêu quan trọng do người dùng điền tay |
| Sales | Hạng mục nhóm bán hàng (category cũ `event_mmo`): lưới card, thông tin nền tảng, các bước, doanh thu |
| MMO | Hạng mục nhóm MMO (category cũ `airdrop`), giao diện như Sales |
| AI Work | Hạng mục công việc AI (`ai_work`), giao diện như Sales |
| Doanh thu | Bảng doanh thu theo tuần (Thứ Hai → Chủ nhật, GMT+7); tự chốt tuần và reset doanh thu |
| Settings | Provider/Model, chuỗi AI chính/dự phòng, Web Search, thư mục dữ liệu, giao diện |

## Điểm chính

- **Chat AI quản lý app ở mọi tab** (kể cả Settings): Check deadline, Tra cứu tổng hợp theo tab, tìm web khi đã cấu hình Web Search, thêm/sửa/xóa dự án và bước, đổi doanh thu — mọi thay đổi đều qua thẻ xác nhận OK/Cancel.
- **Khóa theo tab:** khi AI đang xử lý một tab, chỉ tab đó bị làm mờ (vẫn cuộn được); các tab khác và Settings dùng bình thường.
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
- Nâng cấp từ bản cũ: app tự chạy migration lên schema v3 và tạo file sao lưu `mmo-manager.db.bak-v2` cạnh DB trước khi nâng từ v2. Các bảng cũ (`revenue_entries`, `news_items`, `scan_latest`) được giữ nguyên trong DB nhưng không còn hiển thị.

## Giấy phép

Chưa công bố giấy phép.
