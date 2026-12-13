## WI-28 — v0.2.0 đợt D: doanh thu theo ngày, Dashboard mới, Chat chỉ đọc (chờ test tổng thể, chưa phát hành) (2026-12-13)
- Việc 0 (`8f7c203`): thêm test chuỗi Chat rỗng và xoá dự án giữ dòng tuần đã chốt. D1: migration v4 (`51b4722`, backup `.bak-v3`, bảng `revenue_days`/`revenue_week_targets`/`activity_logs`), chốt tuần từ tổng ngày không reset (`5516c6b`), trang chi tiết doanh thu ngày (`79df382`), tab Doanh thu 2 cột + panel mục tiêu + màu tiền dương (`f4a5f44`). Legacy `revenueUsd` ghi an toàn (`b4ebc84`); header doanh thu ẩn nút logo (`9ddfdd5`).
- D2: lịch sử hoạt động CRUD (`bc61fec`), Dashboard dựng lại gồm 3 card số, biểu đồ 5 tuần cột+đường, donut tỷ trọng 3 mảng, tự cập nhật (`8af296a`), chi tiết hạng mục đúng 3 card bỏ Doanh thu/Thông tin khác (`d7060b3`), Model Configuration tách Provider/Model (`82b0f72`).
- D3 chỉ đọc: đầu ra văn bản thường (`3f9aa26`), Check doanh thu hôm nay do code tính + form Tra cứu (`7152aa8`), gỡ toàn bộ tool ghi/PendingAction/OK-Cancel và lock của Chat (`3e957b5`). Chat không còn sửa được dữ liệu; mọi thay đổi làm trực tiếp trên giao diện.
- Dữ liệu: migration v4 chuyển tổng tuần cũ thành dòng Thứ Hai của tuần hiện tại, chép mục tiêu Dashboard cũ đang hiệu lực một lần vào mục tiêu tuần; cột `projects.revenue_usd` giữ trong DB nhưng không còn là nguồn sự thật (đọc qua overlay tổng ngày tuần hiện tại).
- Verify cuối đợt D: `npm run typecheck` PASS; `npm test` 66 file / 645 test PASS; `npm run build` PASS. GUI kiểm trên bản sao DB bằng profile tạm riêng. AI/Web Search thật, chốt tuần bằng đổi giờ máy thật vẫn cần người dùng xem.
- Trạng thái: người dùng đã test tổng thể và xác nhận "test ok"; bump `0.2.0` ở commit `chore(release): v0.2.0`, phát hành theo quy trình v0.1.8 (PR, merge --no-ff, tag `v0.2.0`, CI Build Windows Exe).

## WI-27 — v0.2.0: đơn giản hóa toàn diện (chờ kiểm tay Gói C, chưa phát hành) (2026-12-12)
- Nhánh `feat/v0.2.0-simplify` tách từ `main` `b77c5b7` (v0.1.8). Gói A: P1 migration v3 (`48aa63f`), P2 đổi tên tab/card/bước (`5a3bcc6`), fix thứ tự bước cũ → mới (`4864c5c`), bỏ alias `mmo` (`b2c643e`). Gói B: P3 doanh thu tuần + Dashboard + bộ chốt tuần (`52047c2`), bỏ cột Tổng ở trang Doanh thu (`0a1decb`), P4 gỡ News/Scan/No-AI/priority/cache và tách `deadlineText` (`78b2065`), P5 Settings 3 dòng + Web Search Serper/Exa/Firecrawl (`25a9240`). Gói C: P6 khóa/làm mờ theo tab (`fbfb028`), P7 Chat quản lý app (`ae6735f`), P8 tài liệu (commit này).
- Quyết định alias (chủ repo duyệt 12/12/2026): alias `mmo` bị bỏ vì mơ hồ; file JSON viết tay dùng `mmo` phải đổi thành event_mmo/sales hoặc airdrop. File export chính thức không ảnh hưởng. Lỗi nhập liệu hiển thị gợi ý "category phải là event_mmo (Sales), airdrop (MMO) hoặc ai_work (AI Work)" ở Nhập JSON và dán JSON trong Chat.
- Dữ liệu: migration v3 dựng lại bảng `projects` (category `ai_work`, `platform_info`, `revenue_usd`) với `foreign_keys=OFF` ngoài transaction + `foreign_key_check` + backup `.bak-v2`, thêm `project_steps`, `revenue_weeks`/`revenue_week_rows`, `dashboard_targets`. Bảng cũ `revenue_entries`/`news_items`/`scan_latest` giữ nguyên trong DB, không còn hiển thị. Trường `cumulativeUsd` ở backend view giữ nguyên nhưng không còn hiển thị ở trang Doanh thu (để quyết định dọn sau).
- Verify tại thời điểm P7: `npm run typecheck` PASS; `npm test` 63 file / 650 test PASS (baseline 82/924); `npm run build` PASS. Migration đã kiểm trên bản sao DB thật. Phần GUI/AI thật/Web Search thật vẫn cần người dùng xem ở điểm kiểm tay Gói C.
- Trạng thái: chờ người dùng nhắn "test ok Gói C"; chưa bump version, chưa push/tag/release. Khi phát hành: bump 0.2.0 + package-lock, PR, merge --no-ff, tag annotated `v0.2.0`, CI Build Windows Exe (setup + portable + latest.yml + blockmap) theo quy trình v0.1.8.
## WI-26 — RELEASE v0.1.8 (2026-11-22)
- Branch `feat/ui-polish-v0.1.8` (2 commit `280fbd3`, `5cccc05`): Settings cố định thanh tab và card "Chế độ hoạt động", chỉ nội dung tab cuộn; sửa lỗi danh sách không cuộn được khi AI đang chạy; AI Settings tách hai card Provider | Custom trên lưới 2 cột, căn hàng thẳng; animation nhẹ; Test model dùng cấu hình đang nhập, không cần Lưu.
- Test model: thêm trường tuỳ chọn `draft` vào IPC `providers:test`; main process dựng kết nối từ API Key / Base URL / headers / cờ Web search đang nhập, không ghi gì xuống đĩa, không ghi log khóa; payload cũ `{ providerId, modelId }` vẫn hợp lệ.
- Merge `--no-ff` vào `main`; tag annotated `v0.1.8`; push `main` + tag; CI `Build Windows Exe` chạy cho tag `v0.1.8`.
- Verify: `npm run typecheck` PASS; `npm test` 82 file / 924 test PASS (baseline 81/918; gỡ 6 test của phần đã bỏ, thêm 2 test AI Settings 2 cột và 10 test Test model draft); `npm run build` PASS; người dùng kiểm thử tay trong `npm run dev` và xác nhận OK.
- Phạm vi: renderer UI + IPC Test provider; không đổi schema/migration SQLite, không thêm dependency npm, không đổi màu thương hiệu.
- Open: none.

