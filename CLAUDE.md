# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Build & Dev Commands

```bash
npm run dev      # Start Vite dev server (hot-reload)
npm run build    # Production build to dist/
npm run preview  # Preview the production build locally
```

## Tech Stack

- **Framework:** Vue 3.4 (Composition API, `<script setup>`)
- **Router:** Vue Router 4 with hash history (`createWebHashHistory`)
- **State:** Pinia 2.1 with `pinia-plugin-persistedstate` (localStorage)
- **UI:** Element Plus 2.7 (auto-imported via unplugin-vue-components)
- **Icons:** `@element-plus/icons-vue` (globally registered in main.js)
- **Charts:** Chart.js 4.4 + vue-chartjs 5.3
- **Build:** Vite 5 with `@vitejs/plugin-vue`

## Project Architecture

```
src/
├── main.js                     # App entry: creates Pinia (with persist plugin), router, registers Element Plus icons globally
├── App.vue                     # Root layout: horizontal el-menu navigation (router mode), <router-view> content area
├── router/index.js             # 3 hash-based routes: /points, /decision, /data (root / → /points)
├── stores/
│   ├── points.js               # Points store: rules, daily records, special days, computed stats (week/month)
│   └── decisions.js            # Decision store: CRUD for decisions with weighted-dimension scoring
├── views/
│   ├── PointsSystem.vue        # Tab container: DailyRecord, RuleManager, SpecialDaySetting, PointsStats
│   ├── DecisionCalc.vue        # Split layout: DecisionList sidebar + DecisionMatrix main area
│   └── DataManage.vue          # Export/import all data as JSON, data overview statistics
├── components/
│   ├── points/
│   │   ├── DailyRecord.vue     # Daily record entry form
│   │   ├── RuleManager.vue     # Point rules CRUD
│   │   ├── SpecialDaySetting.vue # Multiplier overrides for specific dates
│   │   └── PointsStats.vue     # Charts: daily/weekly/monthly with vue-chartjs
│   └── decision/
│       ├── DecisionList.vue    # Sidebar list of decision scenarios
│       └── DecisionMatrix.vue  # Weighted score matrix editor
└── utils/
    └── export.js               # JSON download (Blob) and JSON file reader
```

## Key Design Decisions

- **Hash routing** (`createWebHashHistory`) — required for GitHub Pages since there's no server-side URL rewriting.
- **All data in localStorage** via Pinia persist plugin — no backend. Data Manage page provides JSON export/import for backup.
- **Element Plus auto-import** — components auto-registered; JS API components (Message, MessageBox) CSS imported manually in `main.js`.
- **Icons registered globally** — `@element-plus/icons-vue` all imported in `main.js` so they work in el-menu items without per-component imports.

## GitHub Pages Deployment

- Trigger: push to `master` branch
- Workflow: `.github/workflows/deploy.yml`
- Vite `base: '/toolbox/'` for subpath serving
- Site URL: `https://piaopiao13.github.io/toolbox/`
- Manual setup needed in GitHub repo Settings → Pages → Source: "GitHub Actions"
