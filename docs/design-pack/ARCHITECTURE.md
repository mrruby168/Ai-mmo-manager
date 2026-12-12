# ARCHITECTURE — MMO Manager

Trạng thái: **Đã triển khai tới v0.2.0 (chưa phát hành)** · Scale: **Medium** · Ngôn ngữ tài liệu: tiếng Việt · Cập nhật: 2026-12-12
Chuỗi thiết kế: REQUIREMENTS → UI_SPEC → WORKFLOW → ARCHITECTURE → CODE STRUCTURE.
Mã nguồn: identifier/comment/key JSON bằng tiếng Anh, chuỗi hiển thị cho User bằng tiếng Việt.

---

## 1. Tổng quan

MMO Manager là app desktop Windows (Electron) để một User cá nhân quản lý hạng mục **Sales**, **MMO** và **AI Work**: thông tin nền tảng, các bước, doanh thu theo tuần; AI hỗ trợ qua **Chat Box quản lý app** ở mọi tab.

Hai nguyên lý chi phối toàn bộ thiết kế:

1. **App độc lập với AI.** Mọi tính năng không phải Chat chạy hoàn toàn offline, không cần token. AI hết token/mất mạng chỉ làm Chat báo lỗi rõ ràng.
2. **AI là khách bị giới hạn, không phải chủ nhà.** AI không có đường ghi dữ liệu trực tiếp. Nó chỉ *đề xuất* qua tool whitelist; code của app mới thực thi, và chỉ sau lệnh/OK của User, trong lúc User bị khóa (A.2).

Công nghệ nền (E.1, đã chốt): Electron, React, TypeScript, electron-vite, CSS, Node.js (main), SQLite, JSON.

## 2. Quy tắc bất biến → cơ chế kỹ thuật bảo đảm

| Quy tắc (nguồn) | Cơ chế trong code |
|---|---|
| User/AI không thao tác đồng thời (A.2) | `LockManager` ở main là nguồn sự thật duy nhất. `guard.ts` gọi `assertUserCanMutate(scopes)` theo tab của handler; tác vụ AI chạy qua `aiTaskRunner` kèm `scopes`. Renderer làm mờ riêng tab bị khóa qua `lock:changed`. |
| Khóa theo tab khi AI chạy (A.3, P6) | Tác vụ Chat mang `scopes` = tab đang mở (xác nhận PendingAction suy từ payload); handler ghi bị chặn chọn lọc theo tab ở main, UI làm mờ riêng tab đó (vẫn cuộn được). Tab khác và Settings dùng bình thường. |
| AI chỉ thao tác trong chức năng lập trình sẵn (A.4) | `ai/tools.ts` là whitelist theo tác vụ. Không tool shell, không tool file, không tool Settings, không tool ghi DB. |
| AI chỉ chạy khi User ra lệnh (A.5) | Điểm vào AI duy nhất là IPC từ hành động User (gửi tin Chat, OK xác nhận hành động). Không timer, không watcher, không polling (core §10). |
| Không làm sai lệch dữ liệu (A.6), kiểm tra lại sau ghi (B.3) | Mọi ghi do AI đi qua `projectService` → transaction → **đọc lại từ DB so khớp**; lệch thì trả lỗi, không báo thành công. |
| Không có OK thì không thực thi (B.3.6) | `pendingActions`: hành động chỉ được tạo bởi tool `propose_*`; chỉ `chat:confirm(actionId)` do User bấm OK mới thực thi; một lần, có hạn dùng, kiểm tra snapshot `row_version`. |
| Chỉ xóa/sửa đúng dự án User chỉ định, không tự đoán (B.3.4) | Khớp đối tượng do **app** làm (id/tên chuẩn hóa chính xác). Mơ hồ → trả danh sách ứng viên để User bấm chọn. Mô hình AI không được tự chọn đối tượng xóa. |
| Không Auto Swap, không tự chuyển model trả phí (C.5) | Chuỗi failover A1→A2→A3 cấu hình ở Settings chỉ gồm model User đã chọn; không tự thêm model trả phí ngoài chuỗi. Lỗi → `AiError` hiển thị nguyên nhân. |
| Cấu hình AI chỉ ở Settings (C.4) | `providerService` chỉ được gọi từ `settingsIpc` (test model) và `chatService` (chuỗi Chat trong Settings). Chat Box không chọn model nữa; AI chính lấy từ Model Configuration. |
| API Key không ở dạng thuần (E.2.1) | `secretStore` dùng `safeStorage`; ciphertext ở `userData/secrets.json` (ngoài thư mục Data). Renderer không bao giờ nhận lại khóa; chỉ nhận `hasKey: true`. |
| Không tự suy đoán dữ liệu chưa xác minh (B.1.7, D.6) | Schema kết quả AI có trường `verification` + `sources[]`; chi phí/deadline/reward cho phép `null`/`unverified`. App từ chối item không có nguồn và không điền giá trị mặc định đoán. |
| Deadline không tự xóa | Chat quét deadline trực tiếp từ DB bằng tool `find_deadline_candidates` (ghi chú/nền tảng/bước/end_date); không có tác vụ dọn dẹp và app không tự xóa dữ liệu quá hạn. |
| Logo hiển thị offline (D.2.3) | Logo sao chép vào `logos/`, lưu đường dẫn tương đối, phục vụ qua protocol `mmo-logo://`. |

## 3. Mô hình tiến trình và bảo mật Electron