## WI-25 — RELEASE v0.1.7 (2026-11-21)
- Branch `feat/scale-1k-projects` (commit `80c9799`): sửa layout cuộn trang danh sách dự án — sidebar, tiêu đề và bộ lọc đứng yên; chỉ khung danh sách cuộn; thanh phân trang ghim sát đáy; bỏ `topRef`/`scrollIntoView`.
- Nguyên nhân: `.visually-hidden` trong phân trang không có tổ tiên `position: relative` làm document cao hơn cửa sổ, cuộn chuỗi từ `.app-content` sang document. Sửa: `html, body { overflow: hidden }`, `position: relative` cho `.app-content`, khung `app-content--fit` cho tab Event MMO/Airdrop.
- Merge `--no-ff` vào `main`; tag annotated `v0.1.7`; push `main` + tag; CI `Build Windows Exe` chạy cho tag `v0.1.7`.
- Verify: `npm run typecheck` PASS; `npm test` 80 file / 899 test PASS (baseline 895); `npm run build` PASS; người dùng kiểm thử tay với 1.000 dự án TEST (cuộn danh sách, phân trang, đổi 20/50/100, thu nhỏ cửa sổ, các tab khác) và xác nhận OK.
- Không đổi schema/migration SQLite, IPC, dependency hay màu thương hiệu; chỉ CSS + layout component + test đọc nguồn.
- Open: none.

## WI-24 — RELEASE v0.1.6 (2026-11-21)
- Branch `feat/scale-1k-projects` (5 commit P0–P4 + bump 0.1.6, tách từ `main` `1ee1258`): import JSON một transaction + trần 5.000 dự án, cache/thumbnail logo, API phân trang bằng SQL, UI phân trang 20/50/100.
- Merge `--no-ff` vào `main`; tag annotated `v0.1.6`; push `main` + tag; CI `Build Windows Exe` chạy cho tag `v0.1.6`.
- Verify: `npm run typecheck` PASS; `npm test` 79 file / 895 test PASS (baseline 798); `npm run build` PASS; kiểm thử tay trên nhánh với 1.000 dự án TEST + 100 logo: phân trang, tìm kiếm, bộ lọc, đổi tab, import và khôi phục dữ liệu.
- Phạm vi: không đổi schema/migration SQLite, không đổi engine DB, không thêm dependency npm, không đổi màu thương hiệu; giữ API `projects.list()`, `listProjects()`, `applyProjectFilters`; `tests/newsBoardLayout.test.ts` không sửa.
- Thay đổi hiển thị có chủ ý: mô tả trong danh sách cắt ở 300 ký tự; đổi tab thì bộ lọc và trang về mặc định.
- Next: P5 nạp trước trang kế, P6 danh sách gọn cho News/Revenue/form, P7 AI cho nhiều dự án.
- Open: xác nhận cache logo bằng DevTools trên máy thật; đo lại thời gian import và thao tác GUI với dữ liệu lớn hơn.

