# Hướng dẫn phát hành bản mới

Tính năng "thông báo và cập nhật app" được bắt đầu từ bản có `electron-updater`. Bản v0.1.0 hiện có **không** có tính năng này → phải cài tay một lần bản có tính năng cập nhật mới.

## Quy trình phát hành

1. Tăng `version` trong `package.json` (ví dụ `0.1.1 → 0.1.2`).
2. Cập nhật `package-lock.json` tương ứng (`npm install`).
3. Commit thay đổi (`chore(release): vX.Y.Z`).
4. Tạo tag `vX.Y.Z` **đúng bằng** số version, đẩy tag lên `origin`.
5. GitHub Actions workflow `Build Windows Exe` sẽ chạy, build NSIS setup + portable, sinh `latest.yml` và `.blockmap`, rồi tạo GitHub Release (không draft, không pre-release).
6. Chỉ phát hành theo thứ tự phiên bản tăng dần.

## Lưu ý

- Bản chưa ký số có thể hiện cảnh báo Windows SmartScreen khi cài lần đầu.
- Bản đã cài trước khi có tính năng này (v0.1.0 và trước) phải **cài tay một lần** bản mới có tính năng cập nhật; từ bản đó trở về sau, app sẽ tự dò và thông báo bản mới sau 10 giây khởi động (chỉ bản đóng gói, không dò ở chế độ dev).
- Bản NSIS (setup) hỗ trợ tải và cài đè tự động; bản portable chỉ hiện thông báo và mở trang Release.
- Luồng cập nhật mới: app tự dò sau 10 giây (chỉ bản đóng gói), hiện nút vàng ở cuối sidebar và hộp thoại "Có phiên bản mới!" tự mở một lần mỗi phiên bản. App chặn khởi động lại để cài khi AI đang chạy hoặc người dùng đang chỉnh sửa dữ liệu và hiện lý do trong hộp thoại.
- Cùng một số phiên bản sẽ không tự cập nhật: máy đang chạy bản lỗi phải cài tay bản mới (hoặc phát hành phiên bản cao hơn, ví dụ 0.1.4).
- Bảo vệ tài khoản GitHub bằng xác thực hai lớp trước khi đẩy tag.
- Trước lần cập nhật đầu tiên trên máy sản xuất, hãy sao lưu thư mục dữ liệu người dùng.

## Ghi chú phát hành

### v0.1.4 — Daily Scan / Full Scan cho Check News

- **Lưu ý cập nhật quan trọng:** v0.1.4 là bản đầu tiên có luồng cập nhật đã sửa. Bản 0.1.2 và 0.1.3 đã phát hành chứa lỗi trắng màn hình khi thấy bản cập nhật, nên người dùng các bản đó **phải tải và cài tay v0.1.4 một lần**; từ v0.1.4 trở đi app mới tự cập nhật đúng.
- Check News có hai chế độ (chỉ ở AI Mode):
  - **Daily Scan**: quét nhanh tin trong 2–3 ngày gần nhất, bỏ qua dự án vừa quét trong 3/12/24 giờ nếu link dự án không đổi.
  - **Full Scan**: quét sâu 7 ngày như các bản trước, kiểm tra lại mọi dự án chưa có trong cache.
- Trang News có hai nút **Daily Scan** và **Full Scan**; nút của chế độ mặc định được tô nổi. Tab News ở sidebar hiện chấm đỏ khi có tin mới, nút Daily hiện `+N` tin vừa thêm.
- Settings → Web Search có khối **Chế độ quét Check News** bên dưới phần chọn Provider (chỉ ở AI Mode): chọn chế độ mặc định, và khi chọn Daily hiện hai ô đặt khoảng nghỉ Daily (3/12/24 giờ) và cửa sổ tin (48/72 giờ).
- Vòng 2 tìm sâu (`snapshot / TGE / claim / "airdrop ends" / "season ends"`, lô 3 dự án) chỉ chạy ở Full Scan, chỉ cho dự án chưa có tin quan trọng ở vòng 1, tiêu tối đa 30% ngân sách tìm kiếm của lần chạy.
- Giới hạn chi phí mỗi lần chạy: ngân sách lượt tìm kiếm (Full `clamp(3×n, 40, 120)`, Daily `clamp(ceil(1.25n), 5, 20)`), trần lượt mở bài (Full 6/dự án, tối đa 30/lô, 150/lần chạy; Daily 3/dự án, 60/lần chạy), `agentMaxSteps` (Full 24, Daily 10).
- Daily chỉ nhận tin `important`; mọi `todo` do AI nộp đều bị lọc và đếm riêng (`todoDropped`), không tính là lỗi.
- Cache Daily dùng khóa riêng `ai_cache:newsd:<projectId>` trong bảng `meta`, không đổi schema SQLite và không đổi `news_items`. `settings.json` cũ tự nhận mặc định Full / 12 giờ / 3 ngày nên hành vi của người dùng cũ không đổi.
- Tin trong bảng News có nhãn nhanh suy ra từ `milestoneKind`/ngày (không lưu thêm): **Sắp đến hạn** (mốc/todo trong 0–3 ngày), **Claim mở** (mốc claim còn mở), **Đã kết thúc** (mốc end đã tới).
- Không thay đổi: schema/migration, `news_items`, danh sách `NEWS_KINDS`/`MILESTONE_KINDS`, nguyên tắc "không bịa tin", PendingAction, Scan Project, Chat và luồng cập nhật của v0.1.3.
- Đã kiểm chứng: `npm run typecheck`, `npm test`, `npm run build`. Kiểm thử tay với provider thật + Web Search thật được ghi trong báo cáo của PR.