```
Renderer (React, sandbox, không Node, không network)
   │  window.api (contextBridge, chỉ channel trong ipc-channels.ts)
Preload
   │  ipcRenderer.invoke / on
Main (đặc quyền: DB, file, network, AI, secret, khóa)
   ├─ SQLite bằng `node:sqlite` tích hợp sẵn        ├─ settings.json + secrets.json (userData)
   ├─ MMO-APP-DATA/ (db, logos, attachments)
   └─ HTTPS ra ngoài: LLM API, web fetch, tải logo (đều qua safeFetch hoặc adapter)
```

Cấu hình cửa sổ (bắt buộc): `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity` mặc định. CSP trong `index.html` đặt `default-src 'self'`; `connect-src 'none'`; `img-src 'self' mmo-logo: data:`; `style-src 'self' 'unsafe-inline'` chỉ nếu bắt buộc. Chặn `will-navigate` và `setWindowOpenHandler` (deny); mở link ngoài chỉ qua IPC `app:openExternal` sau khi kiểm tra scheme `http`/`https`. Mọi network đi từ main; renderer không có đường ra mạng.

## 4. Layer và module

| Layer | Thư mục | Trách nhiệm | Được phụ thuộc |
|---|---|---|---|
| Shared | `src/shared` | Kiểu, hằng, schema zod, hàm thuần (ngày, chuẩn hóa, định dạng, tính doanh thu). Không import Electron/Node/DOM. | — |
| Data | `src/main/db` | Kết nối, migration, truy vấn tham số hóa. Không chứa nghiệp vụ. | shared |
| Services | `src/main/services` | Nghiệp vụ không-AI: dự án, bước, logo, doanh thu tuần (chốt tuần), dashboard, export, đường dẫn Data, settings, secret, khóa, safeFetch, logger. | shared, db |
| AI | `src/main/ai` | Adapter Provider, vòng lặp agent, tool whitelist, prompt, hành động chờ, Chat quản lý app, quản lý Provider. | shared, db (chỉ đọc qua repo trong tool), services |
| IPC | `src/main/ipc` | Validate payload, kiểm tra khóa, gọi service, chuẩn hóa lỗi. Không chứa nghiệp vụ. | services, ai |
| Preload | `src/preload` | Cầu nối typed. | shared |
| Renderer | `src/renderer/src` | UI React. Chỉ gọi `window.api`. | shared (kiểu và hàm thuần) |

Quy tắc phụ thuộc một chiều: Renderer → (IPC) → Services/AI → Data → Shared. Không vòng (đã kiểm tra trên `PROJECT_MAP.json`). `db/connection.ts` nhận đường dẫn làm tham số, **không** import `dataPathService`; `dataPathService` gọi `connection` để mở lại DB khi đổi đường dẫn.

## 5. Workflow chính

### 5.1 Khóa theo tab (A, P6)
- Trạng thái \`LockState = { owner: 'none' | 'ai', taskId?, label?, startedAt?, userEditing: boolean, tasks?: LockTask[] }\` — \`LockTask\` gồm \`channel\` và \`scopes\` (tab bị khóa).
- **AI bắt đầu:** chỉ một tác vụ Chat tại một thời điểm (khóa theo kênh \`chat\`); thất bại nếu \`userEditing===true\` → báo "Hoàn tất chỉnh sửa trước khi chạy AI".
- **Scope của tác vụ:** lượt Chat lấy từ \`context.tab\` người dùng gửi (bỏ qua Settings); xác nhận PendingAction suy scope từ payload (`pendingScopes`): thêm/sửa/xóa theo category của dự án, đổi \`revenueUsd\` thêm \`revenue\` + \`dashboard\`. Tải logo sau xác nhận chạy **ngoài** tác vụ khóa.
- **Khi AI chạy:** \`guard.ts\` chặn handler ghi giao với scope đang khóa (thông điệp "AI đang xử lý tab này"); handler \`setDataPath\` khóa toàn cục. UI làm mờ riêng tab bị khóa (`.tab-host--locked`, vẫn cuộn được bằng wheel như FIX 1b) kèm thanh "AI đang xử lý tab này…" + nút Hủy; sidebar, Chat Box và tab khác dùng bình thường.
- AI chờ User bấm OK (hành động chờ) **không** giữ khóa; khi OK, khóa được acquire lại với scope của payload rồi mới thực thi. Snapshot \`row_version\` lệch (User đã sửa trong lúc chờ) → hủy, báo User yêu cầu lại.

### 5.2 Doanh thu theo tuần và Dashboard
1. User nhập doanh thu ở trang chi tiết hạng mục (trường \`revenue_usd\`, mặc định 0). Tab Doanh thu hiển thị theo tuần (Thứ Hai → Chủ nhật, GMT+7): mỗi dòng một hạng mục có doanh thu > 0 (hoặc tất cả khi bật "Hiện cả hạng mục bằng 0"), chỉ đọc.
2. Bộ chốt tuần trong main (\`revenueWeekScheduler\`: chạy ngay khi mở app, mỗi 60 giây và khi resume) gọi \`closeDueWeeks\` trong một transaction: chụp ảnh các hạng mục có doanh thu vào \`revenue_weeks\`/\`revenue_week_rows\`, reset \`revenue_usd\` về 0, ghi mốc \`meta.revenue_last_closed_week\`. Chạy lại không chốt hai lần; lần chạy đầu sau nâng cấp chỉ ghi mốc. Chốt xong broadcast \`data:changed {entity:'revenue'}\`.
3. Dashboard hiển thị biểu đồ cột 12 tuần đã chốt + tuần hiện tại và danh sách mục tiêu (do User điền tay).

### 5.3 Check deadline và Tra cứu tổng hợp (trong Chat Box)
- Nút gợi ý **Check deadline**: gửi ngay tin nhắn "Check deadline" — Chat gọi \`find_deadline_candidates\` quét ghi chú/nền tảng/3 bước mới nhất/\`end_date\` của mọi dự án, trả tối đa 40 ứng viên sắp theo ngày; model liệt kê theo ngày và đánh dấu gấp (quá hạn hoặc ≤ 3 ngày). Không có ứng viên → trả đúng câu "Không có sự kiện nào cần làm gấp." (quy định trong system prompt).
- Nút gợi ý **Tra cứu tổng hợp**: điền sẵn "Tra cứu tổng hợp tab <tên tab>: " vào ô nhập — Chat tổng hợp dữ liệu đúng tab đang mở bằng các tool đọc.

### 5.4 Chat Box (B.3)
- Nút nổi mở panel từ mọi tab kể cả Settings (panel render một lần ngoài Router, giữ hội thoại khi đổi tab). Hai nút gợi ý: Check deadline (gửi ngay) và Tra cứu tổng hợp (điền sẵn theo tab). Phiên chat **chỉ trong bộ nhớ** (không lưu lịch sử).
- **Thêm:** nút Thêm dự án → dán JSON/tải file → app validate bằng `ProjectImportV1` trước; phần không khớp schema được AI ánh xạ (có hiển thị kết quả ánh xạ) → tạo `PendingAction{type:'add'}` → thẻ xác nhận "Bạn có chắc chắn muốn thêm dự án này không?" + danh sách → OK/Cancel.
- **Xóa:** nút Xóa dự án → User nhập/dán tên → app tra cứu chính xác; nhiều ứng viên hoặc không thấy → hiện nút chọn; có kết quả → danh sách + cảnh báo "Khoản doanh thu liên quan được giữ lại (không gắn dự án)" → OK/Cancel.
- **Sửa:** User nêu tên + thay đổi → AI trích `changes` (tool `propose_update_project`) → app tính **trước/sau từ DB** (không lấy từ AI) → OK/Cancel. Đổi tên đơn giản cũng phải OK.
- OK → `chat:confirm` → acquire khóa → kiểm snapshot → `projectService` ghi → đọc lại so khớp → thông báo; lỗi thì thông báo lỗi.
- Mọi câu trả lời cần lựa chọn dùng nút Options (`ask_user_choice`), hạn chế bắt User gõ.

### 5.5 Thêm dự án thủ công (không AI)
Form → `projects:create` → `projectService` (chống trùng `UNIQUE(category,name_key)`) → ghi → đọc lại → lấy logo bất đồng bộ (thất bại không làm hỏng việc thêm, chỉ báo "không lấy được logo", dùng chữ cái đầu).

## 6. Data flow

```
User action ─IPC─► guard (zod + lock) ─► service ─► repo ─► SQLite
                                              └──► logoService ─► safeFetch ─► web