## WI-23 — RELEASE v0.1.5 (2026-11-18)
- Branch `feat/ui-v0.1.5` (10 commit từ `v0.1.4` / `ee64b95`): theme Tối/Sáng/Hệ thống + token light, icon lucide thay emoji, tinh chỉnh bố cục Project/Revenue/Settings/Model Config/News/Scan, 4 thẻ số liệu News, `autoHideMenuBar`, bump 0.1.5.
- Merge fast-forward vào `main` `ee64b95 → 6056ede`; tag annotated `v0.1.5`; push `main` + tag. CI run #11 (`44228532118`) PASS sau 4m35s; GitHub Release không draft/pre-release với `mmo-manager-setup-0.1.5.exe`, `mmo-manager-portable-0.1.5.exe`, `latest.yml`, `.blockmap`.
- Verify: `npm run typecheck` PASS; `npm test` 75 file / 798 test PASS (baseline 793); `npm run build` PASS; GUI audit 1360×820, 1150×820, 1101×820, 1024×700 cả 2 theme; theme lưu qua reload.
- Không đổi schema DB/IPC/zod/settings schema/logic; dependency mới duy nhất `lucide-react`; `tests/newsBoardLayout.test.ts` không sửa.
- Next: theo dõi phản hồi người dùng bản 0.1.5; chưa kiểm chứng Windows scaling 125%/150% và cài installer 0.1.5 trên máy sạch.
- Open: none.

## WI-22 — FIX UPDATE v0.1.3 (2026-11-16)
- Branch `fix/updater-v0.1.3`. Nguyên nhân màn hình trắng đã xác minh: `UpdateBanner.tsx` đặt `useCallback` sau các `return` sớm, nên khi phase chuyển sang `available` số hook thay đổi → React gỡ cả cây, cửa sổ tối trống.
- Gỡ `UpdateBanner.tsx`, `UpdatePanel.tsx`, tab Settings "Cập nhật ứng dụng" và IPC `update:check` (shared type/preload/main); thêm `UpdateContext` (một listener duy nhất), `UpdateDialog` và `ErrorBoundary` bọc `<App/>` trong `main.tsx`.
- Sidebar luôn hiện `v{currentVersion}`, thêm nút vàng `Update v{latestVersion}` + nhãn `New`/`Đang tải… x%`; hộp thoại tự mở một lần mỗi phiên bản, tự cài sau khi tải, portable mở trang Release, chặn cài khi AI đang chạy hoặc người dùng đang sửa dữ liệu kèm lý do.
- Dò tự động 10 giây sau khi cửa sổ chính sẵn sàng, chỉ bản đóng gói; lỗi mạng/hết giờ chỉ ghi log và về `idle`; thêm `updater.on('error')`; `quitAndInstall(true, true)`; bỏ `closeDatabase()` thủ công (đóng ở `will-quit`).
- Thêm log main process `render-process-gone`, `console-message` (chỉ mức error), `did-fail-load`; thêm `tests/updateFlow.test.ts`, cập nhật `tests/updateService.test.ts` (10 giây, chặn cài, error listener) và `tests/uiLayoutV4.test.ts` (Settings còn 5 tab).
- Kiểm chứng: `npm run typecheck` 0; `npm test` 67 file / 724 test PASS; `npm run build` 0. GUI trên bản đóng gói thật CHƯA kiểm chứng (xem checklist T2 trong báo cáo).

## WI-21 — RELEASE v0.1.2 (2026-11-13)
- Merge vào main: PR #8 `0be87e6` (News UI lưới 2×2 cố định, badge deadline tiếng Việt, Activity Log vào lưới) và PR #9 `686222f` (Scan dùng Web Search của app khi model thiếu Native Search; thêm dự án chưa xác minh). PRs UI V4 (#7) và scan-extract (#6) đã nằm trong main trước đó.
- Main sau merge: typecheck 0; 65 file / 689 test PASS; build 0. Bump `package.json` 0.1.1 → 0.1.2; tag annotated `v0.1.2`; không kèm binary/installer; release notes Vietnamese.
- GUI chưa kiểm chứng đầy đủ (xem `report-news-ui.md` mục 5 và `pr-scan-body.md` mục "Chưa kiểm chứng").
- Scan commit checkpoint `04bc264` đã nằm trong main qua PR #9 (không còn "unverified" ở trạng thái local).

