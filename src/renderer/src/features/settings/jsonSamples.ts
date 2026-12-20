export const SAMPLE_PROJECTS_JSON = `{
  "schemaVersion": "1.0",
  "projects": [
    {
      "category": "event_mmo",
      "name": "Shop A",
      "website": "https://shop-a.example.com",
      "socials": { "x": "https://x.com/shopa" },
      "howToJoin": "Đăng ký tài khoản rồi làm nhiệm vụ điểm danh mỗi ngày.",
      "startDate": "2026-12-01",
      "endDate": "2026-12-31",
      "costType": "free",
      "status": "in_progress",
      "verification": "unverified",
      "sources": ["https://shop-a.example.com/docs"],
      "notes": "Ghi chú riêng của hạng mục.",
      "platformInfo": "Web",
      "steps": [
        { "title": "Tạo tài khoản", "content": "Đăng ký bằng email." }
      ]
    }
  ]
}`

export const SAMPLE_FINANCE_JSON = `{
  "schemaVersion": "1.0",
  "kind": "mmo-manager-finance",
  "exportedAt": "2026-12-20T09:30:00.000Z",
  "revenueDays": [
    { "category": "event_mmo", "projectName": "Shop A", "day": "2026-12-14", "amountUsd": 120.5, "note": "" }
  ],
  "weekTargets": [
    { "weekStart": "2026-12-14", "targetUsd": 5000 }
  ],
  "closedWeeks": [
    {
      "weekStart": "2026-12-07",
      "totalUsd": 500,
      "closedAt": "2026-12-14T00:00:05.000Z",
      "targetUsd": 5000,
      "rows": [
        { "category": "event_mmo", "projectName": "Shop A", "amountUsd": 500 }
      ]
    }
  ],
  "activities": [
    {
      "category": "event_mmo",
      "content": "Shop",
      "amountUsd": 1000,
      "createdAt": "2026-12-17T10:53:00.000Z",
      "updatedAt": "2026-12-17T10:53:00.000Z"
    }
  ]
}`