### v0.1.5 — Giao diện sáng/tối + tinh chỉnh bố cục

- Thêm chế độ giao diện **Tối / Sáng / Theo hệ thống** ở cuối sidebar và Settings → Appearance; lưu lựa chọn trong `localStorage` khóa `mmo-theme`, mặc định Tối. Đổi theme không reload, không đổi dữ liệu.
- Bảng màu light theme nằm trong `tokens.css` (`:root[data-theme='light']`), giữ primary `#5b8def`; các màu trạng thái đạt tương phản ≥ 4.5:1 trên nền sáng.
- Thay emoji bằng icon `lucide-react` ở Sidebar, News, Scan, Chat; thêm phụ đề thương hiệu “Event · Airdrop · Doanh thu”.
- News: 4 thẻ số liệu đầu trang (Tin quan trọng mới, Deadline sắp hết, Việc cần làm, Đang theo dõi); giữ đúng **một** nút Check News, bỏ chip Daily/Full và Ctrl-K search.
- Bố cục: cột danh sách dự án ổn định, toolbar lọc Doanh thu/Dự án gọn một hàng, Settings card 46rem, Model Configuration đủ A1/A2/A3 với TTL dưới bảng, nút mở rộng log Scan vào header, dropzone thấp hơn.
- Ẩn menu bar mặc định (`autoHideMenuBar`), chỉ hiện khi nhấn Alt.
- Phạm vi: chỉ UI + theme; không đổi schema SQLite, IPC, zod payload, settings schema hay logic nghiệp vụ. Dependency mới duy nhất: `lucide-react`.
- Đã kiểm chứng: `npm run typecheck`, `npm test` (75 file / 798 test), `npm run build`; kiểm tra giao diện 1360×820, 1150×820, 1101×820 và 1024×700 ở cả hai theme. CI `Build Windows Exe` PASS, tag khớp `package.json`.
- Người dùng v0.1.4 trở lên tự cập nhật qua app; bản 0.1.2/0.1.3 vẫn cần cài tay v0.1.4 một lần trước (như ghi chú v0.1.4).

### v0.1.6 — Danh sách dự án phân trang, logo nhẹ hơn, import một transaction

- Danh sách dự án phân trang 20/50/100, hiển thị số dự án của tab và số dự án khớp bộ lọc; tìm kiếm có debounce, lọc/sắp xếp/đếm thực hiện bằng SQL.
- Import JSON chạy trong một transaction: lỗi từng mục vẫn được báo và các mục hợp lệ vẫn được lưu; trần 5.000 dự án mỗi file.
- Logo: thumbnail 96px tạo khi cần, cache theo phiên bản logo (`rowVersion`), tải lười (`loading="lazy"`, `decoding="async"`); bỏ `getProject` cho mỗi request ảnh.
- Thay đổi hiển thị có chủ ý: mô tả trong danh sách cắt ở 300 ký tự; đổi tab thì bộ lọc và trang về mặc định.
- Phạm vi: không đổi schema/migration SQLite, không đổi engine DB, không thêm dependency npm, không đổi màu thương hiệu; giữ API `projects.list()`, `listProjects()`, `applyProjectFilters`.
- Đã kiểm chứng: `npm run typecheck`, `npm test` (79 file / 895 test), `npm run build`; kiểm thử tay trên nhánh với 1.000 dự án TEST và 100 logo (phân trang, tìm kiếm, bộ lọc, đổi tab, import).
- Chưa làm (để sau): P5 nạp trước trang kế, P6 danh sách gọn cho News/Revenue/form, P7 AI cho nhiều dự án.