## WI-20 — SCAN CHO PHÉP THÊM DỰ ÁN CHƯA XÁC MINH (INSUFFICIENT) — CODE XONG, CHƯA COMMIT (2026-11-13)
- Branch `fix/scan-app-websearch` (tiếp WI-19). Chưa commit / push / PR theo yêu cầu. Task: bỏ khóa checkbox với dự án `insufficient`; vẫn khóa khi dự án trùng; người dùng chủ động tick + xác nhận mới được thêm; Verification giữ `unverified`, không đổi Project JSON 12 trường, không đổi luồng phê duyệt/SQLite.
- Quyết định nghiệp vụ (user duyệt): dự án `insufficient` khi thêm **hỏi người dùng chọn Event MMO / Airdrop cho từng dự án** — KHÔNG tự đoán (ScanItem không lưu loại; `projectImportItemSchema` bắt buộc `category ∈ {event_mmo, airdrop}`). Thiếu lựa chọn → main trả lỗi "Chưa chọn loại (Event MMO / Airdrop)…", không thêm.
- Renderer: dialog mới `ScanAssignCategoryDialog` (danh sách dự án chưa xác minh, segmented Event MMO | Airdrop, chỉ bật nút Xác nhận khi đủ lựa chọn); `ScanPage` mở dialog khi bấm OK nếu có dòng insufficient được tick; gửi `categories` (khoá name key) qua `window.api.scan.submit`. Chip "Không đủ bằng chứng" giữ nguyên; `isScanRowSelectable` giờ chỉ khóa khi `duplicateOf !== null`.
- IPC (mở rộng, lùi tương thích): `scanSubmitPayload` thêm `categories?: Record<nameKey, 'event_mmo'|'airdrop'>` tùy chọn (zod `record`); `RendererApi.scan.submit(names, categories?)`; preload pass-through; `scanIpc` truyền xuống `submitScanSelection`.
- Main (`submitScanSelection(names, categories?)`): bỏ chặn `insufficient`; khóa theo `duplicateOf` TRƯỜC khi xét loại (locked dù cố tick); dự án insufficient cần `categories[nameKey]`, thiếu → error rõ, không thêm; loại mới dùng để lưu Project; `verification` (`unverified`), `sources`, `summary`, `costType`, `riskLevel` giữ nguyên; không thay đổi `addProjects`/schema/DB.
- Changed: `scanSelection.ts`, `ScanAssignCategoryDialog.tsx` (mới), `ScanPage.tsx`, `payloadSchemas.ts`, `types.ts`, `preload/index.ts`, `scanIpc.ts`, `scanService.ts` (hàm `submitScanSelection`).
- Tests: typecheck PASS; 63 file / 673 test PASS (mới `scanSubmit.test.ts` 6 case; cập nhật `scanSelection`, `ipcPayloads`); build PASS. Runtime GUI (dialog mới) NOT VERIFIED — app đang chạy ở chế độ dev; cần đóng/mở lại để nạp main mới.
- NOT verified: luồng bấm OK → dialog → thư mục dự án thật (cần user chạy app và thêm 1 dự án insufficient); commit/push/PR chưa làm theo yêu cầu.

