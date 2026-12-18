# documents-pdf-export  (36 modules in 14 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## web-dashboard / pdf-render-service  [platform]  reuse=5 maturity=5 coupling=low effort=S
- name: Chromium PDF render service with gate, cache and dedupe
- paths: src/pdf.js
- summary: Lazy-loaded puppeteer-core against system Chromium launched per call, a counting-semaphore gate (overall 2, public lane 1, queue 6) that throws PdfBusyError mapped to 503 with Retry-After, a 60 s sha256-keyed result cache with in-flight dedupe, and Buffer.from wrapping of the Uint8Array that page.pdf() returns.
- interface: renderPdf, renderPdfShared, createPdfService, PdfBusyError, ChromiumNotFoundError, resolveExecutablePath
- external: puppeteer-core, PUPPETEER_EXECUTABLE_PATH, CHROMIUM_PATH, PDF_RENDER_TIMEOUT_MS, PDF_MAX_CONCURRENT, PDF_MAX_PUBLIC_CONCURRENT, PDF_MAX_QUEUE, PDF_CACHE_TTL_MS, Chromium in the image
- parameterise: None; launches with --no-sandbox so run it only in a container.
- evidence: About 5 smoke titles on PDF. A flood of 12 parallel requests produced 135 Chromium processes and 9 GB, which is why the gate exists.

## getfit / csv-rfc4180-formula-safe  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: RFC 4180 CSV writer with spreadsheet-formula neutralisation
- paths: src/modules/portability/csv.ts, src/modules/portability/csv.test.ts
- summary: RFC 4180 quoting and parsing; cells beginning with = + - @ are neutralised with a leading apostrophe so exports cannot execute in Excel or Sheets.
- interface: toCsv/parseCsv helpers in csv.ts
- external: 
- parameterise: None; lift as is.
- evidence: csv.test.ts.

## nitksaa / csv-export-safe  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Safe CSV export (formula-injection neutralised, BOM, streaming)
- paths: src/lib/export/csv.ts, src/lib/export/columns.ts, tests/unit/export/
- summary: Hand-written CSV writer that neutralises cells starting with = + - @ tab or CR, emits CRLF and a UTF-8 BOM for Excel, streams via ReadableStream, no-store response helper with exportFilename().
- interface: csvStream, csvResponse, exportFilename, column definitions.
- external: 
- parameterise: Filename prefix is hard-coded 'nitkaa-'; make it a parameter. Gate behind an export permission (viewer cannot export, DECISIONS section 5).
- evidence: tests/unit/export.

## evntx / pdf-renderer-chromium  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: PDF pipeline: validated DTOs, React SSR HTML, headless Chromium
- paths: packages/pdf/src/renderer.ts, packages/pdf/src/render-html.tsx, packages/pdf/src/validate.ts, packages/pdf/src/types.ts
- summary: DTO validation (money figures must add up exactly) then React server rendering to HTML with an embedded base64 font
- interface: packages/pdf/src/renderer.ts: renderPdf, renderDocumentPdf, closePdfRenderer, countPdfPages, isChromiumAvailable
- external: playwright-core 1.56.1, react 19.3.0, react-dom/server, @fontsource Inter
- parameterise: Replace the document templates and the figures-add-up validator
- evidence: 51 pdf tests (docs/modules/pdf.md); screenshot scripts; worker image installs Debian chromium.

## evntx / csv-xlsx-export-injection-guard  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: CSV and XLSX export helpers with formula-injection guard and deterministic zip
- paths: packages/integrations/src/accounting/export.ts, apps/web/src/lib/csv.ts, packages/ui/src/components/data-table.tsx, packages/core/src/reporting/exports.ts
- summary: Register specs (typed columns: text, money, date, integer, percent_bps) render to CSV and to XLSX with an Indian digit-grouping number format and SUM total rows
- interface: integrations/accounting/export.ts: registerToCsv, exportRegisterCsv, exportRegistersXlsx, sheet, normaliseZipTimestamps
- external: exceljs ^4.4
- parameterise: Number format string and column kinds; consolidate the three guard copies into one shared helper.
- evidence: csv.test.ts in ui, accounting.test.ts; XLSX flake from zip mtimes fixed by timestamp normalisation.