### v0.1.7 — Cố định sidebar, danh sách dự án cuộn trong khung

- Sửa lỗi cuộn trang danh sách dự án: cuộn hết danh sách không còn kéo sidebar, tiêu đề và bộ lọc trượt lên; thanh phân trang luôn nằm sát đáy cửa sổ.
- Nguyên nhân: `.visually-hidden` trong phân trang không có tổ tiên `position: relative` làm document cao hơn cửa sổ, cộng thêm `scrollIntoView` khi đổi trang. Đã khoá cuộn `html, body`, đặt `position: relative` cho `.app-content` và dùng khung `app-content--fit` cho tab Event MMO/Airdrop.
- Chỉ vùng danh sách cuộn; đổi trang hoặc 20/50/100 tự cuộn danh sách về đầu. Các tab khác và màn chi tiết dự án vẫn cuộn như cũ.
- Phạm vi: chỉ CSS + layout component + test đọc nguồn; không đổi dữ liệu, schema, IPC hay dependency.
- Đã kiểm chứng: `npm run typecheck`, `npm test` (80 file / 899 test), `npm run build`; người dùng kiểm thử tay với 1.000 dự án TEST và xác nhận OK.

### v0.1.8 — Settings cố định, AI Settings hai cột, Test model không cần Lưu

- Settings: thanh tab và card "Chế độ hoạt động" cố định khi cuộn, chỉ nội dung tab cuộn; sửa lỗi danh sách không cuộn được khi AI đang chạy.
- AI Settings: tách Provider và Custom thành hai card trên lưới hai cột (Provider trái, Custom phải), thanh Upload JSON / Export dàn ngang; tiêu đề hai card thẳng hàng, nút "Chỉnh sửa" không xuống dòng ở cửa sổ hẹp; dưới 1100 px hai card xếp dọc.
- Test model: nút Test dùng ngay cấu hình đang nhập (API Key, Base URL, headers, cờ Web search) mà không cần Lưu trước; thêm trường tuỳ chọn `draft` vào IPC `providers:test`, main process không ghi gì xuống đĩa và không ghi log khóa; payload cũ vẫn tương thích.
- Animation nhẹ cho tab, nút và card; tôn trọng `prefers-reduced-motion`.
- Phạm vi: không đổi schema/migration SQLite, không thêm dependency npm, không đổi màu thương hiệu.
- Đã kiểm chứng: `npm run typecheck`, `npm test` (82 file / 924 test), `npm run build`; người dùng kiểm thử tay trong `npm run dev` và xác nhận OK.

### v0.2.0 — Đơn giản hóa

- Tab mới: Dashboard / Sales / MMO / AI Work / Doanh thu / Settings. Sales dùng category cũ `event_mmo`, MMO dùng `airdrop`; thêm loại `ai_work`.
- Hạng mục: lưới card; trang chi tiết Sales/MMO/AI Work đúng 3 card (Thông tin nền tảng, Ghi chú, Các bước theo thứ tự cũ → mới, bước mới nhất ở cuối và được nổi bật).
- Doanh thu theo ngày: nhập từng ngày Thứ Hai–Chủ nhật (GMT+7) ở trang chi tiết doanh thu trong tab Doanh thu; tuần tự chốt hết Chủ nhật, tuần đã chốt bất biến từ ảnh chụp; mục tiêu tuần đặt ở tab Doanh thu và tự kế thừa sang các tuần sau.
- Dashboard mới: 3 card số (hôm nay / tuần này / tiến độ mục tiêu), biểu đồ doanh thu 5 tuần (cột + đường), biểu đồ tỷ trọng 3 mảng và lịch sử hoạt động nhập tay (chỉ ghi nhớ, không cộng doanh thu).
- Chat AI **chỉ đọc** ở mọi tab (thay đổi so với trước v0.2.0: không còn ghi/sửa/xóa dữ liệu qua chat, không thẻ xác nhận OK): đọc dữ liệu app, tìm web, “Check doanh thu hôm nay” do code tính và form “Tra cứu” theo mẫu báo cáo. Đầu ra văn bản thường. Chat chạy không khóa tab nào.
- Settings: Model Configuration đúng 3 dòng tách khung Provider / Model (AI chính/dự phòng 1/dự phòng 2, lưu ngay), Web Search thêm Serper/Exa/Firecrawl.
- Đã gỡ: News/Check News, Scan Project, chế độ No AI, chọn dự án ưu tiên, cache AI. Bảng cũ trong DB giữ nguyên, không còn hiển thị.
- Dữ liệu: nâng cấp tự chạy migration v3 (sao lưu `.bak-v2` khi nâng từ v2) và v4 (sao lưu `.bak-v3` khi nâng từ v3): thêm doanh thu theo ngày, mục tiêu tuần và lịch sử hoạt động; cột doanh thu tổng cũ giữ trong DB nhưng không còn là nguồn sự thật.
- Lưu ý tương thích JSON: alias `mmo` bị bỏ vì mơ hồ; file JSON viết tay dùng `mmo` phải đổi thành event_mmo/sales hoặc airdrop. File export chính thức không ảnh hưởng.

