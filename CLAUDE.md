# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Dev Commands

```bash
npm run dev        # Start Vite dev server (hot-reload)
npm run build      # Production build to dist/
npm run preview    # Preview the production build locally
npm run lint       # ESLint code check
npm run format     # Prettier code formatting
npm run test       # Vitest unit tests (single run)
npm run test:watch # Vitest in watch mode
```

## Tech Stack

- **Framework:** Vue 3.4 (Composition API, `<script setup>`)
- **Router:** Vue Router 4 with hash history (`createWebHashHistory`)
- **State:** Pinia 2.1 with `pinia-plugin-persistedstate` (localStorage)
- **Sync:** `@supabase/supabase-js` (multi-device sync; lazy-loaded on demand)
- **UI:** Element Plus 2.7 (auto-imported via unplugin-vue-components)
- **Icons:** `@element-plus/icons-vue` (globally registered in main.js)
- **Charts:** Chart.js 4.4 + vue-chartjs 5.3
- **Build:** Vite 5 with `@vitejs/plugin-vue`
- **Lint:** ESLint 10.x (flat config) + Prettier
- **Test:** Vitest 4.x + happy-dom

## Project Architecture

```
src/
├── main.js                     # App entry: creates Pinia (with persist plugin), router, registers Element Plus icons globally
├── App.vue                     # Root layout: horizontal el-menu navigation (router mode), <router-view> content area
├── router/index.js             # 3 hash-based routes: /points, /decision, /data (root / → /points)
├── stores/
│   ├── points.js               # Points store: rules, daily records, special days, computed stats (week/month)
│   ├── points.test.js          # Points store unit tests (16 tests)
│   ├── decisions.js            # Decision store: CRUD for decisions with weighted-dimension scoring
│   ├── decisions.test.js       # Decisions store unit tests (20 tests)
│   └── sync.js                 # Multi-device sync: Supabase auth, smart/force push-pull, realtime, dirty tracking
├── views/
│   ├── PointsSystem.vue        # Tab container: DailyRecord, RuleManager, SpecialDaySetting, PointsStats
│   ├── DecisionCalc.vue        # Split layout: DecisionList sidebar + DecisionMatrix main area
│   └── DataManage.vue          # Multi-device sync (Supabase) + JSON export/import + data overview
├── components/
│   ├── points/
│   │   ├── DailyRecord.vue     # Daily record entry form with search filter
│   │   ├── RuleManager.vue     # Point rules CRUD with batch operations + drag reorder
│   │   ├── SpecialDaySetting.vue # Multiplier overrides for specific dates
│   │   └── PointsStats.vue     # Charts: daily/weekly/monthly with vue-chartjs
│   └── decision/
│       ├── DecisionList.vue    # Sidebar list of decision scenarios
│       └── DecisionMatrix.vue  # Weighted score matrix editor with drag-to-reorder
└── utils/
    ├── common.js               # Shared: getTagType(category), generateId()
    ├── common.test.js          # Shared utils tests (4 tests)
    ├── chart.js                # Chart.js unified registration entry point
    ├── export.js               # JSON backup download/reader + CSV decision export
    ├── handwrite.js            # Notability 手写文本解析：规则名 + 数量/时长 + 日期行（零成本规则解析）
    ├── handwrite.test.js       # Handwrite parser unit tests (13 tests)
    ├── supabase.js             # Supabase client singleton (lazy-loaded) + auth/data/realtime wrappers
    ├── sync.js                 # Pure sync helpers: buildPayload / extractPayload / resolveSync
    └── sync.test.js            # Sync helpers unit tests (9 tests)
```

`supabase/setup.sql` — Supabase 初始化脚本：建 `user_data` 表、开启 RLS、加入 realtime publication。

## Key Design Decisions