## evntx / pdf-document-system  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: PDF and print document system
- paths: packages/pdf/src
- summary: React-to-HTML-to-PDF pipeline with a shared A4 stylesheet (Inter embedded, slate palette, per-tenant accent), letterhead, party blocks, totals, signatures and seven documents (quotation, invoice, PO, receipt voucher, remittance advice, cost summary, event P&L). Visual language differs from the app.
- interface: documentCss(accent), Html, Header, renderer.ts, documents/*
- external: headless browser renderer, Inter font (embedded)
- parameterise: Align tokens with Datum or a brand profile; accent, supplier and party types.
- evidence: packages/pdf has tests and validate step; 16 source files.

## getfit / invoice-pdf-renderer  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Deterministic invoice PDF renderer (pdf-lib)
- paths: src/modules/billing/invoice-pdf.ts, src/modules/billing/pdf-text.ts, src/modules/billing/invoice-document.ts
- summary: A4 invoice and credit-note PDFs in Helvetica, deterministic output, a vector-drawn rupee mark and a drawable() sanitiser for text the font cannot encode.
- interface: invoice-pdf.ts renders an InvoiceDocument to PDF bytes; pdf-text.ts sanitises and wraps text
- external: pdf-lib 1.17.1 (pinned)
- parameterise: Letterhead, fonts (embed a Unicode font to get Devanagari), seller block and column layout; keep drawable() fallback.
- evidence: src/modules/billing/invoice-pdf.test.ts and invoice-document.test.ts.

## harness / electron-offscreen-pdf-video-renderer  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Electron offscreen renderer for PDF and video
- paths: electron/main.cjs, server/engine/renderDoc.ts, server/brain/renderDoc.ts, server/engine/designRender.ts
- summary: Hidden BrowserWindows with JavaScript disabled and network-denying sessions render HTML to PDF and frames to video.
- interface: renderPdf(html), renderVideo(frames).
- external: electron
- parameterise: Keep. GOTCHAS: PDF table breaking left an empty bordered strip until the outline was drawn on the cells and not on an overflow:hidden box.
- evidence: TESTS: tests/runtime/design-render.test.ts, studio-pptx-render.test.ts, tests/brain/reportPrintFixes.test.ts.

## harness / deck-report-studio  [experience]  reuse=4 maturity=4 coupling=medium effort=L
- name: Deck and report studio (10 design languages, layout recipes, pptx/pdf)
- paths: server/report/studio/, src/features/report/, docs/specs/reports-decks.md, scripts/studio-sheet.ts
- summary: 88-file engine: design languages with office-safe pptx fonts, layout recipes (cover, claim, compare, number, process, image, chart), emit to html/svg/png/pptx/sheet, export pdf and pptx, QA (rules, tells, autofix, pixels, ink) and a deck tells list.
- interface: studio emit and export entry points; DesignLanguage type
- external: pptxgenjs 4, @resvg/resvg-wasm, playwright (PDF), fontkit
- parameterise: Replace harness report data model with a neutral document model.
- evidence: tests/brain/deck.test.ts, deckFit, reportLayouts, reportTables, reportPrintFixes, page-studio and related report tests; CI runs Chromium oracle for HTML deck and PDF export

## harness / markdown-artifact-renderer  [experience]  reuse=4 maturity=4 coupling=low effort=M
- name: Safe markdown, code highlight, diff and print renderer
- paths: src/features/artifacts/markdown.ts, src/features/artifacts/highlight.ts, src/features/artifacts/pdfDoc.ts, src/features/artifacts/artifacts.css, tests/pages/artifacts-rendering.test.ts, tests/pages/word-diff.test.ts, tests/pages/tables-csv.test.ts, tests/pages/read-aloud.test.ts
- summary: marked plus DOMPurify pipeline, zero-dependency tokenisers for TS/JS/Py/HTML/CSS/SQL/Bash/YAML/JSON, GitHub-style callouts, word diff viewer, tables to CSV, print CSS for PDF, read-aloud, sandboxed PagePreview iframe, fullscreen viewer.
- interface: markdown.ts render function, highlight.ts tokenisers
- external: marked 18, dompurify 3.4
- parameterise: Artifact domain type in the viewer; core renderer is generic.
- evidence: four dedicated test files under tests/pages

## isw / pdf-chromium-share-cards  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: PDF and PNG share cards from print-styled pages via headless Chromium
- paths: apps/web/lib/reports/chromium.ts, apps/web/lib/reports/pdf-fallback.ts, apps/web/lib/reports/pdf-limits.ts, apps/web/lib/reports/pdf-route.ts, apps/web/lib/reports/pdf-session.ts, apps/web/app/api/reports, apps/web/app/api/social-card, docs/decisions/0005-pdf-and-image-rendering-via-headless-chromium.md
- summary: Reports are normal Next pages with print CSS; playwright-core renders them to PDF or PNG. RenderSlots semaphore caps concurrent Chromium (REPORT_PDF_MAX_CONCURRENT 1-8, default 2, waits 15 s then 429 with Retry-After, max 6 queued), per-person quota (30 per 10 minutes, a sponsor contact 5), a short-lived session for the headless browser, and a 'print-ready page' fallback when Chromium is missing.
- interface: pdfRoute(handler, { path, filename }), RenderSlots.acquire(), reportRenderOrigin(), fallback response.
- external: playwright-core, REPORT_PDF_MAX_CONCURRENT, CHROMIUM_EXECUTABLE_PATH, APP_BASE_URL
- parameterise: Provide a Dockerfile layer with Chromium; swap the session mechanism; template names as config.
- evidence: report-pdf.spec.ts tests the limit rules directly (the limits file is free of server-only imports); ADR 0005; docs/runbook.md 'PDF in production'.

## vep / csv-export-formula-safe  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: CSV export with spreadsheet-formula neutralising
- paths: apps/api/src/modules/erp/documents.ts, apps/web/src/app/erp/page.tsx
- summary: toCsv quotes cells and prefixes a quote to values starting with = + - @ tab CR so imported names cannot execute in the office spreadsheet; client downloads via authenticated fetch -> blob -> anchor click.
- interface: toCsv(headers, rows); downloadCsv(dataset) in the console
- external: 
- parameterise: None; add BOM option for Excel and locale delimiter.
- evidence: erp-record.test.ts asserts quoting and formula defusing.

## web-dashboard / pdf-render-service  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: puppeteer-core PDF service with concurrency gate, queue and cache
- paths: src/pdf.js
- summary: createPdfService over puppeteer-core with PDF_MAX_CONCURRENT gate, PDF_MAX_QUEUE bounded queue and a TTL cache, rendering the HTML documents above to PDF with Chromium header/footer templates.
- interface: createPdfService(options) -> render(html, pdfOptions)
- external: puppeteer-core ^25.16.0, env PDF_MAX_CONCURRENT, env PDF_MAX_QUEUE, Chromium
- parameterise: Make the browser launcher injectable and the cache key explicit.
- evidence: 270 lines; backs invoice, proposal and report downloads; likely also covered by the platform lens.

## vep / pdf-document-renderers  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: pdf-lib A4 document renderers with QR
- paths: apps/api/src/modules/erp/documents.ts, apps/api/src/modules/compass/pdf.ts
- summary: feeReceiptPdf, certificatePdf and exportPassportPdf draw A4 pages with pdf-lib and embed a QR via qrcode. Limits: Helvetica StandardFonts only (no Unicode, hence 'Rs.' and no Kannada), single page, INSTITUTION_NAME read at import.
- interface: feeReceiptPdf(ctx,paymentId), certificatePdf(ctx,certificateId), exportPassportPdf(...) returning Uint8Array
- external: pdf-lib, qrcode, env INSTITUTION_NAME
- parameterise: Embed a Unicode font via fontkit; template layout config; pagination; letterhead and brand tokens.
- evidence: erp.test.ts and compass.test.ts exercise the PDF routes

## vep / csv-export-safe  [platform]  reuse=5 maturity=3 coupling=low effort=S
- name: CSV export with formula-injection defusal
- paths: apps/api/src/modules/erp/documents.ts
- summary: toCsv(headers, rows) and exportCsv(ctx, dataset) with a cell() escaper that prefixes a single quote to values starting with = + - @ tab or CR. Verified by running a copy of cell(): a numeric -500 becomes '-500, so negative amounts are corrupted. Fix is to apply the prefix only to strings.
- interface: toCsv(headers: string[], rows: unknown[][]), exportCsv(ctx, dataset)
- external: 
- parameterise: Dataset registry; type-aware escaping; streaming for large exports; BOM for Excel.
- evidence: erp.test.ts covers exports; the negative-number bug was found by this survey, not by a test

## clinicos / print-templates-thermal-a4  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Browser print templates (A4 letterhead and 80mm thermal)
- paths: frontend/src/pages/InvoiceDetail.jsx, frontend/src/pages/Encounter.jsx
- summary: window.print() with injected @page CSS: A4 with configurable top margin in cm for letterhead paper, or 80mm thermal slip; no PDF generator exists.
- interface: paperSize and topMargin state driving print CSS.
- external: 
- parameterise: Shared PrintFrame and template registry; add server-side PDF.
- evidence: Confirmed by grep (paperSize, topMargin, @page size 80mm); template code duplicated across two huge pages; prescriptions.pdf_url unused.

## clinicos / print-stylesheet-a4-thermal  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Print system: A4 and 80mm thermal with letterhead toggle
- paths: frontend/src/pages/Encounter.jsx, frontend/src/pages/InvoiceDetail.jsx, frontend/src/pages/Labs.jsx, frontend/src/index.css
- summary: Injected <style> switching @page between A4 and 80mm auto, paperSize state, letterhead toggle and top-margin cm offset for pre-printed stationery, a @media print block (.print-rx-container) in index.css, and print popup windows using Plus Jakarta Sans / Helvetica Neue / system-ui.
- interface: paperSize 'a4'/'thermal' state, injected style tag, window.print().
- external: 
- parameterise: usePrintLayout({sizes, letterhead, marginTop}) hook and <PrintSheet/> wrapper with shared print tokens.
- evidence: Read in Encounter.jsx and InvoiceDetail.jsx; implementations are duplicated and use different fonts.

## content-machine / template-svg-renderer-layers  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: SVG template renderer and layer editor
- paths: tools/lib_designs.py, tools/lib_layers.py, tools/lib_layers_ai.py, tools/design_templates.json, tools/fonts, tools/api_designs.py, tools/api_layers.py, tools/api_carousels.py, tools/lib_carousel.py
- summary: Brand-aware SVG/PNG design rendering through resvg_py with embedded fonts, a layered document model, Gemini separate-subjects and extract-text jobs, carousel assembly, and design QA (required-field, logo plate, logo blank). 5,434-line lib_designs. Overlaps the visual design lens.
- interface: render design from template plus brand tokens, layers model, preview and render rate limits (180/min and 30/min).
- external: resvg_py >=0.5.0, pillow, fonttools, brotli, fonts-noto-core
- parameterise: Template JSON schema, brand tokens, font set.
- evidence: Tests: test_design_formats, test_design_quality, test_design_remediation, test_design_required_field_qa, test_design_variant_rotation, test_layers_model, test_layers_api, test_layers_check, test_layers_ai, test_logo_blank, test_logo_plate, test_logo_placement, test_carousels. Gotchas: a text SVG lo…

## getfit / invoice-sheet-print  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Print-first invoice sheet
- paths: src/components/finance/InvoiceSheet.tsx, src/components/portal/PrintButton.tsx
- summary: Invoice laid out as a printable document: supplier and recipient GSTIN blocks, SAC code and rate, CGST/SGST versus IGST split rows. PrintButton is duplicated across finance, inventory, portal and staff.
- interface: 
- external: 
- parameterise: Tax fields and company block.
- evidence: 

## harness / report-studio-pdf-pptx-export  [platform]  reuse=3 maturity=4 coupling=high effort=L
- name: Report and deck studio (PDF, PPTX export)
- paths: server/report, server/report/studio, server/engine/reportStudio.ts, shared/pptx.ts, shared/deck.ts, shared/deckChecks.ts, shared/report.ts, shared/studio.ts
- summary: Deterministic report and deck builder with layouts, charts, fonts, QA checks and PPTX export (pptxgenjs 4.0.1) and PDF via the offscreen renderer; about 37k lines in server/report. Read only at the head level.
- interface: buildReport(spec) returning html and optional pptx.
- external: pptxgenjs 4.0.1, @resvg/resvg-wasm 2.6.2, fontkit 2.0.4
- parameterise: Domain-heavy; extract the layout and QA engine only. GOTCHAS: not read in depth.
- evidence: TESTS: tests/brain/report*.test.ts, deck.test.ts, studio*.test.ts (about 40 studio files), tests/runtime/report.test.ts, studio-api.test.ts, studio-oracle.test.ts, studio-html-oracle.test.ts.

## harness / share-card-canvas-kit  [experience]  reuse=3 maturity=4 coupling=medium effort=M
- name: Canvas share-card kit (1200x675)
- paths: src/features/share/, tests/pages/share.test.ts
- summary: Canvas-rendered shareable cards with fixed dark palette C and fonts F, chamfer frame, wordmark, segmented gauge and procedural skyline; renderers, card data builders and a ShareDialog.
- interface: kit.ts (C, F, helpers), renderers.ts, cardData.ts
- external: 
- parameterise: Read colours from tokens instead of the hand-copied C constant.
- evidence: tests/pages/share.test.ts

## mrko / shareable-proposal-links-with-tracking  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Public share links for documents with open tracking and accept/decline
- paths: agency-os/src/app/api/proposals/share/route.ts, agency-os/src/app/api/p/[token]/respond/route.ts, agency-os/src/app/api/track/open/[token]/route.ts, agency-os/src/app/(viewer)/p/[token]/page.tsx, agency-os/src/app/(viewer)/p/[token]/respond-buttons.tsx
- summary: Server-side JSON snapshot in proposal_shares keyed by a base64url(12 bytes) token; public server-rendered viewer; accepted/declined response with timestamp; tracking pixel; table created lazily.
- interface: POST /api/proposals/share {proposalId,payload}; GET ?proposalId/proposalIds; /p/[token]; POST /api/p/[token]/respond {response}; GET /api/track/open/[token].
- external: pg, nodemailer, table proposal_shares
- parameterise: Document type, expiry, branding from settings, view-log table, noindex, rate limit.
- evidence: Only reliable cross-device sharing path in the repo; pixel token vs proposal_id may mismatch; respond route has no rate limit.

## mrko / print-and-pdf-documents  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Printable document previews with client-side PDF export
- paths: agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/contracts/[id]/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/invoices/[id]/preview/page.tsx, agency-os/src/styles/globals.css
- summary: A4 portrait/landscape preview pages exported per child element with html2canvas (scale 2) and jsPDF (JPEG 0.95), plus @media print utilities.
- interface: Preview pages with export button; print CSS classes in globals.css.
- external: jspdf@4.2.1, html2canvas@1.4.1
- parameterise: Page size and margins, pagination, server-side PDF (headless Chromium).
- evidence: Raster output, client only; viewer variants of contract/invoice previews read the local store.

## mrko / printable-a4-documents  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: Printable A4 document templates
- paths: agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/invoices/[id]/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/contracts/[id]/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/reports/preview/page.tsx, agency-os/src/app/(dashboard)/dashboard/calendar/preview/page.tsx, agency-os/src/app/(viewer)/preview/invoices/[id]/page.tsx, agency-os/src/app/(viewer)/preview/contracts/[id]/page.tsx
- summary: Paper-white document pages with toolbar (copy link, portrait/landscape, download, send via WhatsApp), @media print @page A4 margin 0 plus .print-page, proposal deck (indigo to violet to purple cover with grid pattern, About, service pitches, investment summary with GST 18%), invoice (GSTIN, gradient rule, 'Tax Invoice', Bill To, items table, totals, gradient footer), contract and report templates.
- interface: 
- external: html2canvas 1.4.1, jspdf 4.2.1
- parameterise: Extract <DocumentPage/>, <DocToolbar/>, <DocHeader/>, <TotalsTable/> and a document token set (paper white, rule gradient, footer) that is separate from app theme; invoice and contract previews exist twice ((dashboard) and (viewer)) and differ.
- evidence: Production-style output (GST, GSTIN); no tests.

## mrko / pdf-export-html2canvas  [experience]  reuse=4 maturity=3 coupling=medium effort=S
- name: Client-side PDF export
- paths: agency-os/src/app/(dashboard)/dashboard/proposals/[id]/preview/page.tsx
- summary: Exports each .print-page child via html2canvas (scale 2) to a JPEG (quality .95) and stitches into jsPDF, portrait or landscape; window.print() as the alternative.
- interface: 
- external: html2canvas, jspdf
- parameterise: Lift into exportElementsToPdf(elements, {orientation, filename}); lazy-import the libraries; embed fonts (Montserrat may not load).
- evidence: Source-read.

## vep / pdf-letterhead-documents  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: PDF letterhead sheet: receipts, certificates, QR passport
- paths: apps/api/src/modules/erp/documents.ts, apps/api/src/modules/compass/pdf.ts
- summary: pdf-lib A4 template: institution name 20pt bold, subtitle grey, hairline rule, label/value rows (label x=50 grey, value x=240), strong rows 12pt bold, footer rule + small note + signatory line, width-measured paragraph wrapping for certificate text, QR (qrcode) embedded for the passport.
- interface: feeReceiptPdf(ctx, paymentId); certificatePdf(ctx, certificateId); exportPassportPdf(ctx, {credentialId, verifyBaseUrl})
- external: pdf-lib ^1.17, qrcode ^1.5, env INSTITUTION_NAME
- parameterise: Take brand colours, logo, fonts (embed a Unicode font for the rupee sign and Kannada) and layout rows as data.
- evidence: Tests in apps/api/test/erp-record.test.ts and features.test.ts.

## web-dashboard / a4-invoice-document-gst-upi  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: A4 tax-invoice HTML with UPI QR and Chromium footer
- paths: src/invoiceHtml.js, scripts/smoke-test.js
- summary: renderInvoiceHtml(view, agency, {upi, qrSvg, pdfHref, backHref, forPdf}) with draft/void/paid status banners, titles by type (Tax invoice, Bill of supply, Invoice), CGST/SGST/IGST lines, UPI QR block, 'computer-generated invoice' notice, @page A4 portrait, a 640px mobile table collapse and a pdfFooterTemplate ('Page x of y') plus pdfOptions.
- interface: renderInvoiceHtml(view, agency, opts), pdfOptions(view), pdfFooterTemplate(view)
- external: qrcode, puppeteer-core (via src/pdf.js)
- parameterise: Split jurisdiction fields (GST) from layout, share the A4 sheet kit with the report and proposal, embed Inter.
- evidence: 523 lines; exports renderInvoiceHtml, DOCUMENT_TITLES, COMPUTER_GENERATED, PDF_STYLES, pdfFooterTemplate, pdfOptions; shares an identical :root with the SEO report.

## web-dashboard / a4-proposal-deck-packer-and-typesetter  [experience]  reuse=3 maturity=4 coupling=high effort=L
- name: A4 proposal layout with mm-measured pagination and curly-quote typesetter
- paths: src/proposalHtml.js, scripts/proposal-fixtures.js
- summary: A4 portrait sheets with mm tokens (--s1..--s6 = 2/4/6/9/13/18mm, --slide-w 210mm, --pad-x 17mm, --measure 74ch), h1 34pt/800, eyebrow 8pt uppercase, gradient footer band, packSheets pagination against SHEET_CAPACITY_MM=253 and SECTION_GAP_MM=27, prose() curly-quote typesetter, escape(), safeHttpUrl and safeHttpLink.
- interface: exports escape, prose, safeHttpUrl, safeHttpLink, plus the proposal renderer
- external: puppeteer-core (via src/pdf.js)
- parameterise: Lift the packer, typesetter and mm tokens into a print-layout kit; keep agency-specific section content separate.
- evidence: 2,125 lines with fixtures. A stale header comment says '16:9 landscape deck' while the code is A4 portrait.

## web-dashboard / seo-monthly-report-html  [experience]  reuse=3 maturity=4 coupling=high effort=M
- name: A4 monthly SEO client report with static SVG position chart
- paths: src/seoReportHtml.js
- summary: renderSeoReportHtml with 24pt accent-deep title, 4-up headline figures, static SVG positionChart (dashed running month), keywordTable, authoritySection, workSection and commentary; summarise, headlineFigures and shortPath helpers; an overflow-wrap fix for pasted URLs in the work list.
- interface: renderSeoReportHtml, summarise, headlineFigures, shortPath
- external: puppeteer-core (via src/pdf.js)
- parameterise: Share the sheet, table and figure CSS with the invoice, make the chart a generic static-SVG line renderer.
- evidence: 1,339 lines; near-verbatim duplicated CSS with invoiceHtml.js.

## evntx / zip-writer-dependency-free  [platform]  reuse=3 maturity=3 coupling=low effort=S
- name: Minimal dependency-free ZIP writer
- paths: packages/core/src/privacy/zip.ts
- summary: About 100 lines using node:zlib only: PKWARE-compliant deflate or stored entries, UTF-8 names, duplicate-name guard, no ZIP64; used for tenant exports; suitable for a few hundred MB in memory.
- interface: buildZip(entries: {name, data, date?}[]): Uint8Array and readZip(bytes): {name, data}[] in packages/core/src/privacy/zip.ts.
- external: node:zlib
- parameterise: None; add streaming if exports grow.
- evidence: Used by privacy export; XLSX path has a separate zip timestamp normaliser for byte-determinism in integrations/accounting/export.ts.

## evntx / document-frame-viewer  [experience]  reuse=3 maturity=3 coupling=medium effort=S
- name: Sandboxed document frame and viewer
- paths: apps/web/src/app/(app)/estimates/_components/doc-frame.tsx, apps/web/src/components/document-viewer.tsx, apps/web/src/components/bill-paper.tsx
- summary: A4 820px iframe scaled to its column with CSP script-src none for previewing generated HTML documents, plus a bill viewer stand-in on paper colours (documented exception to the palette rule).
- interface: DocFrame({html}), DocumentViewer
- external: 
- parameterise: Page size and scale.
- evidence: Used in estimate share and portal; viewer lacks PDF.js overlays (DESIGN.md known gap).

## picasso / provenance-xmp-c2pa-disclosure  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Provenance embedding (XMP, EXIF, C2PA-shaped sidecar) and delivery gate
- paths: src/lib/provenance/embed.ts, src/lib/provenance/xmp.ts, src/lib/provenance/assertion.ts, src/lib/provenance/gate.ts, src/lib/provenance/disclosure.ts, src/lib/provenance/record.ts, src/lib/provenance/store.ts
- summary: Embeds XMP metadata (plus conditional EXIF) and a C2PA-shaped JSON sidecar in delivered assets, records provenance_records, and assertDeliverable blocks deliver, export or share without complete provenance ...
- interface: embedProvenance(request) -> EmbedResult, buildXmpPacket(record, sidecarRef), buildXmpDescription, checkDeliverable, assertDeliverable(assetId ...
- external: sharp ^0.33.5, provenance_records table
- parameterise: Metadata schema and disclosure copy.
- evidence: tests/unit/compliance/{embed,disclosure,provenance-gate,provenance-preservation,manifest}.test.ts.

## tcktng / qr-ticket-pass-and-wallets  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: QR ticket pass state machine and Apple/Google wallet passes
- paths: src/lib/ticket-pass.ts, src/lib/ticket-qr.ts, src/lib/wallets.ts, src/lib/wallet-assets.ts, src/app/api/tickets/[ticketId]/wallet/apple/route.ts, src/app/api/tickets/[ticketId]/wallet/google/route.ts, scripts/test-ticket-pass.ts
- summary: Pure pass-status function shared by the ticket card, full-screen door pass, offline copy and printable sheet; static unsigned TKT-<nanoid12> QR codes; Apple pkpass via passkit-generator and Google Wallet via a signed JWT.
- interface: ticket-pass.ts: PassStatusKey, PassTone, passStatus(input) returning {key,label,tone,showQr,note}. wallets.ts: one rule for whether wallet buttons show. wallet-assets.ts. Routes /api/tickets/[ticketId]/wallet/apple/google.
- external: passkit-generator 3.5.7, jose 6.2.3, qrcode 1.5.4, nanoid 5.1.11, APPLE_PASS_TYPE_ID, APPLE_TEAM_ID, APPLE_PASS_CERT, APPLE_PASS_KEY, APPLE_WWDR_CERT
- parameterise: Ticket nouns to a generic credential; QR payload could be signed (today it is a random unsigned code looked up server-side).
- evidence: Suites test-ticket-pass, test-checkin-flow, test-badges (more: platform.md)

## tcktng / og-image-and-certificate-render  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Server-rendered share images, badges, certificates and poster
- paths: src/lib/certificate-image.tsx, src/lib/certificates.ts, src/lib/badges.ts, src/lib/og-price.tsx, src/app/api/og/route.tsx, src/app/api/badges/[ticketId]/route.tsx, src/app/api/icon/route.tsx, src/app/api/organizer/events/[id]/poster/route.tsx, src/app/api/certificates/
- summary: Image generation through next/og routes for share cards, per-ticket badges, certificates and event posters, with jobs that issue badges and certificates after events.
- interface: Routes under /api/og, /api/badges/[ticketId], /api/icon, /api/organizer/events/[id]/poster, /api/certificates; jobs badges (10m) and certificates (15m). Files import next/og (grep-verified). Bodies were not read in detail.
- external: sharp 0.33.5
- parameterise: Fonts, templates and brand assets.
- evidence: Suites test-certificates, test-badges, test-share-images, test-hero-assets, test-brand.

## dd / csv-export-action  [experience]  reuse=4 maturity=2 coupling=low effort=S
- name: Client-side CSV export of the filtered set
- paths: exhibitors.html:565-592 (exportToCSV), exhibitors.html:100 (#btnExportCSV)
- summary: Builds header + rows with every cell double-quoted and quotes doubled, prefixes a UTF-8 BOM, creates a data:text/csv URI via encodeURI, clicks a temporary anchor; filename design_democracy_exhibitors_<hall>.csv; export reflects the current filters. Empty set shows alert('No exhibitors to export!').
- interface: exportToCSV()
- external: 
- parameterise: exportCsv({rows, columns, filename}) using Blob, injection-safe.
- evidence: Works for current data (no '#' characters). encodeURI leaves '#' unescaped, so any value containing '#' would truncate the file; Blob + URL.createObjectURL is the safe route. No formula-injection guard (=, +, -, @).

## edubuddy / verifiable-credential-qr  [platform]  reuse=3 maturity=1 coupling=medium effort=M
- name: Verifiable credential table and public verify route framing
- paths: src/db/schema/compliance.ts, src/lib/id.ts, next.config.ts
- summary: credentials(publicId unique, payloadHash, signature, keyId, algorithm hmac-sha256-v1, publicSummary, revokedAt, supersededBy, verifyCount), newPublicCode for QR payloads, and a /verify route framed SAMEORIGIN.
- interface: table credentials; newPublicCode(len).
- external: signing key (not configured)
- parameterise: Choose Ed25519 versus server-side verify; build the verify page showing validity only.
- evidence: Schema and header override only; no signer, verifier or /verify page. HMAC is symmetric, so third-party verification would need asymmetric keys or a server-side check page.