## WI-19 — SCAN DÙNG APP WEB SEARCH (TAVILY / BRAVE / SEARXNG) — CODE XONG, CHƯA COMMIT (2026-11-13)
- Branch `fix/scan-app-websearch` (từ `fix/ui-layout-v4` @ `78ec354`). Chưa commit / push / PR theo yêu cầu. Task: cho Scan chạy với model có Tool Calling nhưng không có Native Web Search (vd Claude Haiku qua Coarena, Qwen) khi app đã cấu hình Web Search.
- Nguyên nhân gốc: Scan yêu cầu `webSearch: 'native'` ở `buildTaskChain` (`scanService.ts`), UI Scan cũng hard-require Native (`ScanPage.tsx` + `modelConfig.ts` nhánh `scan`) và `getScanTools()` không đăng ký `web_search` (chỉ `web_fetch`, `list_existing_projects`, `submit_scan_result`) — model non-native bị loại khỏi Scan dù app có provider search. News đã có sẵn cơ chế `native-or-app` + `createWebSearchTool` → Scan kế thừa, không viết lại provider.
- Native vs App Search trong Scan: model có Native Web Search (hoặc bất kỳ model nào trong chuỗi A1–A3 có) thì `enableWebSearch` bật cho model đang online, `web_search` của app chỉ đăng ký DỰ PHÒNG (không prefetch, không ép song song). Không model nào native + app đã cấu hình: `enableWebSearch=false`, Scan dùng `web_search` của app. App search KHÔNG thay thế Native, chỉ là fallback; failover A1→A3 vẫn cập nhật cờ theo model đang online; lượt tìm kiếm gốc chỉ đếm khi model đang online có native (không double-count với `tryConsume` của app).
- Bắt buộc Tool Calling: `requireTools: true` giữ nguyên; model thiếu Tool Calling bị loại dù app đã cấu hình Search (test riêng). Điều kiện 4 trường hợp: (1) Native + App → chạy, native ưu tiên; (2) chỉ Native → chạy như trước; (3) chỉ App → chạy (mới); (4) không có gì → khoá nút Scan + banner + `AiError` đúng thông điệp "Scan yêu cầu model hỗ trợ Tool Calling và cần có ít nhất một nguồn Web Search khả dụng: Native Web Search của model hoặc Web Search của ứng dụng (Tavily / Brave / SearXNG)."
- Case 3 (App Search cấu hình nhưng KẾT NỐI THẤT BẠI): pre-flight 1 truy vấn nhỏ trước lô đầu (`probeSearchProvider` trong `searchProviders.ts`, không trừ `scanMaxSearchesPerRun`), chỉ chạy khi chuỗi model KHÔNG có model native nào; thất bại → `AiError` "Web Search của app đã cấu hình nhưng không kết nối được (…). Vào Settings → Web Search để kiểm tra lại, hoặc chọn model có Native Web Search cho Scan." (hiện ở ErrorBlock, nút "Thử lại"). Nếu lỗi giữa chừng khi A1 native đã failover sang A2 non-native: tool trả lỗi từng lượt, lô bị đánh dấu thiếu bằng chứng, Scan không văng cả phiên.
- Giới hạn tìm kiếm: `scanMaxSearchesPerRun = 20` (không đổi giá trị Settings) áp dụng qua `createSearchBudget` + `tryConsume` trong `web_search` (chặn call khi hết, không gọi provider thêm) và `record` cho lượt native (chỉ khi `activeNativeSearch`); vượt giới hạn → tool trả "Đã hết hạn mức tìm kiếm" + Scan bỏ lô còn lại với kết quả "insufficient … Scan lại phần này". Tool-calling lặp vô hạn: `maxSteps = COST_LIMITS.agentMaxSteps` trong `runAgent` → `AgentStepLimitError` → Scan trả kết quả insufficient, không treo. `submit_scan_result` giữ nguyên hành vi; `web_fetch`/`list_existing_projects`/quy trình phê duyệt/Project JSON 12 trường/SQLite không đổi; `web_search` dùng chung ngân sách toàn phiên (không reset khi đổi provider/failover).
- Cấu hình Web Search (như trước, thêm đường Scan): Settings → Web Search, provider `none` / Tavily (API key), Brave (API key), SearXNG (URL instance, format JSON bật). Key lưu secretStore `websearch:<provider>`, không log, không trả về renderer. Scan dùng cấu hình hiện có, không hardcode provider. ScanPage dùng `WebSearchView` (`hasApiKey`) giống ModelConfigPanel để quyết định "App Search đã cấu hình".
- Lỗi kết nối thường gặp: AUTH (key sai/HTTP 401/403), HTTP (4xx/5xx khác), NETWORK (không kết nối được/SSL), TIMEOUT (>15s), PARSE (phản hồi không phải JSON — SearXNG thiếu `format=json`), TOO_LARGE (>1MB). Tất cả hiện trong Scan qua: pre-flight ErrorBlock (fail-fast) hoặc dòng `Tìm kiếm lỗi: …` trong Activity Log (giữa phiên).
- Changed: `src/shared/modelConfig.ts` (scan dùng native-or-app; cảnh báo/firstRunnable gộp nhánh scan+news), `src/main/services/searchProviders.ts` (NEW export `probeSearchProvider`), `src/main/ai/tools.ts` (`ScanToolOptions` + `SCAN_WEB_SEARCH_DESCRIPTION`, `createWebSearchTool` nhận `description` tuỳ chọn, News giữ nguyên), `src/main/ai/scanService.ts` (`ScanSelection`, `requireSelection` native-or-app + throw message chuẩn, failover cập nhật `activeNativeSearch`, pre-flight, `getScanTools` truyền search+budget, `enableWebSearch=activeNativeSearch`), `ScanPage.tsx` (WebSearchView, `selectionKey`, disabled reason phân biệt 1/2, banner giữ nguyên token test), `ModelConfigPanel.tsx` (note cho Scan), `WebSearchPanel.tsx` (chữ panel nhắc Scan).
- Tests: typecheck PASS; 62 file / 665 test PASS (thêm `scanSearch.test.ts` 12 case; cập nhật `modelChain`, `modelConfig`, `toolSchemas`, `taskModelRouting`, `agentRunner`). Build production PASS. NOT verified: runtime thật với Tavily/Brave/SearXNG/model thật (cần API key thật + app thật); GUI ScanPage sau sửa. Commit/push/PR: CHƯA (chờ yêu cầu).