AI task: IPC ─► aiTaskRunner(lock) ─► agentRunner ─► ModelClient(fetch LLM)
                    │                        └─► tools(whitelist) ─► web_fetch / read repo / propose_*
                    └─► kết quả đã validate ─► (pendingActions)
Ghi dữ liệu thật chỉ xảy ra ở: projectService / stepService / revenueWeekService (chốt tuần) / dashboardService (target), sau lệnh hoặc OK của User.
Renderer nhận sự kiện: lock:changed, ai:progress, data:changed (làm mới danh sách).
```

Deadline trong Chat: tool `find_deadline_candidates` quét trực tiếp DB (ghi chú, thông tin nền tảng, 3 bước mới nhất, `end_date`) và trả tối đa 40 ứng viên sắp theo ngày; không có trang Deadline riêng.

## 7. Mô hình dữ liệu

### 7.1 Thư mục Data (E.1) — mặc định `Documents\MMO-APP-DATA`
```
MMO-APP-DATA/
├── database/mmo-manager.db
├── logos/PRJ-001.<png|jpg|webp>
└── attachments/   (thư mục cũ từ bản doanh thu cũ; v0.2.0 không còn ghi vào)
```
Không tạo `exports/`. Đường dẫn Data được lưu trong `userData/settings.json` (không lưu trong DB để mở được DB). `logo_path` lưu **đường dẫn tương đối** (`logos/PRJ-001.png`) để đổi thư mục Data không hỏng logo.

### 7.2 Ngoài thư mục Data (`app.getPath('userData')`)
- `settings.json`: `{ schemaVersion, dataPath, appearance{fontFamily,fontSize,fontWeight}, ai{ providers[{id,type,name,baseUrl?,models[{id,label,supportsWebSearch,supportsTools,costTier}]}], lastSelection, taskModels{chat} }, webSearch{provider, baseUrl} }` — không chứa khóa. Khóa thừa của file cũ bị bỏ qua khi đọc và không ghi lại.
- `secrets.json`: `{ [providerId]: { apiKey: <base64 ciphertext>, headers?: <base64 ciphertext> } }`.
- `logs/app.log`: log kỹ thuật, tự xoay vòng khi > 2 MB, không ghi khóa/nội dung prompt.

### 7.3 SQLite schema v3 (`PRAGMA user_version = 3`, `foreign_keys = ON`)

Schema gốc v1 dưới đây giữ nguyên văn để đối chiếu lịch sử. v0.2.0 (migration v3) thêm: category `ai_work` + cột `platform_info`/`revenue_usd` trên `projects` (dựng lại bảng với `foreign_keys=OFF` ngoài transaction + `foreign_key_check`, backup `.bak-v2` khi nâng từ v2); bảng mới `project_steps`, `revenue_weeks`, `revenue_week_rows`, `dashboard_targets`; index `(category, updated_at)`. Các bảng cũ `revenue_entries`, `news_items`, `scan_latest` giữ nguyên trong DB nhưng không còn hiển thị từ v0.2.0.

```sql
meta(key TEXT PRIMARY KEY, value TEXT NOT NULL)          -- next_project_seq

