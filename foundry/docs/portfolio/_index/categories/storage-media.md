# storage-media  (24 modules in 13 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## evntx / storage-signed-urls  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Storage abstraction with LocalDisk signed URLs and S3 SSE-KMS, plus document service
- paths: packages/integrations/src/storage/index.ts, packages/integrations/src/storage/types.ts, packages/integrations/src/storage/local-disk.ts, packages/integrations/src/storage/s3.ts
- summary: StorageProvider with a LocalDisk driver that issues HMAC-signed URLs and an S3 driver (SSE-KMS, presigned URLs); a core storage service keyed by tenant path and a documents service recording file metadata
- interface: integrations/storage/types.ts: StorageProvider, assertValidKey
- external: @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, env: STORAGE_DRIVER, env: STORAGE_LOCAL_ROOT
- parameterise: Key layout and tenant prefixing, URL TTL, allowed content types and size caps.
- evidence: Covered through providers.test.ts and e2e bill and document flows; docs/modules/integrations.md.

## isw / object-storage-uploads  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: S3-compatible object storage (R2 or S3) with hand-signed client and upload route
- paths: apps/web/lib/storage.ts, apps/web/lib/storage-s3.ts, apps/web/lib/uploads/upload-file.ts, apps/web/app/api/uploads, docs/runbook.md (File storage)
- summary: STORAGE_PROVIDER=dev/r2/s3. The S3-compatible client is hand-signed (checked against AWS published examples) so no SDK is needed at runtime. Keys are '<uuid>.<ext>' only; allowed types png, jpeg, webp and pdf; stored URL is the bucket or CDN public URL and the app never proxies media; the dev disk provider is refused on Railway; STORAGE_KEY_PREFIX separates environments; deleteObject reports deleted, nothing_to_delete or failed.
- interface: saveUpload({ buffer, mimeType }) -> { key, url, provider }, deleteStoredUpload(url) -> deleted / nothing_to_delete / failed, readDevUpload(key), resolveStorageProvider(env), resolveS3Config(provider, env), signAwsV4(input), putObject(...), publicObjectUrl(cfg, key), objectKeyFromPublicUrl; POST /api/uploads; GET /api/uploads/[key] serves dev files only.
- external: STORAGE_PROVIDER, STORAGE_KEY_PREFIX, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_UPLOADS_BUCKET, R2_ENDPOINT, R2_PUBLIC_BASE_URL, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_FORCE_PATH_STYLE, S3_PUBLIC_BASE_URL
- parameterise: Allowed mime list and size limits as config; add signed private URLs for non-public files.
- evidence: object-storage.spec.ts; runbook and launch-config document bucket CORS and public base URL.

## nitksaa / object-storage-adapter  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Object storage adapter (S3-compatible or local) with permission-checked file route
- paths: src/lib/storage/types.ts, src/lib/storage/driver.ts, src/lib/storage/keys.ts, src/lib/storage/drivers/s3.ts, src/lib/storage/drivers/local.ts, src/lib/storage/index.ts, src/app/api/files/[...key]/route.ts
- summary: StorageDriver {put, get, delete, exists, url, isConfigured}; S3 driver works with any endpoint (S3_ENDPOINT forces path style, presigned URL 15 min, private immutable cache control); local driver re-checks path containment and returns /api/files/<key>; assertSafeKey rejects absolute paths, backslashes, %, NUL, '..', dotfiles and bad charsets; the files route is deny-by-default (session with asset.view plus chapter ownership, or a submission-scoped token) and answers 404 not 403 so keys cannot be probed.
- interface: storage().put/get/delete/exists/url; storageStatus(); assertSafeKey, slugifyFilename, StorageKeyError, StorageNotFoundError.
- external: @aws-sdk/client-s3, @aws-sdk/s3-request-presigner, STORAGE_DRIVER, LOCAL_STORAGE_DIR, S3_BUCKET, S3_ENDPOINT, S3_REGION, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY
- parameterise: Container filesystem is ephemeral, use STORAGE_DRIVER=s3 in production. Replace findAsset() authorisation query for your own tables.
- evidence: tests/unit/assets (5 files), tests/unit/adapters.