## WI-18 — PROMPT FIX V3 (5 FIX) — CODE XONG, GUI CHƯA KIỂM CHỨNG (2026-11-13)
- Branch `fix/v3-fixes`, 13 commit trên nền `a1130de`: `6809e87` FIX 1 logo, `770d8b3`/`26f4c55`/`a940d66` FIX 2 dữ liệu/nối/GUI, `faf9c48`/`0041f2a`/`5e08e6a` FIX 3 backend/News/Scan, `09965c7` FIX 4 đính kèm Chat, `fe86980` 9a cache theo kết quả, `805a033` 9b query theo dự án, `d1d5b7a` 9c bài X, `3d555ba` 9d lý do loại/thử lại. Chưa merge, chưa tag.
- Changed:
  - FIX 1: logo chỉ nhận ảnh đại diện X thật, thứ tự website → Discord → Telegram → X → chữ cái đầu; bỏ favicon nhỏ.
  - FIX 2: chuỗi model A1–A3 theo tác vụ (`taskModels`), TTL cache News (`newsCacheTtlMs`, 1 phút/3 giờ/8 giờ), failover client; tab Settings → Model Configuration ngay sau AI Settings; News/Scan/Chat dùng chuỗi.
  - FIX 3: Activity Log realtime theo kênh + IPC `ai:log`, bỏ card chọn model ở News/Scan, tiến trình n/N, pill Live; News 3 thẻ nội dung v1; Scan vùng dán/kéo thả.
  - FIX 4: Chat đính kèm `.json/.txt/.md` ≤1 MB, chặn nhị phân, bọc `<untrusted_attachment>`, cắt 40.000 ký tự; JSON hợp lệ vẫn qua PendingAction, không tự thêm dự án.
  - 9a: cache News theo kết quả (lô rỗng chỉ khóa 2 giờ), ngân sách động 2 lượt/dự án kẹp 30..80, prefetch khi app có Web Search (D25).
  - 9b: query từng dự án ưu tiên handle X, gộp 3 tên cho dự án không handle, tìm riêng khi prefetch yếu.
  - 9c: bài X luôn `unverified`, ngày suy từ status ID (cổng D23 đã PASS), loại handle lạ.
  - 9d: đếm lý do loại (schema/cửa sổ/dự án/URL/404/handle/ngày/trùng/bằng chứng), dòng Activity Log ≤200 ký tự, `submit_news` có `notes` ≤200, prompt không khuyến khích nộp rỗng, thử lại một lần khi rỗng dù có bằng chứng.
- Tests: 57 file / 587 test (baseline 45/452). Mới: `chatAttachment`, `chatAttachmentFlow`, `projectQueries`, `xLinks`, `newsDates`; cập nhật `chatView`, `ipcPayloads`, `costControl`, `taskModelRouting`, `newsCheck`, `newsBatch`.
- Verify: `npm run typecheck` PASS; `npm test` PASS 57/587; `npm run build` PASS.
- NOT verified: toàn bộ checklist GUI `readtofix/plan-v2.md` §11 và Check News với khóa tìm kiếm/model thật (`chưa kiểm chứng với API thật`). Không chạy Electron, không gọi API thật trong phiên này. Chưa chứng minh được "nộp rỗng" đã hết khi dùng model thật; mới có test lô rỗng có bằng chứng được thử lại một lần.
- Gate D23: `node -e "console.log(new Date(Number((BigInt('266031293945503744')>>22n)+1288834974657n)).toISOString())"` in `2012-11-07T04:16:17.756Z` → bật `X_DATE_FROM_ID_ENABLED`.
- Open: user chạy app kiểm GUI; xoay vòng khóa Google/Tavily/Brave nếu từng lộ; không đụng `APP-LOCAL`.