projects(
  id TEXT PRIMARY KEY,                                   -- 'PRJ-001'
  category TEXT NOT NULL CHECK(category IN ('event_mmo','airdrop')),
  name TEXT NOT NULL, name_key TEXT NOT NULL, domain_key TEXT,
  website TEXT, socials_json TEXT NOT NULL DEFAULT '{}',
  task_summary TEXT NOT NULL DEFAULT '', how_to_join TEXT NOT NULL DEFAULT '',
  start_date TEXT, end_date TEXT,                        -- 'YYYY-MM-DD' giờ máy, null = chưa rõ
  cost_type TEXT NOT NULL DEFAULT 'unverified' CHECK(cost_type IN ('free','paid','unverified')),
  cost_amount_usd REAL,                                  -- bắt buộc khi paid
  status TEXT NOT NULL DEFAULT 'not_joined' CHECK(status IN ('not_joined','in_progress','completed')),
  verification TEXT NOT NULL DEFAULT 'unverified' CHECK(verification IN ('verified','unverified')),
  sources_json TEXT NOT NULL DEFAULT '[]',
  logo_path TEXT, notes TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL CHECK(origin IN ('manual','scan','chat','import')),
  row_version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
  UNIQUE(category, name_key)
)
-- index: (category,status), (category,end_date), domain_key

revenue_entries(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT REFERENCES projects(id) ON DELETE SET NULL,
  project_name_snapshot TEXT NOT NULL,
  reward_kind TEXT NOT NULL CHECK(reward_kind IN ('cash','token','points')),
  reward_symbol TEXT NOT NULL,                           -- USDT, ETH, tên token, 'points'
  estimated_amount REAL, estimated_usd REAL,
  received_amount REAL, received_usd REAL, received_at TEXT,  -- received_usd do User nhập
  claim_status TEXT NOT NULL DEFAULT 'pending' CHECK(claim_status IN ('pending','claimable','claimed')),
  participation_cost_usd REAL NOT NULL DEFAULT 0, tx_fee_usd REAL NOT NULL DEFAULT 0,
  tx_hash TEXT, evidence_note TEXT, evidence_file TEXT, note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
)

news_items(
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK(kind IN ('important','todo')),
  summary TEXT NOT NULL, verification TEXT NOT NULL CHECK(verification IN ('verified','unverified')),
  source_url TEXT NOT NULL, source_name TEXT, published_at TEXT NOT NULL, fetched_at TEXT NOT NULL,
  todo_deadline TEXT, is_done INTEGER NOT NULL DEFAULT 0,
  dedupe_hash TEXT NOT NULL UNIQUE
)