- **Hash routing** (`createWebHashHistory`) — required for GitHub Pages since there's no server-side URL rewriting.
- **Data lives in localStorage** via Pinia persist plugin. Optional multi-device sync via Supabase (below); JSON export/import remains the offline backup path.
- **Multi-device sync (Supabase)** — full-state snapshot with last-write-wins conflict resolution (`resolveSync` in `utils/sync.js`). Config/auth/sync state persists under the `toolbox_sync` key. Realtime pull + 3s-debounced auto-push are opt-in via the `autoSync` switch. `@supabase/supabase-js` is dynamically imported so it stays out of the main bundle. Default Supabase URL + publishable key are built into `stores/sync.js` as fallbacks (still overridable via the DataManage config form; the publishable key is public — security comes from RLS). First-use guide: `docs/多端同步使用说明.md`.
- **Element Plus auto-import** — components auto-registered; JS API components (Message, MessageBox) CSS imported manually in `main.js`.
- **Icons registered globally** — `@element-plus/icons-vue` all imported in `main.js` so they work in el-menu items without per-component imports.
- **Shared utilities** — `getTagType` and `generateId` live in `src/utils/common.js`; never duplicate them in components or stores.
- **Chart.js registration** — centralized in `src/utils/chart.js`; components just `import '../../utils/chart'` instead of registering individually.

## Data Model Notes

- `PointsRule.sortOrder` — numeric field for rule display order. New rules auto-increment; `reorderRules()` reassigns. Old data without this field falls back to end-of-list (via `?? Infinity`).
- `PointsRule.aliases` — `string[]` of handwritten variants, used only for handwrite-import matching (`parseHandwriteText` in `handwrite.js` matches rule name or any alias, longest token wins). Old rules without this field fall back to `[]` via `(rule.aliases || [])`.
- `Option.details` — `Record<dimensionId, string>` for per-dimension text notes (e.g., actual price). Old data without this field is handled via `opt.details || {}` guards throughout.
- Import/export JSON has a `version` field (currently `1`). On import, version is validated — mismatched versions are rejected to prevent data corruption.
- Decision CSV export (`exportDecisionToCSV` in `export.js`) — each dimension expands to 3 columns (weight, detail, score). Weights are repeated per row for Excel formula convenience. Output uses UTF-8 BOM for correct CJK display in Excel.
- Sync payload (`buildPayload` in `utils/sync.js`) mirrors the export JSON shape: `{ version, points: { pointRules, dailyRecords, specialDays }, decisions }`.
- Cloud row (`public.user_data`, see `supabase/setup.sql`) is keyed by `user_id` with `data jsonb` + `updated_at bigint` (epoch ms). RLS restricts access to `auth.uid() = user_id`.
- Sync timestamps use epoch milliseconds (client clock); conflict resolution compares `localModifiedAt` against remote `updatedAt`.

## Drag-and-Drop Pattern

Two patterns are used for HTML5 drag reorder:

1. **Direct binding** (dimension cards in DecisionMatrix): bind `draggable="true"` + `@dragstart` / `@dragover.prevent` / `@drop` / `@dragend` directly on each element. `$index` is available from `v-for`.

2. **Event delegation** (table rows in RuleManager & DecisionMatrix): a drag handle (`⠿`) emits `@dragstart` with the row index; an outer `<div>` captures `@dragover.prevent` + `@drop`. Target row index is calculated via `e.target.closest('tr')` + `Array.from(rows).indexOf(tr)`.

Store reorder functions follow the same pattern: `splice(from, 1)[0]` to extract, `splice(to, 0, item)` to insert.

See `docs/drag-and-drop/index.html` for an interactive teaching demo.

## Floating Point Precision

All points calculations use `Number(...toFixed(1))` to round to 1 decimal place. This must be applied at:
- **Source** (`calcEarnedPoints` in points.js)
- **Aggregation** (every `reduce` and `+=` accumulation in computed values)

When adding new summary computations, always wrap the result with `Number(...toFixed(1))`.

## Performance Notes

- `getRuleById` uses a computed `Map<id, rule>` index — O(1) lookups. All callers (`getRecordsByDate`, `getRecordsByDateRange`, `getMonthData`, `addRecord`, `updateRecord`) benefit automatically.
- `sortedRules` is a computed that sorts by `sortOrder` — use this instead of `pointRules` for any display that needs ordered rules.
- `@supabase/supabase-js` is loaded via dynamic `import()` inside `utils/supabase.js`, so it's code-split out of the entry chunk and only fetched once sync is actually configured.

## GitHub Pages Deployment

- Trigger: push to `master` branch
- Workflow: `.github/workflows/deploy.yml`
- Vite `base: '/toolbox/'` for subpath serving
- Site URL: `https://piaopiao13.github.io/toolbox/`
- Manual setup needed in GitHub repo Settings → Pages → Source: "GitHub Actions"