## WI-17 — PROMPT FIX V2 (7 FIX) — DONE (2026-11-07)
- Commits trong repo riêng `Ai-mmo-manager/.git` (không đụng repo cha): `2f1b150` baseline, `05941fb` FIX 7, FIX 6, FIX 2, `10e7431` FIX 5a, FIX 5b, `ab8ee1d` FIX 5c, `58a765e` FIX 1 data, `0e218ac` FIX 1 display, `de31e24` FIX 3, `8228a6d` FIX 4.
- Changed:
  - FIX 7: `styles/tokens.css` Soft Royal Blue (`#5B8DEF`, hover `#709BF2`, active `#4779D0`, on-primary `#FFFFFF`, focus `#8CB0FF`, soft/ring); `.btn--primary`; xoá toàn bộ teal cũ; `docs/design-pack` cập nhật.
  - FIX 6: NEW `src/renderer/src/assets/new-icon.svg` (byte-identical, SHA256 `9CA38F02…`); NEW `vite-env.d.ts`; `Sidebar.tsx` dùng `<img width={28} height={28} alt="">`; bỏ style `.sidebar__brand-mark`.
  - FIX 2: NEW `src/shared/newsAccess.ts` (`canImportNews`); NewsPage ẩn Import News trong AI Mode, tự đóng preview, `handleImportPreview` trả sớm.
  - FIX 5a: `:root { color-scheme: dark }` + `select option` nền/chữ đúng theme.
  - FIX 5b: NEW `src/shared/listbox.ts`, `providerLogo.ts`, `letterColor.ts`; NEW `common/Listbox.tsx`, `common/ProviderLogo.tsx`.
  - FIX 5c: ChatPanel dựng lại theo design: khung giữa `min(70vw,960px)`/`84vh` (full-screen <640px), 2 Listbox Provider/Model có logo + nhãn Free/Paid, 3 nút nhanh, bong bóng User/AI có avatar + `HH:mm`, thẻ PendingAction, composer `#0F1827`, bỏ paperclip; `--chat-*` tokens; NEW `src/shared/chatView.ts`; `ChatMessage.at`.
  - FIX 1 data: `MILESTONE_KINDS`/`MilestoneKind`; migration schema v2 chỉ `ADD COLUMN milestone_kind/milestone_date` (nullable) + `PRAGMA user_version`; backup một lần `*.bak-v1`; `newsRepo`/`NewsItem`/`NewsBatchInput`/`DeadlineItem` (`date`/`kind`/`verification`); `computeDeadlines` chuyển sang `newsService`.
  - FIX 1 display: NEW `src/shared/newsView.ts` (`formatDmy`, `MILESTONE_LABEL`, `extractMilestoneFromText`, `resolveMilestone`, `buildHeadline`, `oneLine`, `selectTopImportantPerProject`, `buildDeadlineRows`, `textContainsDate`, `mentionsMilestone`); NewsPage mỗi dự án một dòng, một danh sách, gộp deadline từ dự án + tin, todo một dòng, phụ đề "7 ngày gần nhất".
  - FIX 3: NEW `src/main/services/searchProviders.ts` (Tavily/Brave/SearXNG, timeout 15s, cap 1MB, lỗi AUTH/HTTP/PARSE/NETWORK/TIMEOUT không lộ key); NEW `webSearchService.ts` (config + secret `websearch:<provider>` + test); NEW `newsEvidence.ts`; IPC `settings:getWebSearch|saveWebSearch|testWebSearch` + payload + preload; Settings → Web Search (`WebSearchPanel.tsx`); `createWebSearchTool` (8 lần/lô, bọc `<untrusted_web_content>`); `getNewsTools({ search, evidence })`; Check News quét mọi dự án (completed cuối), cửa sổ 7 ngày UTC+7, bắt buộc bằng chứng, lọc URL tự nghĩ, verify thêm mốc/ngày, ghi `meta.news_last_checked_at`.
  - FIX 4: `CHAT_SYSTEM_PROMPT` trả lời tự nhiên + bắt buộc tool cho CRUD + không nói "đã thêm/xoá" khi chưa OK; `buildAddPendingAction` dùng chung cho `propose_add_projects` và `tryDeterministicAdd`; `chatService.ts` không còn gọi `createPendingAction`.
  - Docs: `Plan-fix-app.md` §7 ghi rõ CHƯA KIỂM CHỨNG GUI; `docs/design-pack/PROJECT_MAP.json` thêm module mới và cập nhật phụ thuộc.
- Tests: 36 file / 337 test. Mới: `themeTokens`, `titleIcon`, `newsAccess`, `selectTheme`, `listbox`, `providerLogo`, `chatView`, `migrations`, `newsView`, `newsUi`, `searchProviders`, `newsEvidence`, `chatFlow`; cập nhật `schemas`, `dbRepo`, `newsBatch`, `newsCheck`, `newsImport`, `newsPrompt`, `toolSchemas`, `ipcPayloads`, `newsView`.
- Verify: `npm run typecheck` PASS; `npm test` PASS (36 file / 337 test); `npm run build` PASS.
- NOT verified: toàn bộ checklist GUI `Plan-fix-app.md` §7 (màu/focus, icon sidebar, layout News, ẩn/hiện Import News, Listbox, Chat Box, Check News thật với search gốc và search của app, Chat kiến thức + CRUD, gọi thật Tavily/Brave/SearXNG, backup DB v1→v2 khi mở app lần đầu). Không chạy Electron trong môi trường này.
- Open: user chạy app kiểm tra GUI; đổi/rotate Google API key trong `gg.json` vì key đang nằm dạng plaintext trên máy (file đã gitignore).

