# Data Viewer

[![Production](https://img.shields.io/badge/domain-data.dekrov.com-blue.svg)](https://data.dekrov.com/)
[![GitHub Pages](https://img.shields.io/badge/deployment-GitHub%20Pages-blue.svg)](https://pages.github.com/)
[![React](https://img.shields.io/badge/React-18.3-61dafb.svg)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-3178c6.svg)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.4-646cff.svg)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/TailwindCSS-3.4-38bdf8.svg)](https://tailwindcss.com/)

A fast, private, client-side utility for inspecting, navigating, formatting, and analyzing structured data.

Published at **[data.dekrov.com](https://data.dekrov.com/)**.

**100% client-side** — your files and queries never leave your browser.

---

## 🎯 Supported Formats

- **JSON / JSONL / YAML**:
  - High-performance lazy tree rendering with chunking for large arrays
  - **JSONL / NDJSON** (`.jsonl`, `.ndjson`) line-by-line parsing with line-level error reporting
  - **YAML** (`.yaml`, `.yml`) built-in zero-dependency parsing into the interactive tree
  - Real-time search across keys and values with Prev/Next navigation
  - Safe path copy generator (dot notation & bracket escaping)
  - Instant format, minify, structural metrics, and local history (last 5 documents in `localStorage`)
  - **Open as Table**: convert any JSON array of objects into an interactive CSV table in one click
- **SQLite** (`.db`, `.sqlite`, `.sqlite3`):
  - In-browser SQLite engine powered by `@sqlite.org/sqlite-wasm` via Web Worker
  - Schema discovery, table navigation, and pagination
  - Interactive SQL console with syntax highlighting via CodeMirror 6
  - Strict read-only query guard preventing accidental mutations
  - Export query results and tables to CSV or JSON
- **CSV / TSV** (`.csv`, `.tsv`):
  - Dedicated Web Worker parsing powered by PapaParse (off main UI thread)
  - Auto-detection of delimiters (`,`, `;`, `\t`, `|`) with manual override
  - Virtualized table grid via `@tanstack/react-virtual` with sticky headers and row numbers
  - Type inference, real-time search, column filter bar, multi-directional sorting, and column statistics
  - Cell inspector modal, raw CodeMirror viewer, and export to CSV (RFC 4180) / JSON
- **Smart Clipboard Paste (`Ctrl+V`)**:
  - Paste raw JSON, JSONL, YAML, or CSV/TSV anywhere on the page to auto-detect and open the matching viewer
  - Quick **Clear** button in the header to reset the workspace

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Ctrl + V` / `Cmd + V` | Smart paste & auto-detect format (outside editors) |
| `Ctrl + Enter` / `Cmd + Enter` | Format JSON (2 spaces) |
| `Ctrl + Shift + C` / `Cmd + Shift + C` | Copy Formatted JSON |
| `Ctrl + F` / `Cmd + F` | Focus Search Input |
| `Ctrl + B` / `Cmd + B` | Toggle Input Editor Panel |
| `Enter` (in Search) | Next Match |
| `Shift + Enter` (in Search) | Previous Match |
| `Tab` (in Editor) | Indent 2 spaces |

---

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ (Node.js 20+ recommended)

### Installation

```bash
git clone https://github.com/DekrovDev/data-viewer.git
cd data-viewer
npm install
npm run dev
```

The application will be accessible at `http://localhost:5173`.

### Production Build & Checks

```bash
npm run typecheck
npm test
npm run build
```

---

## 🔒 Privacy Guarantee

This tool operates **entirely within your browser's JavaScript runtime**.
No tracking, no telemetry, no analytics, no external servers, and no network requests with your payload are ever made.

---

## 🔗 Links

- All links: [links.dekrov.com](https://links.dekrov.com)