### v0.3.0 — Biểu đồ doanh thu ECharts, chế độ Toàn quyền, xoá dự án xoá doanh thu

- Biểu đồ doanh thu theo tuần dùng ECharts: cột thuần (bỏ đường nối), 8 tuần gần nhất, tuần hiện tại vẫn ghi “(Đang tích lũy)” trên tiêu đề và “(đang diễn ra)” trong tooltip; tự tải lại khi bấm Làm mới, khi cửa sổ được lấy lại focus và mỗi 30 giây.
- Chế độ Toàn quyền sửa dữ liệu (Settings → Data Path): mặc định mọi tuần đã chốt đều bị khoá; chỉ khi bật Toàn quyền mới sửa được doanh thu của tuần cũ và các trường nâng cao (ngày tạo, xác minh, nguồn). App tự sao lưu dữ liệu khi bật, tự tắt khi mở lại app hoặc đổi thư mục dữ liệu, và ghi log mọi chỉnh sửa.
- Một quy tắc doanh thu thống nhất giữa Dashboard và tab Doanh thu: tổng tuần luôn tính từ doanh thu theo ngày của các dự án còn tồn tại cộng phần dữ liệu cũ không gắn hạng mục, nên hai màn hình không còn lệch số.
- Tab Doanh thu: tên hạng mục trong bảng tuần hiển thị bằng icon giống sidebar (Sales/MMO/AI Work); Dashboard đổi tiêu đề thẻ tỉ trọng thành “Tỉ trọng thu nhập theo tuần”.
- **Thay đổi quan trọng:** xoá dự án nay xoá luôn doanh thu của dự án đó ở mọi tuần (đảo ngược hành vi cũ giữ lại lịch sử). Trước khi xoá, app tự sao lưu DB vào `database/backups/` và hộp xác nhận hiện đúng số tiền sẽ mất kèm cảnh báo không hoàn tác được; nếu sao lưu lỗi thì không xoá.
- **Cảnh báo nâng cấp:** migration v5 tự chạy ở lần mở đầu của 0.3.0 và không đảo ngược được. Migration dọn các dòng doanh thu mồ côi thuộc dự án đã xoá trước đây, nên tổng của một số tuần cũ có thể giảm (tuần chỉ gồm dữ liệu mồ côi sẽ về 0). Trước khi nâng cấp, hãy sao lưu thủ công thư mục dữ liệu.
- **Không chạy xen kẽ 0.2.0 và 0.3.0 trên cùng một thư mục dữ liệu:** sau khi 0.3.0 đã mở và nâng DB lên v5, bản 0.2.0 vẫn mở được DB đó nhưng không cảnh báo gì; chỉ dùng tiếp 0.3.0 trở lên trên dữ liệu đã nâng.
- Kích thước: JavaScript tăng khoảng 1,2 MB (gzip khoảng 290 KB) do ECharts, nên bộ cài lớn hơn các bản trước tương ứng.
- Cập nhật qua auto-update hiện có: người dùng các bản đã có tính năng cập nhật sẽ được thông báo và cài đè 0.3.0 qua bản NSIS; migration v5 chạy ở lần mở đầu ngay sau khi cập nhật.

### v0.3.1 — Đổi tên thẻ tiến độ mục tiêu

- Đổi tên thẻ Dashboard “Tiến độ mục tiêu” thành “Tiến độ mục tiêu tuần” cho rõ phạm vi của số liệu.
- Không đổi dữ liệu, không có migration; nâng cấp từ 0.3.0 an toàn.

### v0.3.2 — Thẻ Lịch kiểu tờ lịch