## WI-16 — AI Mode / No AI Mode + Import News — DONE (2026-11-06)
- Changed:
  - Shared: `src/shared/constants.ts` (AI_MODES/AiMode); `src/shared/types.ts` (AppSettings.aiMode, NewsPromptResult, NewsImportPreview/Result/Rejection types, RendererApi); `src/shared/schemas.ts` (aiModeSchema); `src/shared/ipc-channels.ts` (settings:setAiMode, news:buildPrompt, news:importPreview, news:importConfirm); NEW `src/shared/newsPrompt.ts` (buildNewsPrompt, promptDateOnly, startOfTodayUtc7, isWithinNewsWindow, newsResultJsonSchema)
  - Main: NEW `src/main/ai/aiMode.ts` (AiDisabledError, assertAiEnabled, isAiEnabled); gates in `checkNewsService.ts`, `scanService.ts`, `chatService.ts` (send + choose), `providerService.ts` (testProvider); `guard.ts` maps AI_DISABLED; `settingsStore.ts` normalizes/saves aiMode; NEW `src/main/services/newsPromptService.ts`, NEW `src/main/services/newsImportService.ts`; `newsService.ts` exports newsDedupeHash; `newsIpc.ts` prompt + import preview/confirm (token cache)
  - IPC/preload: `settingsIpc.ts`, `payloadSchemas.ts` (aiModePayload, newsImportConfirmPayload), `src/preload/index.ts`
  - Renderer: `AppContext.tsx` (aiMode/isAiEnabled), NEW `AiModePanel.tsx`, `SettingsPage.tsx`, `ChatPanel.tsx`, `ScanPage.tsx`, `NewsPage.tsx` (prompt modal + Import News), `styles/components.css`
  - Tests: NEW `tests/aiMode.test.ts`, `tests/newsPrompt.test.ts`, `tests/newsImport.test.ts`; `tests/ipcPayloads.test.ts` extended
- Decisions/assumed:
  - Legacy settings.json without `aiMode` → `'ai'`; `schemaVersion` stays 1 (no migration). Switching modes never deletes keys/providers/chat/data.
  - Gating is in the main process at the service entry points, UI state is not a security boundary; error code `AI_DISABLED`.
  - Prompt is built from the real `newsResultSchema` via `z.toJSONSchema` (drops `$schema`) so it cannot drift; only incomplete projects + current date (UTC+7), missing socials become "không có".
  - Import runs in both modes; OS file dialog stays in main; renderer only gets a token, never a path. Size limit `LIMITS.importMaxBytes` (10 MB), BOM stripped.
  - Per-item validation: a bad item (schema/URL) is rejected alone, keeping valid rows; only invalid JSON or a wrong `{items:[...]}` shape rejects the whole file and disables Confirm.
  - 7-day window = last 7 calendar days in Asia/Bangkok including today; empty `{"items":[]}` is valid → "Không có tin mới". Confirm uses `lockManager` (`mutating: true`) and `saveNewsBatch` dedupe.
- Verify: `npm run typecheck` PASS; `npm test` PASS (23 files / 229 tests); `npm run build` PASS (main 222.40 kB, preload 5.52 kB, renderer 786.90 kB). Earlier test run was 23/228 before adding the per-item URL test.
- Not manually verified: running the Electron UI, the real OS file dialog, and clipboard write in No AI Mode (no GUI session here).
- Next: user chạy app kiểm tra trực tiếp: đổi mode qua Settings, Chat FAB/Scan bị chặn, Check News ra Prompt + Copy, Import News với file thật (hợp lệ / lỗi JSON / tin cũ > 7 ngày / trùng).
- Open: None

## WI-15 — FIX Provider config mặc định + Custom — DONE (2026-11-06)
- Changed: src/shared/provider-presets.ts (thêm normaliseBaseUrl/resolveBaseUrl/joinEndpoint); src/main/ai/types.ts (baseUrl: string, xoá buildEndpoint); src/main/ai/providerService.ts (resolveBaseUrl ở getModelConnection); src/main/ai/providers/{openaiCompatible,anthropic,google}.ts (dùng joinEndpoint); tests/ (205/205 pass)
- Decisions/assumed: Một nguồn sự thật cho URL mặc định là PROVIDER_PRESETS; ProviderConnection.baseUrl: string (bị biên dịch bắt null→throw); getModelConnection ném INVALID_CONFIG nếu custom thiếu Base URL; joinEndpoint thay buildEndpoint không còn fallback OpenAI cứng; baseUrl null cho custom vẫn gây lỗi rõ ràng tại runtime [ASSUMED]; typecheck/build/test vẫn pass như baseline [VERIFIED]
- Next: user chạy app Test từng Model; đổi wusrouter/river sang type "custom" trong settings.json (giữ id); verify providerConfigFile test vẫn pass
- Open: None

## WI-14 — Tích hợp + validate toàn dự án — DONE (2026-11-05)