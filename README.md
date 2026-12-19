# Timeline Studio

Timeline Studio is a browser-based editor for annual roadmap infographics. The first launch opens a 2027 demo with twelve milestones on a serpentine timeline. Use **All projects** to start a blank roadmap, open a saved project, or import a project JSON file.

## کار با قالب مسیر رشد و کارت‌ها

- از «خط زمان ← قالب»، گزینهٔ «مسیر رشد سال‌به‌سال» را انتخاب کنید. این قالب نقاط عطف را بر اساس سال گروه‌بندی می‌کند. در صفحهٔ «همه پروژه‌ها» هم می‌توانید یک نمونهٔ آماده از این قالب باز کنید.
- «افزودن کارت» را در نوار بالای بوم بزنید و عنوان، توضیحات، تاریخ و دسته را وارد کنید. کارت در نمای «کارت‌های نقاط عطف» و در خط زمان پروژه نمایش داده می‌شود. از دکمهٔ «ویرایش کارت» برای اصلاح آن استفاده کنید.
- رابط کاربری فارسی و راست‌چین است. پروژه‌های تازه با تقویم شمسی و اعداد فارسی آغاز می‌شوند. در تنظیمات پروژه می‌توانید تقویم یا جهت خود خط زمان را عوض کنید.
- در «تنظیمات پروژه ← بازهٔ سالانه»، تقویم سال‌ها را انتخاب کنید و سال شروع و پایان را وارد کنید. مثلاً می‌توانید سال‌های ۲۰۲۳ تا ۲۰۲۴ را به‌صورت میلادی گروه‌بندی کنید و تقویم تاریخ کارت‌ها را شمسی نگه دارید. برای کارتی که تاریخ روز و ماه ندارد، نوع تاریخ را روی «فقط سال» بگذارید.
- «افزودن سال» در بالای بوم، بازهٔ خط زمان را مستقیماً گسترش می‌دهد. بعد از ساخت سال، «افزودن کارت» کنار همان سال را بزنید. گزینهٔ «نمایش کارت توضیحات روی خط زمان» متن چندپاراگرافی را در کادری متصل به نقطهٔ عطف نمایش می‌دهد.
- کادر توضیحات را با ماوس بکشید و از دستگیرهٔ گوشهٔ پایین برای تغییر اندازه استفاده کنید. در پنل ویژگی‌ها می‌توانید جای کادر و اندازه را بازنشانی کنید.
- در قالب «مسیر رشد»، از دکمه‌های «سال‌به‌سال» و «ماه‌به‌ماه» روی بوم استفاده کنید. نمای ماهانه بر اساس «تقویم تاریخ‌ها» چیده می‌شود و کنار هر ماه می‌توانید نقطهٔ عطف اضافه کنید.
- «افزودن ماه» روی بوم، بازه را تا ماه انتخابی گسترش می‌دهد و دکمهٔ افزودن کارت همان ماه را در دسترس می‌گذارد.

## Open in VS Code

Open this directory with **File → Open Folder**, or run `code .` from the directory. Use Node.js 20.19+ on Node 20, or Node.js 22.12 or newer.

```bash
npm ci
npm run dev
```

Open the address printed by Vite, normally `http://localhost:5173`. VS Code also provides **Timeline Studio: Start** and **Timeline Studio: Build** under **Tasks: Run Task**.

```bash
npm run typecheck
npm run lint
npm test
npm run build
npm run preview
```

The production build goes to `dist/` and can be served by a static host. The fonts and icons ship with the application. No server API or account is required.

## Project layout

| Folder | Responsibility |
| --- | --- |
| `src/pages` | Editor and project dashboard entry points |
| `src/components` | Editor panels, canvas, controls, icon picker, and export dialog |
| `src/features` | Project defaults and dialogs, milestone calendar, and template definitions |
| `src/engine/layout` | Pure timeline layout, text wrapping, and geometry tests |
| `src/engine/renderers` | SVG renderer used for the canvas, thumbnails, and export preview |
| `src/engine/export` | Size presets, SVG serialization, raster rendering, and PDF output |
| `src/store` and `src/services` | Zustand state, undo and redo, and an IndexedDB repository |
| `src/types`, `src/utils`, and `src/locales` | Validated project schema, calendar utilities, and interface translations |

## Rendering and exports

The layout engine filters events by date and category visibility, then orders them by date or the manual list order. It calculates rows, mirrored positions for RTL, the curved connectors, and space for wrapped labels. The canvas expands when the project needs more room. Templates share the project data and change how the engine arranges and draws the timeline.

Export uses a fresh infographic SVG with the chosen title, legend, description, and background settings. The current editor zoom has no effect on the file. SVG embeds Inter and Vazirmatn font subsets. PNG and JPEG support 1×, 2×, and 4× rendering. PDF uses vector output for supported Latin timelines and rendered images for Persian text, uploaded icons, and effects that need a raster fallback.

Projects autosave in IndexedDB for the current browser profile and site address. Export JSON to keep a portable editable copy or to move a project between browser profiles or addresses. Switching between `localhost` and `127.0.0.1` uses separate browser storage. The repository in `src/services/projects.ts` is the integration point for a future backend.

Use **Ctrl/⌘+Z** to undo, **Ctrl/⌘+Shift+Z** or **Ctrl/⌘+Y** to redo, and **Ctrl/⌘+Shift+E** to open export when focus is outside a text field. Use the drag handles or a row’s menu to reorder items. The interface language, timeline direction, and calendar can be changed independently.