## picasso / object-storage-drivers  [platform]  reuse=5 maturity=4 coupling=low effort=M
- name: Storage driver interface with local and fetch-only S3 (SigV4)
- paths: src/lib/storage/driver.ts, src/lib/storage/local.ts, src/lib/storage/s3.ts, src/lib/storage/sigv4.ts, src/lib/storage/keys.ts, src/lib/storage/errors.ts, src/lib/storage/index.ts, src/app/api/storage/[...key]/route.ts
- summary: StorageDriver (put, get, getStream, head, url, delete, list) with a local driver (objects/ and meta/ trees, sha256 etag) and an S3 driver using fetch and a hand-written SigV4 (about 166 lines ...
- interface: getStorage(), createStorage(kind), resetStorage(); StorageDriver {put, get, getStream, head, url, delete, list} with ObjectHead, StoredObject ...
- external: STORAGE_DRIVER (local/s3), STORAGE_LOCAL_DIR, S3_REGION, S3_BUCKET, S3_ENDPOINT
- parameterise: Key layout (tenant/brand segments) to your hierarchy; authorisation callback in the delivery route.
- evidence: tests/unit/platform/{sigv4,storage-local}.test.ts; tests/unit/security/share-object-access.test.ts.

## harness / results-folder-outbox-and-event-archive  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Results folder outbox and event archive
- paths: server/engine/outbox.ts, server/engine/files.ts, server/engine/artifacts.ts, server/engine/attachments.ts, server/engine/officeText.ts
- summary: Artifact and log file store: artifact bodies as files under <dataDir>/artifacts/<ws>/<id>.<ext>, size-capped append-buffered logs under logs/<ws>/<taskId>.log, attachments stored as attachments/<id>/<name> plus meta.json, and an outbox that also copies each delivered result into a user-chosen folder (OneDrive, Dropbox, Drive sync) without ever failing the job. officeText.ts reads text out of .docx/.xlsx/.pptx with a hand-rolled zip reader on node:zlib and hard caps.
- interface: files.ts: write/read artifact body, appendLog; outbox.ts: deliver(artifact); attachments.ts: store(upload) returning an Attachment; officeText(buffer, ext) returning bounded text or null.
- external: node:zlib, node:fs
- parameterise: Rename directory layout constants. GOTCHAS: log writes are buffered and capped so a long-lived workspace never grows unbounded; an outbox failure is reported once as an event and swallowed by design.
- evidence: TESTS: tests/runtime/results-folder.test.ts, attachments.test.ts, office-text.test.ts, thumbs-lifecycle.test.ts.

## nitksaa / image-upload-pipeline  [platform]  reuse=4 maturity=4 coupling=low effort=M
- name: Upload validation and image variant pipeline (sniffing, EXIF, WebP variants, zip)
- paths: src/lib/storage/images.ts, src/lib/assets/sniff.ts, src/lib/assets/upload.ts, src/lib/assets/variants.ts, src/lib/assets/exif.ts, src/lib/assets/zip.ts, src/lib/assets/search.ts, src/lib/assets/jobs.ts, src/lib/assets/shared.ts, src/app/api/assets/upload/, src/app/api/assets/download/
- summary: Magic-number sniffing (not extension or Content-Type), 15 MB cap, 80 megapixel decompression-bomb guard, sharp pipeline producing thumb 320 / medium 1024 / large 2048 WebP q82 with EXIF stripped on variants and the original kept byte-for-byte, HEIC detection with an actionable message, variants generated by a background job, zip download, trigram search over asset.search_text.
- interface: processImage, sniffFile, uploadAsset, generateVariants job 'asset-variants'.
- external: sharp ^0.33.5
- parameterise: Variant sizes and size caps are constants. sharp must stay in serverExternalPackages and the Docker image must include its native binary.
- evidence: tests/unit/assets (5 files).

## stridez / media-photo-hero-pipeline  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Responsive photo pipeline and graded hero with mandatory credit
- paths: src/components/media/photo.tsx, src/components/media/photo-hero.tsx, src/components/media/hero-scrim.module.css, src/lib/media/index.ts, src/lib/media/manifest.json, src/lib/media/clips.json, scripts/build-media.mjs, scripts/hero-contrast.mjs, tests/components/photo.test.tsx, tests/components/photo-hero.test.tsx, tests/components/hero-scrim.test.tsx, tests/media/place.test.ts
- summary: Build script produces AVIF and WebP renditions plus blur placeholders into a manifest; Photo renders a hand-rolled picture element with art-direction variants and a mandatory credit; PhotoHero adds a colour-graded scrim using non-theme-flipping values with a documented contrast table; hero-contrast composites pixels to verify text contrast over photos.
- interface: Photo({id,sizes,credit}), PhotoHero, manifest lookup, npm run media.
- external: sharp (imported by scripts/build-media.mjs, not declared in package.json, resolved transitively), ffmpeg-static ^5.3.0, AVIF and WebP output
- parameterise: Replace the manifest and the photo library; keep the credit-required rule; declare sharp explicitly when lifting, because the repo imports it without listing it in package.json.
- evidence: Four test files plus scripts/hero-contrast.mjs (D17).

## tcktng / cloudinary-image-upload  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Authenticated, capped, byte-sniffed image upload to Cloudinary
- paths: src/app/api/upload/route.ts, src/lib/image-sniff.ts, src/lib/image-hosts.ts, src/components/SmartImage.tsx, scripts/test-upload-body-cap.ts, scripts/test-claim-upload-resend.ts
- summary: Upload route requiring a signed-in user, rate limited per IP (20 per minute), body read through a capped reader to 10 MB, image type decided by magic bytes, then stored on Cloudinary; host allowlist feeds Next image remotePatterns.
- interface: POST /api/upload (requireUser, rateLimit, readBodyCapped, sniffImageType). image-hosts.ts: OPTIMIZABLE_IMAGE_HOSTS, canOptimizeImage(src).
- external: cloudinary 2.10.0, CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET
- parameterise: Provider (S3/R2 behind the same interface), size cap, allowed types.
- evidence: Suites test-upload-body-cap, test-claim-upload-resend.

## assetbot / download-file-utils-and-size-routing  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Download helpers and size-based delivery routing
- paths: assetbot.py, /home/user/nikhil-furtado/oc/assetbot.py
- summary: Small utilities plus the delivery decision. _extract_filename parses Content-Disposition (filename= and filename*=UTF-8'') with a Content-Type to extension fallback (.jpe becomes .jpg, default .zip); _extract_page_title strips ' - Envato Elements' and Freepik suffixes from <title>; _stream_to_file writes 64 KiB chunks. handle_message then routes by size: at or under 50 MiB reply_document, over it upload to Drive and send the link, over it with no Drive print the local path. The oc variant adds a streaming hard cap MAX_FILE_MB (default 500) and deletes the temp file after sending.
- interface: _extract_filename(resp, fallback) -> str; _extract_page_title(html) -> str / None; _stream_to_file(resp, path); TG_MAX_BYTES = 50*1024*1024; branch at assetbot.py 525-555. oc: envato_download(url, cookies_path, max_mb) streams with a running total and raises when total > limit.
- external: requests, MAX_FILE_MB (oc env var name)
- parameterise: Introduce a delivery chain (telegram -> drive -> local) with a common DeliveryResult; sanitise filenames; enforce a size cap while streaming (as oc does) and check the Content-Length header first so a 2 GB file is rejected before download; always delete the local file in a finally block; percent-decode RFC 5987 filenames; make the limit an env var.
- evidence: Exercised by every download in the deployed bot; the three-way size branch is documented in /status text ('Google Drive fallback (>50MB)'); no tests.

## assetbot / gdrive-shared-drive-resumable-uploader  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Google Drive Shared Drive resumable uploader (service account, link sharing)
- paths: gdrive.py
- summary: GoogleDriveUploader(key_path, folder_id).upload(path) -> webViewLink. Uses a service account via google-auth and plain requests (no google-api-python-client): opens a resumable session, PUTs 8 MiB chunks with Content-Range until 200/201, grants anyone-with-link reader permission, then reads webViewLink. Every call passes supportsAllDrives=true. Documents precisely why a Shared Drive is mandatory.
- interface: GoogleDriveUploader(key_path: str, folder_id: str); .upload(file_path: Path) -> str. Constants: SCOPES=['https://www.googleapis.com/auth/drive'], UPLOAD_URL='https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&supportsAllDrives=true', CHUNK_SIZE=8*1024*1024. Steps: POST metadata {name, parents:[folder_id]} -> Location header; PUT chunks (308 continue); POST /files/{id}/permissio…
- external: google-auth>=2.35 (unpinned), requests, GDRIVE_SERVICE_ACCOUNT_JSON, GDRIVE_FOLDER_ID (a Shared Drive ID), Drive v3 REST and upload API
- parameterise: Per-chat or per-date subfolders; env switch for public link vs domain-restricted vs private; return the file ID as well so callers can delete or audit; retry with backoff and resume via a 'Content-Range: bytes */N' status query; configurable chunk size; make the link message state the retention window; optionally add a download-from-Drive counterpart.
- evidence: Docstring states the quota and supportsAllDrives behaviour was verified empirically against the live API; deployed behind the >50 MB branch; no tests.

## content-machine / image-generation-and-qa  [platform]  reuse=3 maturity=4 coupling=medium effort=M
- name: Image generation providers with vision QA and cost counting
- paths: tools/lib_codex_images.py, tools/lib_gemini_images.py, tools/lib_image_qa.py, tools/lib_higgsfield.py, tools/lib_pictures.py, tools/lib_media_rules.py, tools/lib_assets.py, tools/api_pictures.py, tools/api_assets.py
- summary: Image generation through the Codex CLI (subscription device auth, codex-auth symlinked into the volume), Gemini images and Higgsfield, a vision QA pass with automatic remake, per-platform media rules, and an asset library; costs are written to llm_usage.
- interface: generate image functions returning bytes plus cost; image_qa verdict; media rule checks before a send.
- external: env: CODEX_IMAGE_WORKSPACE_DIR, GEMINI_API_KEY, IMAGE_QA, IMAGE_API_KEYS, GENERATED_MEDIA_DIR, Codex CLI binary
- parameterise: Provider list; QA rubric; storage path.
- evidence: Tests: test_codex_images, test_gemini_images, test_image_qa, test_media_rules, test_assets, test_picture_costs, test_higgsfield_visual_prompt, test_media_cleanup. Gotchas: silent auto-remake doubled real cost versus the UI figure; the Codex dependency relies on an unpinned installer; docstring-leve…

## expenseflow / telegram-receipt-proxy  [platform]  reuse=4 maturity=3 coupling=low effort=S
- name: Telegram file_id receipt storage and token-safe image proxy
- paths: app.py, dashboard/index.html, bot/handlers/webapp_handler.py
- summary: Stores only the Telegram photo file_id (no disk, no bucket) and serves images through GET /api/receipt/{file_id}, which downloads bytes with the bot and returns them so the bot token never reaches the browser; returns a fallback SVG on any failure and a dashboard modal previews them.
- interface: GET /api/receipt/{file_id} -> image/jpeg or image/svg+xml fallback; photo[-1].file_id capture; viewReceipt/closeReceipt modal. app.py lines 450-475; dashboard lines 780-786, 1185-1195; webapp_handler.py lines 62-80.
- external: python-telegram-bot get_file/download_to_memory, env: TELEGRAM_BOT_TOKEN
- parameterise: Storage backend interface (Telegram, S3, R2); HMAC-signed short-lived URLs instead of an open route; content-type detection and PDF support; cache headers; size cap.
- evidence: Author documented the token-leak bug and fix (findings.md lines 20-22; progress.md line 8); HEAD commit adds the fallback SVG; no tests; endpoint is unauthenticated.

## harness / image-analysis-toolkit  [experience]  reuse=3 maturity=4 coupling=low effort=S
- name: Image analysis (OKLab palette, dhash, ThumbHash)
- paths: shared/imageAnalysis.ts, shared/vendor/thumbhash.ts
- summary: k-means palette in OKLab, perceptual dhash, ThumbHash placeholders and pixel utilities used by brand analysis and gallery.
- interface: palette, dhash, thumbhash encode/decode
- external: 
- parameterise: None needed.
- evidence: used by useBrandAnalysis and gallery visuals; tests/pages/gallery-visuals.test.ts

## nitksaa / multi-photo-upload-public  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Public multi-photo upload
- paths: src/components/public/photo-upload.tsx, src/components/queue/submission-images.tsx
- summary: Single large choose-photos button (no drop zone), object-URL previews, per-file status (uploading, done, failed), 90s timeout, max 10, and a failure does not fail the submission.
- interface: 
- external: 
- parameterise: 
- evidence: 

## planet-group / media-harvester-attribution-manifest  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Licensed photo harvester with magic-byte validation and attribution manifest
- paths: tools/media.mjs, cities/<id>/media-manifest.json
- summary: Finds and localises photography for guides, registry entries, hubs, dishes and events. Per asset the order is Wikidata P18 image (when the entity has a wikidata id), then Unsplash search (UNSPLASH_ACCESS_KEY), then Pexels (PEXELS_API_KEY), then Wikimedia Commons search (min width 500; BAD_TITLE_RE rejects map/flag/logo/seal/emblem). Downloads are validated by magic bytes (JPEG, PNG, WebP, AVIF ftyp) with a 2 KB floor, saved under public/images/<kind>/<slug>.<ext>, written back as image plus photoCredit, and logged in media-manifest.json (source, author, license, sourceUrl, credit string, fetc…
- interface: node tools/media.mjs <cityId> [--force] [--events-only] [--dry-run]; manifest item {localPath, source, title, author, license, sourceUrl, credit, fetchedAt}.
- external: gray-matter, env:UNSPLASH_ACCESS_KEY, env:PEXELS_API_KEY (neither is listed in .env.example), Wikidata, Wikimedia Commons APIs
- parameterise: Per-tenant query-hint config; pluggable providers; object storage (S3/R2) instead of git; image resizing and AVIF conversion; an attribution renderer component.
- evidence: Manifests committed for six tenants (goa has 91 items); CI runs --events-only daily. Tests: none

## planet-group / media-library-admin-api  [platform]  reuse=4 maturity=3 coupling=medium effort=M
- name: Admin media endpoints: upload, remote import, Commons search, delete, logo upload
- paths: apps/dashboard/src/app/api/cities/[id]/media/route.ts, apps/dashboard/src/app/api/cities/[id]/logo/route.ts, apps/dashboard/src/components/cms/MediaLibraryTab.tsx
- summary: GET lists assets merged with manifest attribution; GET ?file= streams an image only from public/images (containment check); GET ?search= runs a live Wikimedia Commons search (9 s abort); POST multipart upload (5 MB cap, folder allow-list guides/registries/hubs/dishes/events/general, magic-byte type detection including an <svg sniff, slugified name plus a 4-digit time suffix); POST JSON {importUrl} imports a remote image with attribution; DELETE with path guard. The logo route accepts svg or png up to 1 MB and updates city.json brand.logoUrl. Gotchas: importUrl fetches any http(s) URL server-s…
- interface: GET/POST/DELETE /api/cities/{id}/media; POST /api/cities/{id}/logo (multipart field 'logo').
- external: node:fs, Wikimedia Commons API
- parameterise: Storage driver (S3/R2/local); SSRF guard; SVG sanitiser (DOMPurify or svgo); dimension and size limits; per-tenant quota; CDN URLs.
- evidence: Used by the production dashboard (media tab). Tests: none

## planet-group / media-library-manager  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Media library grid with upload and external search import
- paths: apps/dashboard/src/components/cms/MediaLibraryTab.tsx, apps/dashboard/src/app/globals.css
- summary: Upload with folder select, Wikimedia Commons search with author/licence and Import, thumbnail grid with path, size, credit, Copy Path and Delete.
- interface: GET/POST/DELETE /api/cities/:id/media
- external: Wikimedia Commons API
- parameterise: Generic asset manager: drag-drop, bulk delete, usage tracking, alt-text field (missing today).
- evidence: Attribution captured to media-manifest.json and shown on site as 'Photo: X (CC BY) via Wikimedia Commons'.

## content-machine / cm-asset-library-grid  [experience]  reuse=3 maturity=3 coupling=medium effort=M
- name: Image library grid with alt-text nudge
- paths: dashboard/src/pages/brands/AssetLibrary.jsx, dashboard/src/styles/postiz.css, dashboard/src/styles/pages.css
- summary: Thumbnail grid with kind filter and search, 'Needs a description' and 'Logo looks blank' badges, picker mode, and the rule that alt text is the only reference an image model receives; plus a video dropzone style.
- interface: 
- external: 
- parameterise: Asset kinds, upload endpoint.
- evidence: First 60 lines of 318 read.

## nitksaa / asset-library-grid-upload  [experience]  reuse=3 maturity=3 coupling=high effort=L
- name: Asset library grid, upload dialog and detail panel
- paths: src/components/assets/asset-grid.tsx, src/components/assets/upload-dialog.tsx, src/components/assets/detail-panel.tsx, src/lib/assets/shared.ts
- summary: Lazy-thumbnail grid with selection, upload dialog and detail panel; follows the sibling shared.ts rule so client components never import lib barrels.
- interface: 
- external: 
- parameterise: 
- evidence: 

## picasso / image-finishing-chain  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Recorded image finishing chain with measured digests
- paths: src/lib/finishing/chain.ts, src/lib/finishing/image.ts, src/lib/finishing/profiles.ts, src/lib/finishing/ceiling.ts, src/lib/finishing/preservation.ts, src/lib/finishing/steps/
- summary: A recorded processing chain (upscale, background removal, canvas expand, colour space, crop, composite, transcode) where every step records its input and output digest measured from the bytes ...
- interface: applyChain(options), extendChain(...); profiles.ts, ceiling.ts, preservation.ts, steps/.
- external: sharp ^0.33.5
- parameterise: Step set and profiles.
- evidence: tests/unit/compliance/finishing-chain.test.ts.

## stridez / asset-pipeline-scripts  [platform]  reuse=3 maturity=3 coupling=medium effort=M
- name: Font subsetting, media build and screenshot scripts
- paths: scripts/build-fonts.mjs, scripts/check-font-features.mjs, scripts/build-media.mjs, scripts/screenshot.mjs, src/lib/media, public/media
- summary: build-fonts subsets self-hosted fonts via pyftsubset and brotli, check-font-features asserts the OpenType features survived, build-media downloads Wikimedia Commons clips, re-encodes AVIF and WebP and writes an attribution manifest, screenshot captures pages for the visual review.
- interface: npm run fonts, fonts:check, media; node scripts/screenshot.mjs.
- external: sharp (imported but NOT in package.json), ffmpeg-static, fonttools pyftsubset and brotli on PATH, env: none
- parameterise: Declare sharp as a dependency; make the font list and media source config; check the frames of each clip, not just the description (D25).
- evidence: tests/media (1 file).

## legalflow / local-file-upload-store  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Case document upload/download (local disk, S3 planned)
- paths: main.py (upload_document L489-522, download_document L525-534, delete_document L537-547), models.py (Document L81-94), static/app.js (renderTab documents L439-453, openUploadDocModal L654-682), architecture/case_management.md ('Data Storage Invariants', 'Fallback & Mock Integrations')
- summary: Multipart upload with extension allow-list {pdf, doc, docx, jpg, jpeg, png, xlsx, xls}; files stored at uploads/{case_id}/{uuid8}_{filename}; metadata row (doc_type, description, uploaded_by, is_shared_with_lawyer); authenticated download via FileResponse; soft delete leaves the file. Planned cloud key scheme cases/{case_id}/{doc_id}_{filename} was never built even though boto3 is installed. Gotchas: Client filename is embedded in the disk path unsanitised (path-traversal risk; verify before trusting). No size limit (whole file read into memory), no MIME sniffing, extension-only check; case e…
- interface: POST /api/cases/{case_id}/documents (multipart: file, doc_type, description, is_shared_with_lawyer); GET /api/documents/{doc_id}/download; DELETE /api/documents/{doc_id}
- external: env (unused): AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, AWS_S3_BUCKET, AWS_REGION, python-multipart, boto3 (unused)
- parameterise: StorageBackend interface (local, S3, R2) with key scheme; size and MIME allow-list; filename sanitising; short-lived signed download URLs; virus-scan hook.
- evidence: Used in local dev; S3 mock rule documented; no tests.

## edubuddy / document-vault-expiry-alerts  [platform]  reuse=4 maturity=1 coupling=low effort=M
- name: Document vault with expiry alerts
- paths: src/db/schema/core.ts, src/db/schema/compliance.ts
- summary: documents(ownerType, ownerId, kind, storageKey, expiresOn, verifiedBy) and compliance_alerts(subjectType, subjectId, thresholdDays, ownerUserId, sentAt, acknowledgedAt) unique per threshold.
- interface: tables documents, compliance_alerts.
- external: object storage (not implemented)
- parameterise: S3 or R2 adapter, scheduler, bigint size.
- evidence: Schema only; no storage adapter and no alert scheduler. sizeBytes is a 32-bit integer.

## picasso / video-assembly-renderer  [platform]  reuse=2 maturity=2 coupling=high effort=L
- name: Resumable video assembly with storyboard driver
- paths: src/lib/video/, src/lib/video/assembly/
- summary: Shot list, generative orchestration and an assembly render with resumable per-shot segments. LocalStoryboardDriver is real (sharp plus optional ffmpeg) ...
- interface: LocalStoryboardDriver, RemotionLambdaDriver (stub), REMOTION_ENV, applyMove, renderPlate, wrapMeasured, RenderManifest/SegmentRecord (resume.ts) ...
- external: sharp, ffmpeg (optional, via railpack aptPackages or FFMPEG), MODULE_VIDEO_ASSEMBLY, MODULE_VIDEO_GENERATIVE
- parameterise: Driver port is reusable; compositions are domain-specific.
- evidence: tests/unit/media/{generative,render,shotlist,voice-captions,script,safe-regions,typography}.test.ts.