- Mới: thẻ Lịch trên Dashboard đổi sang kiểu tờ lịch — tháng/năm và thứ trong tuần ở dải đầu thẻ, số ngày lớn ở chính giữa, kèm ngày âm lịch (múi giờ GMT+7, có tháng nhuận); màu theme tối dịu hơn.
- Thay đổi: thẻ Lịch chỉ hiện ngày hôm nay, không còn bảng lịch cả tháng.
- Không thay đổi dữ liệu, không có migration; nâng cấp từ 0.3.1 an toàn.

### v0.3.3 — Animation Dashboard

Animation Dashboard: biểu đồ cột hiện mờ từ trái sang phải và mọc từ đáy (nhãn giá trị hiện sau khi xong, cột tuần hiện tại nhấp nhẹ); biểu đồ tròn vẽ từng phần theo thứ tự Sales → MMO → AI Work, số giữa vòng đếm lên; thanh tiến độ mục tiêu tuần chạy từ 0 kèm vệt sáng, số $ và % đếm lên. Chạy mỗi lần vào Dashboard và khi bấm Làm mới, không chạy lại khi dữ liệu cập nhật ngầm. Tự tắt khi hệ điều hành bật giảm hiệu ứng; trạng thái trống không có animation. Không đổi dữ liệu.

### v0.3.4 — Card Lịch sử hoạt động và thêm qua khung chat

Card Lịch sử hoạt động: mặc định ẩn nút Thêm/Sửa/Xoá, chỉ hiện khi bật Toàn quyền sửa dữ liệu (Settings → Data Path). Form Thêm gồm 3 trường: loại hạng mục (Sales / MMO / AI Work), tên dự án, số tiền; thời gian tự lấy theo giờ máy (GMT+7) và sửa được khi bật Toàn quyền. Mỗi dòng có icon theo loại (giỏ hàng / điện thoại / robot) và ngày giờ đầy đủ. AI Chat có thêm gợi ý 'Thêm lịch sử hoạt động': thêm 1 sự kiện hoặc nhiều sự kiện (tối đa 10), dùng được cả khi Toàn quyền tắt; chat không sửa được giờ và vẫn chỉ-đọc với các dữ liệu khác. Bỏ dòng phụ của card; 3 nút gợi ý trong chat nằm cùng một hàng. Lưu ý nâng cấp: bản này nâng cơ sở dữ liệu lên phiên bản 6 (thêm cột loại hạng mục cho lịch sử hoạt động; dữ liệu cũ giữ nguyên, các dòng cũ hiện icon trung tính). App tự sao lưu file dữ liệu thành .bak-v5 trước khi nâng cấp; không nên hạ về bản cũ sau khi đã nâng.

### v0.3.5 — Tách xuất/nhập JSON thành 2 loại riêng ở Settings

Toàn bộ nút Nhập JSON / Xuất… được gỡ khỏi các tab Sales / MMO / AI Work và dồn về Settings → Data Path trong card mới “Nhập / xuất JSON” (kèm dấu ? mở bảng hướng dẫn + JSON mẫu). Bấm Nhập hoặc Xuất → chọn loại JSON: Danh sách dự án (cả 3 tab) hoặc Doanh thu & lịch sử hoạt động (loại mới). File danh sách dự án không còn mang doanh thu (tránh đếm đôi); bước quá 200 và createdAt hỏng được báo/bỏ qua rõ ràng thay vì cắt âm thầm. Chọn sai loại tệp thì báo lỗi rõ và không ghi gì. Nhập doanh thu là gộp chỉ-thêm: xem trước trước khi ghi, không ghi đè mặc định, không nhân đôi khi nhập lại, tuần đã chốt trên máy không bị sửa; app tự sao lưu database trước khi nhập. Không đổi schema cơ sở dữ liệu.

### v0.3.6 — Đồng bộ giao diện Settings

Thanh tab Settings rộng hết hàng, 5 tab bằng nhau; các card đều rộng hết chiều và cao thấp thống nhất (nút 40px, ô chọn 44px). AI Settings: Provider và Custom cao bằng nhau, ghi chú canh phải, nút Chỉnh sửa/Thêm đều nhau. Model Configuration: cột nhãn rộng hơn, ô chọn đều. Web Search: ô chọn cùng hàng với nút Lưu và Thử kết nối. Data Path: card Thư mục dữ liệu rộng hết, đường dẫn cùng hàng với nút Chọn thư mục, hai card Toàn quyền sửa dữ liệu và Nhập/xuất JSON cạnh nhau bằng nhau. Appearance: bố cục 2 cột có Preview bên phải, ô Chủ đề hiện chữ, thanh trượt đồng nhất. Chỉ đổi giao diện; không đổi dữ liệu và không đổi schema cơ sở dữ liệu.