scan_latest(id INTEGER PRIMARY KEY CHECK(id=1), result_json TEXT NOT NULL, created_at TEXT NOT NULL)
```

Quyết định liên quan: xóa dự án xóa các bước của dự án (`CASCADE`) và file logo; ảnh chụp doanh thu tuần đã chốt (`revenue_week_rows`, không có FK) vẫn giữ nguyên tên/category chụp tại thời điểm chốt.

### 7.4 Mô hình doanh thu tuần (v0.2.0)
- Doanh thu đang nhập nằm ở \`projects.revenue_usd\` (USD, ≥ 0, mặc định 0) — nhập ở trang chi tiết hạng mục.
- Tuần tính theo Thứ Hai → Chủ nhật giờ GMT+7 cố định (\`shared/week.ts\`). Hết Chủ nhật (Thứ Hai 00:00), \`closeDueWeeks\` chốt nguyên tử trong một transaction: chụp các hạng mục có doanh thu vào \`revenue_weeks\` + \`revenue_week_rows\`, reset \`revenue_usd\` về 0, ghi \`meta.revenue_last_closed_week\`. Chạy lại không chốt hai lần (khóa chính + mốc meta); máy tắt qua thời điểm chốt thì chốt bù khi mở app/resume, nhiều tuần bị lỡ gộp vào một bản ghi.
- Tab Doanh thu hiển thị 2 cột (Tên hạng mục | Doanh thu của tuần đang xem) + chân bảng tổng tuần; cột cộng dồn không còn hiển thị (trường \`cumulativeUsd\` ở backend view vẫn giữ, chưa dùng).
- Bảng \`revenue_entries\` cũ giữ nguyên trong DB theo quyết định D3, không còn đọc/ghi.

## 8. Hợp đồng IPC (tên channel trong `shared/ipc-channels.ts`)

| Nhóm | Channel | Ghi dữ liệu | Cho phép khi AI bận |
|---|---|---|---|
| Projects | `projects:list`, `projects:get` | Không | `projects:get` có |
| | `projects:create`, `projects:update`, `projects:delete`, `projects:setLogo`, `projects:import` | Có | Không |
| | `projects:export` | Ghi file ra Downloads/nơi chọn | Không |
| Projects | \`projects:list\`, \`projects:get\` | Không | \`projects:get\` có |
| | \`projects:create\`, \`projects:update\`, \`projects:delete\`, \`projects:setLogo\` | Có (theo tab của dự án) | Không (riêng tab đó) |
| | \`projects:import\` | Có (cả 3 tab dự án) | Không (3 tab dự án) |
| | \`projects:export\` | Ghi file ra Downloads/nơi chọn | Có |
| Steps | \`steps:list\` | Không | Có |
| | \`steps:create\`, \`steps:update\`, \`steps:delete\` | Có (theo tab của dự án cha) | Không (riêng tab đó) |
| RevenueWeeks | \`revenueWeeks:list\`, \`revenueWeeks:get\` | Không | Có |
| Dashboard | \`dashboard:get\` | Không | Có |
| | \`dashboard:createTarget\`, \`dashboard:updateTarget\`, \`dashboard:deleteTarget\` | Có (revenue + dashboard) | Không (2 tab đó) |
| Chat | \`chat:send\`, \`chat:newSession\`, \`chat:confirm\`, \`chat:cancelAction\` | Qua OK | — (khởi chạy AI) |
| | \`ai:cancel\` | Không | Có |
| Settings | \`settings:get\`, \`settings:setAppearance\`, \`settings:openDataFolder\` | Có | Có |
| | \`settings:setDataPath\` | Có (khóa toàn cục 'all') | Không |
| | \`providers:list/save/delete\`, \`providers:parseJson\`, \`providers:test\`, \`providers:exportConfig\`, \`settings:setLastSelection\`, \`settings:setModelConfig\`, \`settings:getWebSearch\`, \`settings:saveWebSearch\`, \`settings:testWebSearch\` | Có | Có |
| Lock | `lock:get`, `lock:userBegin`, `lock:userEnd` | Không | `lock:get` có |
| App | `app:openExternal` | Không | Có |

Sự kiện main→renderer: `lock:changed`, `ai:progress {taskId, step, done, total, message}`, `data:changed {entity}`. Mọi payload validate bằng zod ở `guard.ts`; lỗi trả về `{ok:false, error:{code, message}}`, không ném stack ra renderer.

## 9. AI engine

### 9.1 Adapter Provider
`ModelClient.complete({ system, messages, tools, signal, maxTokens }) → { text, toolCalls[], usage? }`.
Ba adapter: `openaiCompatible` (OpenAI, OpenCode, Custom), `anthropic`, `google`. Gọi API bằng `fetch` ở main; **không dùng SDK** (ít dependency, kiểm soát lỗi). Không streaming ở v1 (đơn giản; tác vụ có thanh tiến độ theo bước).

> **[ASSUMED] — phải xác minh bằng tài liệu chính thức trước khi viết adapter (core §3, cấm bịa API):** endpoint, tên trường tool calling, định dạng lỗi của từng Provider; việc OpenCode có dùng được như OpenAI-compatible với Base URL cố định hay không; cách bật web search gốc của mỗi Provider và việc kết hợp với function calling.

Ánh xạ lỗi sang `AiError.kind`: `auth` (401/403), `rate_limit` (429), `quota`, `model_not_found`, `network`, `timeout`, `bad_request`, `unsupported` (model thiếu tool calling/web search), `unknown`. Thông báo cho User gồm nguyên nhân dễ hiểu + chi tiết kỹ thuật đã che khóa. **Không retry ngầm, không đổi model.**

### 9.2 Vòng lặp agent
`agentRunner.run({ system, user, tools, maxSteps = 30, signal, onProgress })`: gọi model → nếu có tool call thì validate đối số bằng zod, thực thi handler whitelist, cắt kết quả ≤ 20.000 ký tự, nối lại → lặp đến khi model trả kết quả cuối hoặc hết bước (hết bước = lỗi, không coi là xong). `AbortSignal` từ nút Hủy AI.

### 9.3 Tool whitelist theo tác vụ
| Tác vụ | Tool được cấp |
|---|---|
| Chat | `list_projects`, `get_project`, `get_revenue_summary`, `get_dashboard`, `find_deadline_candidates` (đọc), `web_fetch`, `web_search` (khi có native/app search), `propose_add_projects`, `propose_update_project`, `propose_add_step`, `propose_update_step`, `propose_delete_step`, `propose_delete_projects`, `ask_user_choice` |
Không có tool nào ghi trực tiếp, đọc file, chạy lệnh, hay đụng Settings/khóa. `propose_*` chỉ tạo `PendingAction`.

### 9.4 Web research (F-17)
- `web_fetch(url)`: chỉ http/https; phân giải DNS rồi chặn IP loopback, private, link-local, metadata; kiểm tra lại sau mỗi redirect (tối đa 5); timeout 15 giây; ≤ 2 MB; chỉ nhận `text/html`, `text/plain`, `text/markdown`, `application/json`; HTML → văn bản bằng hàm tự viết (bỏ script/style/thẻ). Kết quả bọc `<untrusted_web_content source="...">` và system prompt ghi rõ đó là dữ liệu, không phải chỉ thị.
- `web_search`: dùng chức năng search gốc của Provider nếu model có cờ `supportsWebSearch`; nếu không, dùng Web Search của app khi đã cấu hình (Tavily/Brave/Serper/Exa/Firecrawl/SearXNG, ngân sách 8 lượt/lượt Chat). Không có nguồn web nào → model nói rõ chưa cấu hình được, không trả kết quả giả.
- Nguồn chỉ từ X/mạng xã hội mà không có xác nhận từ website/tài liệu chính thức → `verification: 'unverified'`. Truy cập X có thể bị hạn chế; đây là hạn chế đã biết, không được che.
- Quy tắc xác minh trong prompt: `verified` chỉ khi có ≥ 1 nguồn chính thức (website, docs, tài khoản chính thức) xác nhận; không dự đoán phần thưởng khi thiếu bằng chứng.

### 9.5 Test (nút Test ở Settings)
Hai yêu cầu nhỏ: (1) hỏi đáp ngắn xác nhận kết nối; (2) thử gọi tool giả `ping`. Kết quả `OK` kèm huy hiệu khả năng (tool calling, web search) hoặc `Failed` + nguyên nhân. Model không có tool calling vẫn lưu được nhưng bị chặn khỏi Chat với thông báo rõ.

## 10. Dependency và lý do

| Gói | Loại | Lý do |
|---|---|---|
| electron, react, react-dom, typescript, electron-vite, vite, @vitejs/plugin-react | runtime/dev | Nền tảng đã chốt ở E.1. |
| `node:sqlite` (tích hợp sẵn) | runtime | SQLite đồng bộ cho main, không cần driver native/rebuild ABI. |
| zod | runtime | Validate ở biên: IPC, JSON import, kết quả AI, JSON cấu hình. |
| electron-builder | dev | Đóng gói installer Windows khi release. |
| vitest | dev | Test T3 cho logic thuần. |
| @types/react, @types/react-dom, @types/node | dev | Kiểu TypeScript. |

Cố ý **không** dùng: SDK AI, thư viện router, state management, UI kit, thư viện parse HTML/Markdown, thư viện log, thư viện ảnh (core §9: ưu tiên tự viết phần nhỏ). Thêm dependency ngoài bảng này phải cập nhật tài liệu này và `PROJECT_MAP.json` cùng thay đổi và hỏi User (core §9).

## 11. Cấu trúc thư mục / file

```text
mmo-manager/
├── docs/
│   └── design-pack/ (+ RELEASE.md, node-sqlite.md)
├── src/
│   ├── main/
│   │   ├── ai/
│   │   │   ├── providers/
│   │   │   │   ├── anthropic.ts
│   │   │   │   ├── google.ts
│   │   │   │   ├── index.ts
│   │   │   │   └── openaiCompatible.ts
│   │   │   ├── agentRunner.ts
│   │   │   ├── aiActivityLog.ts
│   │   │   ├── aiTaskRunner.ts
│   │   │   ├── chatAdd.ts
│   │   │   ├── chatService.ts
│   │   │   ├── draftConnection.ts
│   │   │   ├── failoverClient.ts
│   │   │   ├── pendingActions.ts
│   │   │   ├── pendingScopes.ts
│   │   │   ├── prompts.ts
│   │   │   ├── providerService.ts
│   │   │   ├── searchBudget.ts
│   │   │   ├── searchTrace.ts
│   │   │   ├── tools.ts
│   │   │   ├── types.ts
│   │   │   └── webTools.ts
│   │   ├── db/
│   │   │   ├── connection.ts
│   │   │   ├── migrations.ts
│   │   │   ├── projectsRepo.ts
│   │   │   ├── revenueWeekRepo.ts
│   │   │   ├── stepsRepo.ts
│   │   │   └── targetsRepo.ts
│   │   ├── ipc/
│   │   │   ├── aiIpc.ts
│   │   │   ├── chatIpc.ts
│   │   │   ├── dashboardIpc.ts
│   │   │   ├── guard.ts
│   │   │   ├── index.ts
│   │   │   ├── lockIpc.ts
│   │   │   ├── payloadSchemas.ts
│   │   │   ├── projectsIpc.ts
│   │   │   ├── settingsIpc.ts
│   │   │   ├── stepsIpc.ts
│   │   │   ├── updateIpc.ts
│   │   │   └── zodErrorMessage.ts
│   │   ├── services/
│   │   │   ├── dashboardService.ts
│   │   │   ├── dataPathService.ts
│   │   │   ├── exportService.ts
│   │   │   ├── lockManager.ts
│   │   │   ├── logger.ts
│   │   │   ├── logoService.ts
│   │   │   ├── logoThumb.ts
│   │   │   ├── logoUrl.ts
│   │   │   ├── projectService.ts
│   │   │   ├── revenueWeekScheduler.ts
│   │   │   ├── revenueWeekService.ts
│   │   │   ├── safeFetch.ts
│   │   │   ├── searchProviders.ts
│   │   │   ├── secretStore.ts
│   │   │   ├── settingsStore.ts
│   │   │   ├── stepService.ts
│   │   │   ├── updateService.ts
│   │   │   └── webSearchService.ts
│   │   └── index.ts
│   ├── preload/
│   │   └── index.ts
│   ├── renderer/
│   │   ├── src/
│   │   │   ├── assets/
│   │   │   │   └── new-icon.svg
│   │   │   ├── common/
│   │   │   │   ├── Badge.tsx
│   │   │   │   ├── Button.tsx
│   │   │   │   ├── EmptyState.tsx
│   │   │   │   ├── ErrorBoundary.tsx
│   │   │   │   ├── ExternalLink.tsx
│   │   │   │   ├── Field.tsx
│   │   │   │   ├── Listbox.tsx
│   │   │   │   ├── Modal.tsx
│   │   │   │   ├── ModelPicker.tsx
│   │   │   │   ├── Pagination.tsx
│   │   │   │   ├── ProjectLogo.tsx
│   │   │   │   ├── ProviderLogo.tsx
│   │   │   │   ├── Switch.tsx
│   │   │   │   └── ThemeToggle.tsx
│   │   │   ├── features/
│   │   │   │   ├── chat/
│   │   │   │   │   └── ChatPanel.tsx
│   │   │   │   ├── dashboard/
│   │   │   │   │   ├── DashboardPage.tsx
│   │   │   │   │   ├── RevenueBarChart.tsx
│   │   │   │   │   └── TargetFormDialog.tsx
│   │   │   │   ├── projects/
│   │   │   │   │   ├── ProjectCard.tsx
│   │   │   │   │   ├── ProjectDetailPage.tsx
│   │   │   │   │   ├── ProjectFilters.tsx
│   │   │   │   │   ├── ProjectFormDialog.tsx
│   │   │   │   │   ├── ProjectImportDialog.tsx
│   │   │   │   │   ├── ProjectListPage.tsx
│   │   │   │   │   ├── StepFormDialog.tsx
│   │   │   │   │   └── StepList.tsx
│   │   │   │   ├── revenue/
│   │   │   │   │   └── RevenuePage.tsx
│   │   │   │   └── settings/
│   │   │   │       ├── AiSettingsPanel.tsx
│   │   │   │       ├── AppearancePanel.tsx
│   │   │   │       ├── DataPathPanel.tsx
│   │   │   │       ├── JsonHelpDialog.tsx
│   │   │   │       ├── ModelConfigPanel.tsx
│   │   │   │       ├── ProviderEditor.tsx
│   │   │   │       ├── SettingsPage.tsx
│   │   │   │       └── WebSearchPanel.tsx
│   │   │   ├── layout/
│   │   │   │   ├── AppShell.tsx
│   │   │   │   ├── Sidebar.tsx
│   │   │   │   └── UpdateDialog.tsx
│   │   │   ├── state/
│   │   │   │   ├── AppContext.tsx
│   │   │   │   ├── AppearanceProvider.tsx
│   │   │   │   ├── LockContext.tsx
│   │   │   │   ├── theme.ts
│   │   │   │   ├── ThemeProvider.tsx
│   │   │   │   ├── ToastContext.tsx
│   │   │   │   └── UpdateContext.tsx
│   │   │   ├── styles/
│   │   │   │   ├── base.css
│   │   │   │   ├── components.css
│   │   │   │   ├── motion.css
│   │   │   │   └── tokens.css
│   │   │   ├── App.tsx
│   │   │   ├── main.tsx
│   │   │   └── vite-env.d.ts
│   │   └── index.html
│   └── shared/
│       ├── aiLog.ts
│       ├── chatAttachment.ts
│       ├── chatView.ts
│       ├── coerce.ts
│       ├── constants.ts
│       ├── date-utils.ts
│       ├── deadlineText.ts
│       ├── format.ts
│       ├── ipc-channels.ts
│       ├── letterColor.ts
│       ├── listbox.ts
│       ├── lockView.ts
│       ├── logoPick.ts
│       ├── modelConfig.ts
│       ├── modelSelection.ts
│       ├── normalize.ts
│       ├── pageExcerpt.ts
│       ├── projectList.ts
│       ├── provider-presets.ts
│       ├── providerLogo.ts
│       ├── revenueChart.ts
│       ├── schemas.ts
│       ├── tabs.ts
│       ├── types.ts
│       └── week.ts
├── tests/
│   ├── agentRunner.test.ts
│   ├── aiActivityLog.test.ts
│   ├── aiChannels.test.ts
│   ├── aiLog.test.ts
│   ├── aiProviders.test.ts
│   ├── chatAdd.test.ts
│   ├── chatAttachment.test.ts
│   ├── chatAttachmentFlow.test.ts
│   ├── chatContext.test.ts
│   ├── chatFlow.test.ts
│   ├── chatView.test.ts
│   ├── coerce.test.ts
│   ├── confirmBroadcast.test.ts
│   ├── dashboardService.test.ts
│   ├── dateUtils.test.ts
│   ├── dbRepo.test.ts
│   ├── deadlineCandidates.test.ts
│   ├── deadlineText.test.ts
│   ├── failoverClient.test.ts
│   ├── ipcPayloads.test.ts
│   ├── listbox.test.ts
│   ├── lockManager.test.ts
│   ├── lockView.test.ts
│   ├── logoService.test.ts
│   ├── logoSrc.test.ts
│   ├── logoThumb.test.ts
│   ├── logoUrl.test.ts
│   ├── migrations.test.ts
│   ├── modelChain.test.ts
│   ├── modelConfig.test.ts
│   ├── modelSelection.test.ts
│   ├── normalize.test.ts
│   ├── paginationUi.test.ts
│   ├── pendingActions.test.ts
│   ├── pendingScopes.test.ts
│   ├── projectCard.test.ts
│   ├── projectListPage.test.ts
│   ├── projectPageLayout.test.ts
│   ├── projectService.test.ts
│   ├── prompts.test.ts
│   ├── providerConfigFile.test.ts
│   ├── providerLogo.test.ts
│   ├── providerTestDraft.test.ts
│   ├── revenueChart.test.ts
│   ├── revenueScheduler.test.ts
│   ├── revenueWeek.test.ts
│   ├── safeFetch.test.ts
│   ├── schemas.test.ts
│   ├── searchProviders.test.ts
│   ├── searchTrace.test.ts
│   ├── selectTheme.test.ts
│   ├── settingsModelConfig.test.ts
│   ├── steps.test.ts
│   ├── tabs.test.ts
│   ├── themeTokens.test.ts
│   ├── themeV5.test.ts
│   ├── titleIcon.test.ts
│   ├── toolSchemas.test.ts
│   ├── uiLayoutV4.test.ts
│   ├── uiPolishV018.test.ts
│   ├── updateFlow.test.ts
│   ├── updateService.test.ts
│   └── week.test.ts
├── .gitignore
├── electron-builder.yaml
├── electron.vite.config.ts
├── package.json
├── PROGRESS.md
├── tsconfig.json
├── tsconfig.node.json
├── tsconfig.web.json
└── vitest.config.mts
```

## 12. Entry point
- `src/main/index.ts` — tiến trình main: khởi tạo logger → settingsStore → dataPathService → mở DB → đăng ký protocol `mmo-logo` → đăng ký IPC → tạo cửa sổ → khởi động bộ chốt tuần doanh thu (scheduler 60 giây/resume).
- `src/preload/index.ts` — phơi bày `window.api`.
- `src/renderer/index.html` → `src/renderer/src/main.tsx` — khởi chạy React.
- Scripts dự kiến (`package.json`): `dev`, `build`, `typecheck`, `test`, `dist`. Tên script thật phải đọc từ file sau khi tạo, không đoán (core §5).

## 13. Quyết định kỹ thuật

| ID | Quyết định | Lý do / đánh đổi |
|---|---|---|
| TD-1 | Tool whitelist + `propose_*` + `PendingAction`, AI không có tool ghi | Biến "không có OK thì không thực thi" thành bảo đảm cấu trúc, không dựa vào việc model tự giác. |
| TD-2 | Khóa đặt ở main, UI chỉ phản chiếu | UI lỗi hay bị bypass cũng không phá được A.2. |
| TD-3 | Deadline tính trực tiếp từ DB trong tool Chat | `find_deadline_candidates` quét ghi chú/nền tảng/bước/end_date ở main và giới hạn 40 ứng viên; model chỉ tổng hợp, không tự bịa ngày. |
| TD-4 | Cấu hình AI + khóa ngoài thư mục Data | Đổi/sao chép/chia sẻ thư mục Data không làm lộ khóa. |
| TD-5 | Không SDK AI, `fetch` trực tiếp 3 adapter | Ít dependency; đánh đổi: phải tự bảo trì khác biệt giữa Provider. |
| TD-6 | Không streaming ở v1 | Đơn giản; tiến độ theo bước. Có thể thêm sau nếu User duyệt. |
| TD-7 | Xóa dự án giữ doanh thu (`SET NULL` + snapshot tên) | Tránh mất dữ liệu tiền thật khi dọn danh sách. |
| TD-8 | Logo giữ định dạng gốc (png/jpg/webp), kiểm magic bytes, ≤ 2 MB, không nhận SVG từ web | Tránh thêm thư viện ảnh; tránh SVG độc hại. |
| TD-9 | Journal mode mặc định (không WAL) | Sao chép file DB khi đổi đường dẫn đơn giản, không còn file `-wal`. |
| TD-10 | Chốt tuần nguyên tử + idempotent | Snapshot vào `revenue_weeks` rồi reset `revenue_usd` trong cùng transaction; khóa chính `week_start` + mốc meta chống chốt hai lần, lỗi giữa chừng không mất doanh thu. |
| TD-11 | Đổi đường dẫn Data: đóng DB → sao chép (tùy chọn) → kiểm tra → mở DB mới → ghi settings; không xóa thư mục cũ, không ghi đè DB có sẵn | High-Risk (core §17): không phá khả năng rollback. |
| TD-12 | Ghi settings/secrets bằng ghi nguyên tử (ghi tệp tạm cùng thư mục rồi đổi tên) | Tránh hỏng file khi tắt máy giữa chừng. |

## 14. Quy tắc tổ chức code
- Một module một trách nhiệm; IPC handler mỏng; nghiệp vụ nằm ở service; SQL chỉ ở `db/`; không SQL nối chuỗi (luôn tham số hóa).
- Hàm thuần đặt ở `shared/` để test T3 bằng Node thường (không cần Electron).
- Không `catch` rỗng; lỗi lan lên biên (`guard.ts`, UI) rồi báo rõ; log kỹ thuật, thông báo User không lộ khóa/đường dẫn nhạy cảm.
- Renderer không import từ `src/main`; chỉ import `src/shared`.
- Text UI tiếng Việt tập trung, tránh rải chuỗi khó sửa; mọi nhãn trạng thái có chữ (không chỉ màu).
- Không code chết, không mock/dữ liệu mẫu cứng, không `STUB` còn lại khi hoàn tất (core §8).

## 15. Rủi ro và điểm phải xác minh khi build

| ID | Rủi ro | Cách xử lý |
|---|---|---|
| R-1 | `node:sqlite` tích hợp sẵn theo Electron/Node hiện hành; API còn mới. | Đã dùng nguyên bản từ v0.1.x, test bằng vitest (Node thường) và kiểm tay trên bản sao DB thật khi nâng schema. |
| R-2 | API Provider (tool calling, web search, lỗi) khác nhau và có thể đã đổi. | Đọc tài liệu chính thức bằng WebFetch (qua quyền) trước khi viết từng adapter; ghi nguồn trong report. |
| R-3 | Một số model miễn phí không có tool calling hoặc web search. | Cờ khả năng + nút Test; chặn có thông báo (OQ-1) khỏi Chat; failover chỉ trong chuỗi User đã cấu hình, không tự thêm model trả phí. |
| R-4 | X chặn truy cập không đăng nhập. | Tin chỉ từ X mà chưa xác nhận → `unverified`; không giả vờ đã đọc được. |
| R-5 | Prompt injection từ trang web. | Bọc nội dung không tin cậy; tool whitelist không có tool ghi/lệnh; `propose_*` vẫn cần OK. |
| R-6 | `safeStorage` có thể không khả dụng (Linux/môi trường đặc biệt); API async/sync khác nhau theo phiên bản Electron. | Nếu không khả dụng: từ chối lưu khóa và báo rõ, không bao giờ lưu thuần. Kiểm tra tài liệu của đúng phiên bản Electron đang dùng; ưu tiên bản async nếu có. |
| R-7 | Token tốn nhiều khi danh sách dự án dài. | `list_projects` giới hạn 50/lần kèm tổng số; `find_deadline_candidates` lọc ở main và giới hạn 40 ứng viên; Chat có nút Hủy theo kênh. |
| R-8 | Máy tắt đúng lúc chốt tuần (hết Chủ nhật GMT+7). | Chốt bù khi mở app và khi resume; nhiều tuần bị lỡ gộp vào một bản ghi mang nhãn tuần đến hạn gần nhất — ghi rõ trong ghi chú phát hành. |
