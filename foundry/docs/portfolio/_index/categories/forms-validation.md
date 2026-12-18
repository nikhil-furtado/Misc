# forms-validation  (71 modules in 22 repos)

Each entry: repo / module id, scores, source paths, summary, interface, external deps, what to parameterise.

## getfit / form-controls  [experience]  reuse=5 maturity=5 coupling=low effort=M
- name: Field system: Field, Input, SearchField, Textarea, Select, MoneyInput, Switch, Checkbox
- paths: src/ui/Field.tsx
- summary: A Field wrapper supplies a FieldStatus context so child controls get aria-invalid, aria-required and aria-describedby automatically; 16px inputs on touch to stop iOS zoom; MoneyInput takes rupees and emits paise; Switch and Checkbox are 44px targets.
- interface: <Field label hint error required><Input/></Field>, <MoneyInput onChange(paise)>, <Switch>, <Checkbox>, <SearchField>
- external: 
- parameterise: MoneyInput is INR/paise specific; generalise to currency and minor-unit digits.
- evidence: Sign-in, enrolment wizard, plan drawer, POS and settings all consume it; axe passes on every route.

## isw / site-form-kit  [experience]  reuse=5 maturity=5 coupling=low effort=S
- name: Public form kit (Field, inputCls, Honeypot, idempotency, SubmitButton, Sent/Offline panels)
- paths: apps/site/src/components/ui/form-bits.tsx, apps/site/src/components/forms/form-parts.tsx, apps/site/src/lib/form-state.ts, apps/site/src/components/contact/contact-form.tsx
- summary: Server-action forms built for hostile and flaky conditions: Field wires aria-invalid and aria-describedby, inputs are min-h-12 with 16px text (no iOS zoom), a honeypot field isw_leave_empty, idempotency key from crypto.randomUUID, useFormStatus SubmitButton, FormAlert, SentPanel, OfflinePanel when the backend is down, AgreeBox for consent.
- interface: <Field/>, inputCls, <Honeypot/> (HONEYPOT_FIELD), useIdempotencyKey(state), <SubmitButton ready idle busy/>, <FormAlert/>, <SentPanel/>, <OfflinePanel/>, <AgreeBox/>, IDLE form state
- external: react useFormStatus, Next server actions
- parameterise: Copy strings and the action signature.
- evidence: a11y.spec.ts audits each form with errors visible; contact-form.spec.ts, writes.spec.ts, applications.spec.ts.

## cohost / password-field-patterns  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Password field, strength meter and form error conventions
- paths: app/(auth)/signup/page.tsx, app/(auth)/login/page.tsx, lib/host-input/response-error.ts
- summary: Eye/EyeOff toggle with aria-pressed, 3-bar PasswordStrength (length-only scoring), autoComplete and inputMode attributes, role=alert error blocks, and responseErrorMessage() that shows the server's own sentence, a fixed session-ended message for 401, and a fallback otherwise.
- interface: responseErrorMessage(res, fallback): Promise<string>; NETWORK_ERROR_MESSAGE; SESSION_ENDED_MESSAGE
- external: 
- parameterise: Strength rules; extract <PasswordInput> and <FormError> components.
- evidence: response-error.ts is import-free and tested via misc-forms-feedback.test.ts; counts: role=alert 70, aria-invalid 13, autoComplete 23, inputMode 9.

## evntx / form-kit-rhf-zod  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Form kit (React Hook Form + Zod)
- paths: packages/ui/src/components/form.tsx, packages/ui/src/components/label.tsx, packages/ui/src/components/input.tsx, packages/ui/src/components/validation-list.tsx, packages/ui/src/lib/validation.ts, apps/web/src/components/save-bar.tsx
- summary: Form, FormField, FormItem, FormLabel (marks optional), FormControl, FormMessage with a diamond glyph, a ValidationList distinguishing blocking issues from warnings that need a reason, and a sticky unsaved-changes SaveBar.
- interface: Form, FormField({control,name,render}), FormMessage, ValidationList({items}), SaveBar
- external: react-hook-form, @hookform/resolvers, zod 4
- parameterise: None for the kit; schemas are app-specific.
- evidence: Used by most forms; login forms bypass FormMessage (inconsistency); web/lib/schemas.ts holds 482 lines of zod schemas.

## gmblr / large-target-form-field  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Large-target form field (label, 56px input/select, 16px minimum font)
- paths: src/styles.css:1300-1340, src/styles.css:1359-1376, src/styles.css:1144-1160, src/App.tsx:1263-1359, src/App.tsx:1416-1446, src/research.css:532-560, src/research.css:622-630, src/research.css:716-724
- summary: Label-above-control pattern: 56px-tall inputs and selects, font-size max(1rem,16px) so iOS never zooms, 22px checkbox with accent-color, preset amount chips (auto-fit grid, 54px, selected state), aria-invalid plus aria-describedby to a help/reason line, type=number with onWheel blur, inputMode and autocapitalize/autocorrect/spellcheck switched per field.
- interface: .field > input/select; .field-help; .amount-presets button.selected; .confirm-row
- external: 
- parameterise: Wrap in <Field label help error/>; token the border colour (demo uses #cdd5c5 at 1.5:1; use --control-border #767f78); add error icon + text.
- evidence: scripts/verify-browser.mjs MEASURE flags text under 12px, inputs under 16px, overflow, wrong lang and advice vocabulary on every viewport; the 44px target assertion (lines 301-305) runs only for non-desktop viewports (390 and 320).

## gmblr / blocked-action-with-stated-reason  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Disabled-with-reason action pattern
- paths: src/App.tsx:407-426, src/App.tsx:1323-1359, src/App.tsx:1451-1498, src/styles.css:74-78, src/styles.css:1319-1322, src/styles.css:1354-1358
- summary: A primary button that cannot act stays focusable (aria-disabled, never the disabled attribute), is tied by aria-describedby to a visible sentence that says exactly why and what to do next (e.g. 'Tick the box above to confirm you checked the sample details.'), and the click handler no-ops. The same sentence is the error colour when the state is blocking (#8b3a1c).
- interface: reason string -> <p id> + aria-describedby + aria-disabled
- external: 
- parameterise: Extract <ReasonButton reason={string/null}/>; supply a ruleset hook that returns the first failing reason in priority order (as quoteReason does).
- evidence: Pattern appears on quote and plan screens; PRD requires 'Unsupported planning is disabled with a reason'; exercised by browser suite section 2.

## harness / typed-api-contract-and-client  [platform]  reuse=4 maturity=5 coupling=medium effort=M
- name: Typed route table shared by server and client with zod validation
- paths: shared/api.ts, server/schemas.ts, server/control/schemas.ts, src/lib/api.ts, shared/domain.ts
- summary: shared/api.ts (1,710 lines) holds a ROUTES table and request and response types used by both the Express server and the React client; server/schemas.ts validates every body with zod; shared/domain.ts (3,147 lines, 163 exported types) is the vocabulary.
- interface: ROUTES map from route id to method, path, schema; typed fetch wrapper in src/lib/api.ts.
- external: zod 3.25.76
- parameterise: Keep the pattern, replace the route set. GOTCHAS: one file imports zod/v4 while the rest use zod 3.
- evidence: TESTS: tests/foundation/api.test.ts, tests/runtime/api-contract.test.ts, http.test.ts.

## harness / ui-form-fields  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Form field primitives
- paths: src/components/ui/Field.tsx
- summary: Field wrapper (label, hint, error with role=alert, aria-invalid, aria-describedby), Input, auto-sizing TextArea, NumberField stepper (Shift x10, PageUp/PageDown), DateTimeField (ISO in and out, showRelative).
- interface: Field, Input, TextArea, NumberField, DateTimeField
- external: 
- parameterise: Pair with a schema validator (zod is already a dependency) for field-level error plumbing.
- evidence: used in WatchFolderDialog, JobHeader, brand ImagerySection and ColourPopover, ShareDialog and ReportView; styleguide demos

## isw / user-facing-server-action-errors  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: withUserFacingErrors and the lint rule that enforces it
- paths: packages/ui/src/lib/errors.ts, apps/web/lib/errors.ts, apps/web/lib/prisma-errors.ts, apps/web/eslint.config.mjs, packages/ui/eslint.config.mjs
- summary: Next.js redacts thrown server-action messages in production. withUserFacingErrors copies display-safe messages into err.digest (prefix 'isw-msg:' plus base64url) and getErrorMessage/describeError read them back and sanitise zod and Prisma errors for people. An ESLint no-restricted-syntax rule makes every 'use server' export wrapped.
- interface: withUserFacingErrors(action), getErrorMessage(err), describeError(err), UnauthorizedError.
- external: next, zod, @prisma/client error types
- parameterise: Ship as a tiny Foundry package plus a shareable ESLint config.
- evidence: Enforced by the lint step in CI and verify-all.sh; no e2e spec catches a missing wrapper because next dev does not redact, which is why the lint rule exists.

## isw / error-humaniser  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: User-facing error humaniser (lib/errors)
- paths: packages/ui/src/lib/errors.ts
- summary: describeError/getErrorMessage turn zod issues, Prisma errors and unknown throws into one plain sentence with humanised field names; withUserFacingErrors places the display-safe message in the error digest so it survives Next.js production redaction.
- interface: describeError(err), getErrorMessage(err, fallback), withUserFacingErrors(action); exported at @isw/ui/errors
- external: zod
- parameterise: Field-name dictionary.
- evidence: 204 lines; exported as @isw/ui/errors; strips JSON and Prisma dumps.

## nitksaa / action-result-withaction  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Server action result contract and withAction wrapper
- paths: src/server/actions/types.ts, src/lib/utils.ts
- summary: ActionResult<T> = {ok:true,data} / {ok:false,error,field?}; withAction(body) converts AuthError and zod errors into field-level results, logs unexpected errors with a reference code and never sends a stack to the browser, and re-throws NEXT_REDIRECT and NEXT_NOT_FOUND control flow. Convention: every action starts with requirePermission then zod .parse; parse booleans strictly (z.coerce.boolean treats 'false' as true).
- interface: ok(), fail(), ActionError, fromAuthError, toActionResult, withAction.
- external: 
- parameterise: None needed beyond error-copy tone.
- evidence: tests/e2e/security/server-actions.spec.ts; used by all of src/server/actions (10 files).

## nitksaa / ui-field-and-inputs  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Field, Input, Textarea, Label, Checkbox, NativeSelect
- paths: src/components/ui/field.tsx, src/components/ui/input.tsx, src/components/ui/label.tsx, src/components/ui/checkbox.tsx, src/components/ui/select.tsx
- summary: Accessible form kit: Field wires label, hint, error (role=alert with a warning glyph) and required to aria-describedby through useFieldProps; Input h-9 and Textarea min-h-24 take an invalid prop mapped to aria-invalid; NativeSelect h-11 text-base is the select actually used (83 uses). Radix Checkbox exists but native checkboxes are used 15 times versus 1.
- interface: <Field id label hint error required>{(props)=>...}</Field>, useFieldProps(), <Input invalid/>, <NativeSelect/>
- external: @radix-ui/react-checkbox, @radix-ui/react-label
- parameterise: Decide one checkbox and one select implementation; raw <input> (45) and <button> (15) still bypass the kit.
- evidence: Field 50 uses, NativeSelect 83 uses, Textarea 21 uses; axe-clean on internal screens after D21

## nitksaa / use-action-and-actionresult  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: ActionResult contract and useAction hook
- paths: src/server/actions/types.ts, src/components/queue/use-action.ts, src/components/campaigns/use-action.ts, src/components/batches/use-action.ts, src/components/enrichment/use-action.ts, src/components/merge-review/use-action.ts, src/components/settings/use-action.ts
- summary: ActionResult<T> = {ok:true,data} / {ok:false,error,field?}; useAction() returns pending, failure, notice, run, refuse, reset plus fieldError and formError helpers so server actions, optimistic refusals and field flagging share one shape. Copied into six feature folders. Pessimistic useTransition then router.refresh(); no useOptimistic.
- interface: type ActionResult<T>; useAction() -> {pending, failure, notice, run, refuse, reset, fieldError, formError}
- external: 
- parameterise: Extract one hook and add an optional optimistic mode.
- evidence: 6 identical copies in production use

## nitksaa / public-form-no-js-server-action  [experience]  reuse=5 maturity=4 coupling=medium effort=M
- name: Server-action form that works without JavaScript
- paths: src/components/public/submission-form.tsx, src/components/public/info-request-form.tsx, src/app/(public)/submit/page.tsx
- summary: useActionState form with noValidate, client validation that mirrors server wording, uncontrolled fields that adopt pre-hydration DOM values, echo of typed values after a refusal, scroll and focus to the first error with auto-open of the Add more detail details block, a native 44px consent checkbox, six visible fields and a token-prefill block ('You are sending this as'). 541 lines.
- interface: <SubmissionForm action initial prefill/>
- external: 
- parameterise: Field definitions and wording come from a schema; keep the hydration-adoption and echo logic.
- evidence: tests/unit/public/form.test.tsx, tests/e2e/public/submit.spec.ts, tests/a11y/keyboard.spec.ts; screenshot 01

## nitksaa / public-field-set-large-type  [experience]  reuse=4 maturity=5 coupling=low effort=S
- name: Large-type public field set
- paths: src/components/public/field.tsx, src/components/public/styles.ts
- summary: PublicField (18px semibold label, '(optional)' in words instead of a red asterisk, hint, error with TriangleAlert), PublicInput h-12 rounded-lg, PublicTextarea, PublicSelect native, with a context hook usePublicFieldProps. 69 uses.
- interface: <PublicField label hint error optional><PublicInput/></PublicField>
- external: 
- parameterise: 
- evidence: smallest measured target 249x51 px

## picasso / form-controls-kit  [experience]  reuse=5 maturity=4 coupling=low effort=M
- name: Form controls kit
- paths: src/components/ui/field.tsx, src/components/ui/input.tsx, src/components/ui/textarea.tsx, src/components/ui/number-input.tsx, src/components/ui/slider.tsx, src/components/ui/switch.tsx, src/components/ui/checkbox.tsx, src/components/ui/radio-group.tsx, src/components/ui/select.tsx, src/components/ui/select-option.ts, src/components/ui/combobox.tsx, src/components/ui/search-input.tsx, src/components/ui/segmented-control.tsx, src/components/ui/toggle-group.tsx, src/components/ui/color-input.tsx
- summary: Consistent field chrome (sm/md/lg, invalid, mono) over Input, autogrowing Textarea, NumberInput with steppers, Slider with mono readout, Switch, Checkbox and RadioCard, composed Select that delegates to a cmdk Combobox when searchable, SearchInput that clears on Esc, SegmentedControl, ToggleGroup and ColorInput with a live contrast readout. Field is a render-prop that wires aria-describedby.
- interface: <Field label hint error required>{({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} />}</Field>, Input, Textarea(minRows,maxRows), NumberInput, Slider, Switch, Checkbox, CheckboxField, RadioGroup, RadioCard, Select(searchable), Combobox, SearchInput, SegmentedControl, ToggleGroup, ColorInput
- external: @radix-ui/react-select, @radix-ui/react-checkbox, @radix-ui/react-radio-group, @radix-ui/react-switch, @radix-ui/react-slider, @radix-ui/react-toggle-group, @radix-ui/react-label, cmdk
- parameterise: Add a form-library binding (zod is present, react-hook-form is not), a date picker and a multi-select tag input.
- evidence: select-option 4 tests; field-variants covered by variants tests; used across brand-profile, settings and brief forms.

## stridez / api-http-helpers  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Route-handler helpers: JSON envelope, zod body and query parsing, same-origin, client IP
- paths: src/lib/accounts/http.ts, src/lib/content/http.ts, src/lib/search/http.ts, src/app/api/ops/_shared.ts
- summary: jsonOk and jsonError with private no-store headers and no 500 detail, readJson (JSON content-type required, 64 KB cap, zod) and readQuery, assertSameOrigin on the Origin header, clientIp, a limit() wrapper over the rate limiter, cookie helpers withSession and withClearedSession, shared email, password and id zod schemas. The ops variant adds withOps, opsJson and opsError plus a Sec-Fetch-Site same-origin check.
- interface: jsonOk, jsonError, withCookie, withSession, withClearedSession, assertSameOrigin, readJson(req, schema), readQuery(req, schema), clientIp, limit(req, name, subject?), userAgentOf, emailSchema, passwordSchema, idSchema; withOps(req, handler), opsJson, opsError.
- external: zod ^4, next/server
- parameterise: Hoist from accounts/ to a neutral lib/http folder, merge the three near-duplicate http.ts files, and make the id regex and body cap configurable.
- evidence: Covered by the API suites (tests/accounts/api.test.ts, tests/billing/api.test.ts, tests/content/api.test.ts, tests/search/api.test.ts).

## stridez / ui-form-field-kit  [experience]  reuse=5 maturity=4 coupling=low effort=S
- name: Form field kit: Field, Input, Textarea, Select, Checkbox, Radio, Switch, SearchInput
- paths: src/components/ui/field.tsx, src/components/ui/input.tsx, src/components/ui/select.tsx, src/components/ui/checkbox.tsx, src/components/ui/radio-group.tsx, src/components/ui/switch.tsx, src/components/ui/search-input.tsx
- summary: Accessible form controls that all use the same label, hint, error and required wiring through useId; inputs have sm/md/lg heights (36/44/52) and a numeric mode; Select, Checkbox and Radio are native elements restyled on purpose; Switch uses role=switch; RadioGroup is a fieldset with legend.
- interface: Field({label,hint,error,required,children}), Input({size,numeric}), Textarea, Select, Checkbox, RadioGroup, Switch, SearchInput.
- external: 
- parameterise: Add a validation adapter (zod is already a dependency) and a custom listbox if needed; route the few hard-coded English words through the catalogue.
- evidence: tests/components/primitives.test.tsx; the design gallery forms section (the gallery route is in the axe e2e list); tests/surfaces/account.

## tcktng / request-input-hardening  [platform]  reuse=5 maturity=4 coupling=low effort=S
- name: Request body, text, URL and output-escaping helpers
- paths: src/lib/request-body.ts, src/lib/url-fields.ts, src/lib/html.ts, src/lib/csv.ts, src/lib/safe-redirect.ts, src/lib/image-sniff.ts, src/lib/slug.ts, src/lib/shaped-text.ts, scripts/test-input-hardening.ts
- summary: Small dependency-free guards each born from a production-class bug: capped JSON bodies, safe numbers, URL field validators, HTML/CSV escaping, open-redirect guard and magic-byte image sniffing.
- interface: request-body.ts: readJsonObject(req, maxBytes=256KB) (null for non-objects, including JSON null), readBodyCapped, CappedBody, emailAddress (MAX_EMAIL_LENGTH 254), finiteNumber, wholeNumber, optionalDate, MAX_INT32 (more: platform.md)
- external: 
- parameterise: Nothing domain-specific except messages. shaped-text.ts is the least generic file (not read).
- evidence: Suites test-input-hardening, test-url-fields, test-html-escape, test-upload-body-cap, test-fetch-limits (more: platform.md)

## cohost / host-input-validation-and-caps  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Host-input validators, JSON helpers and per-tenant creation caps
- paths: lib/host-input/records.ts, lib/host-input/http.ts, lib/host-input/create-limits.ts, lib/host-input/text-limits.ts, lib/host-input/property.ts, lib/host-input/html-entities.ts, lib/host-input/response-error.ts, lib/host-input/slots.ts
- summary: Pure Parsed<T> validators validated whole before any write, HTTP helpers (badRequest, readJsonObject, optionalUuid, tooManyRequests), per-host record caps with creation rate limits, text length limits, HTML entity decoding, and a concurrency slot limiter. The modules deliberately import nothing from each other.
- interface: Parsed<T> validators in records.ts; badRequest, notFound, tooManyRequests, readJson, readJsonObject, optionalUuid, requiredUuid; capFor, isAtCap, createRateKey; createSlots.
- external: 
- parameterise: Record shapes and cap constants.
- evidence: Tests: misc-create-limits, misc-text-limits, misc-html-entities, misc-slots, misc-response-error, host-input-property, properties-new-body.

## cohost / date-range-picker  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Accessible date range picker with host accent
- paths: components/booking/DateRangePicker.tsx, lib/guest/date-range-rules.ts
- summary: 253-line range picker with real button days, aria-labels from pure rules in lib/guest/date-range-rules.ts, an aria-live hint, strikethrough for booked ranges, 'today' taken in the host's India day, and a color prop carrying the host accent.
- interface: <DateRangePicker checkIn checkOut onCheckIn onCheckOut bookedRanges color/>
- external: 
- parameterise: Locale labels, today source, disabled-date predicate, min/max nights, accent colour.
- evidence: Rules are unit-tested (guest-date-range.test.ts, guest-availability.test.ts); used by DirectBookingPage and the embed booking client.

## content-machine / cm-wizard-and-checklist  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Onboarding kit: wizard, checklist, completeness meter
- paths: dashboard/src/pages/brands/NewBrandWizard.jsx, dashboard/src/pages/brands/SetupChecklist.jsx, dashboard/src/pages/brands/ProfileEditor.jsx, dashboard/src/ui/primitives.jsx
- summary: Stepper-driven wizard with unsaved-work blocker (useBlocker plus beforeunload) and polling for the analysis step, a six-step setup checklist with persisted hide per entity, ChipListEditor and a CompletenessMeter with jump badges.
- interface: 
- external: react-router-dom
- parameterise: Step list, completeness sections, storage keys.
- evidence: Files read; localStorage cm_setup_hidden:<id>; poll every 1200ms.

## content-machine / cm-draft-autosave  [experience]  reuse=4 maturity=4 coupling=low effort=S
- name: Draft autosave with local backup
- paths: dashboard/src/pages/posts/useDraftSaver.js
- summary: Hook that serialises saves, mirrors the draft to localStorage (cm_draft_<id>), and flushes with keepalive on pagehide and visibilitychange so edits survive tab close.
- interface: 
- external: 
- parameterise: Storage key, save endpoint, conflict policy.
- evidence: File read in full.

## evntx / csv-import-validation-pipeline  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: CSV import pipeline: templates, validation report, apply
- paths: packages/core/src/imports/csv.ts, packages/core/src/imports/service.ts, packages/core/src/imports/templates.ts, packages/core/src/imports/index.ts
- summary: Quoted-field CSV parser, downloadable templates per entity, a validation pass that produces a row-level report before anything is applied, then an apply job (imports.run) that upserts through core services
- interface: core/imports/service.ts: validateRows, createImport, confirmImport, applyImport, importRows, markImportFailed
- external: jobs runtime
- parameterise: Entity templates and per-row validators (vendors, clients, cost codes, series).
- evidence: series-csv-import.test.ts; docs/modules/admin.md; admin.spec.ts e2e

## evntx / specialised-inputs  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Specialised inputs
- paths: packages/ui/src/components/money-input.tsx, packages/ui/src/components/input-otp.tsx, packages/ui/src/components/date-picker.tsx, packages/ui/src/components/calendar.tsx, packages/ui/src/components/file-dropzone.tsx, packages/ui/src/components/masked-field.tsx
- summary: Rupee-to-paise money input, 6-digit OTP, ISO-string date picker with Monday start, file dropzone (20MB default, camera capture), and a masked field with time-boxed reveal.
- interface: MoneyInput({valuePaise,onChange}), InputOTP, DatePicker({value:string}), FileDropzone({maxBytes,accept,capture}), MaskedField({value,revealMs})
- external: react-day-picker v9, input-otp
- parameterise: Currency and locale for MoneyInput; masking rule for MaskedField.
- evidence: 221-line dropzone; OTP used in login; money input used in bills, invoices, receipts.

## getfit / public-enquiry-form-guard  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Public branch page and abuse-guarded enquiry form
- paths: src/app/actions/website-enquiry.ts, src/app/g/_lib/enquiry.ts, src/app/g/_lib/rate-store.ts, src/app/g/_lib/callback.ts, src/app/g/_lib/record.ts, src/app/g/_lib/branch-page.ts, src/app/g/_lib/enquiry.test.ts, src/app/g/_lib/branch-page.test.ts
- summary: Unauthenticated enquiry and callback forms behind a honeypot, zod validation, per-address, per-phone and per-page windows, with the client address taken from a trusted-hops X-Forwarded-For entry; the public page /g/<slug> reads a published branch through a SECURITY DEFINER lookup.
- interface: submitEnquiry server action; enquiry.ts guard helpers
- external: TRUSTED_PROXY_HOPS, zod 3.25.76
- parameterise: Form fields, the lead target table and the published-page query.
- evidence: src/app/g has 4 test files and 38 cases.

## getfit / action-result-ux-pattern  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Server-action result contract and its UI handling
- paths: src/server/action.ts, src/ui/Feedback.tsx, src/components/dashboard/TodayList.tsx
- summary: action() wrapper returns ActionResult<T> = ok:data / error+code; the UI maps ok to a toast and error to inline Field errors; optimistic hide with rollback plus toast in TodayList; submits stay disabled until hydration so a pre-hydration click cannot post natively.
- interface: action(schema, handler) -> ActionResult<T>; useTransition + useToast in client
- external: zod
- parameterise: 
- evidence: 123 useTransition uses; 0 useOptimistic (hand-rolled optimistic state).

## getfit / enquiry-form-honeypot  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Public enquiry form with honeypot and rate limit
- paths: src/components/website/EnquiryForm.tsx
- summary: Public lead form with a hidden honeypot field, +91 10-digit phone hint, consent line and an action result that never reveals internal state.
- interface: 
- external: 
- parameterise: Replace field list and the server action it posts to.
- evidence: 

## gmblr / strict-input-models-and-reason-codes  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Strict Pydantic input base, UTC normalisation and reason-code error contract
- paths: api/app.py, api/tests/test_api.py, api/tests/test_horse_identity.py
- summary: A StrictInput base (extra=forbid, str_strip_whitespace, every datetime converted to UTC, AwareDatetime only, allow_inf_nan=False, explicit Annotated bounds, YYYY-MM-DD-only date validator, cross-field model validators) feeds routes that answer conflicts with stable SCREAMING_SNAKE reason codes; the 422 handler strips the input echo.
- interface: class StrictInput(BaseModel); Field(min_length, max_length, ge, le, pattern); @field_validator; @model_validator(mode='after'); HTTPException(409, 'REASON_CODE')
- external: pydantic==2.13.5, fastapi==0.141.1
- parameterise: Extract StrictInput, the UTC validator, the 422 handler and the reason-code convention to a shared package; keep per-entity models in the app.
- evidence: Used by every operator write; validators exercised by 17 horse-identity tests, 14 API tests and importer tests; NaN-echo and chunked-body bugs fixed with tests.

## gmblr / strict-response-parsers  [platform]  reuse=4 maturity=4 coupling=medium effort=S
- name: Hand-written runtime parsers for API payloads (fail loudly on drift)
- paths: src/research.ts, src/research.test.ts
- summary: Zero-dependency runtime validators narrow unknown JSON into typed structures and throw on any contract drift (advice_enabled !== false, duplicate ids, more races run than declared, unknown timezone, wrong meeting or venue), so the UI never renders an unvalidated payload.
- interface: parseBoard(value): Board; parseMeetings; parseHistory; parseScorecard; parseEvidence; helpers object/string/integer/date/array/unique
- external: TypeScript ^6.0.2 only
- parameterise: Keep the helper set and replace entity parsers; consider zod or valibot but keep the 'throw on unsupported advice policy' guard idea; generate parsers from the OpenAPI schema.
- evidence: 61 Vitest cases in research.test.ts; verify-research.mjs drives the real API through the parsers.

## harness / nl-date-and-recurrence-parser  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Natural-language date, time and recurrence parser
- paths: server/brain/dates.ts, server/brain/time.ts, server/brain/recurrence.ts
- summary: Pure parsing of 'every weekday at 9', 'tomorrow noon' and similar into rules and instants with an injected now and TZ handling; no dependency.
- interface: parseRecurrence(text), nextRun(rule, now), parseDate(text, now).
- external: 
- parameterise: Add locales. GOTCHAS: tests run with TZ=UTC.
- evidence: TESTS: tests/brain/recurrence.test.ts, intake.test.ts, brain-hardening.test.ts.

## harness / use-action-pending-toast  [experience]  reuse=4 maturity=4 coupling=medium effort=S
- name: Never-throwing mutation wrapper and useAction
- paths: src/lib/actions.ts
- summary: Pattern: every mutation resolves to result or null, toasts the server message on failure, refetches the snapshot when the live stream is down; useAction(fn) returns [trigger, pending] with re-entry guard and unmount safety.
- interface: useAction(fn): [(...args) => Promise<R/undefined>, boolean]; domain wrappers createJob, updateJob, jobAction, etc.
- external: 
- parameterise: Extract useAction and a wrapper factory; leave domain-specific wrappers behind.
- evidence: header comment documents contract; used by buttons across pages (e.g. Home markAllSeen)

## isw / club-join-form  [experience]  reuse=4 maturity=4 coupling=high effort=M
- name: Join form (react-hook-form + zod, server errors, consents, payment modes)
- paths: apps/club/src/components/join/join-form.tsx, apps/club/src/components/join/join-success.tsx, apps/club/src/components/join/payment-pending.tsx, apps/club/src/lib/phone.ts
- summary: noValidate form with zodResolver, aria-invalid and aria-describedby per field, server field errors mapped with setError and shouldFocus, consents never pre-ticked with legal links opening in a new tab plus sr-only text, a price card, payment modes gateway/demo/unavailable, and a success toast.
- interface: <JoinForm .../> (JoinPaymentsMode gateway/demo/unavailable); toE164(raw), E164_PATTERN, PHONE_MESSAGE
- external: react-hook-form ^7.54.2, @hookform/resolvers, zod ^3.24.1, sonner
- parameterise: Field set, price card and payment adapters.
- evidence: join.spec.ts, join-hardening.spec.ts, intake-consent-and-email.spec.ts.

## nitksaa / public-form-resilience  [platform]  reuse=4 maturity=4 coupling=medium effort=M
- name: Login-free public form pattern: no-JS echo, outage copy, intake pause, token-overrides-post
- paths: src/server/actions/public.ts, src/app/(public)/submit/, src/app/(public)/status/, src/lib/submissions/create.ts, src/lib/env.ts, tests/unit/public/, tests/e2e/public/, tests/e2e/security/public-intake.spec.ts
- summary: A server action shaped for useActionState that works with JavaScript off and echoes everything typed on failure; classifies database-unavailable errors by code (ECONNREFUSED, 57P01, 57P03, 53300 and others) and shows 'we are back shortly' copy instead of a stack; INTAKE_PAUSED read straight from process.env so the kill switch works when Postgres is down; per-address rate limit; a personalised token overrides posted chapter, batch and branch; deliberately no honeypot (autofill risk).
- interface: submitAction(prev, formData) -> SubmitState; isDatabaseUnavailable(err).
- external: INTAKE_PAUSED, TRUSTED_PROXY_HOPS
- parameterise: ECHOED_FIELDS list and copy. Consent handling lesson: store three-valued consent and word the event honestly when no tick was captured.
- evidence: tests/unit/public (11 files), e2e public specs, mobile Pixel 5 project and axe checks.

## nitksaa / typed-count-confirmation-and-recost  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Typed-count confirmation and re-cost on open
- paths: src/components/campaigns/send-controls.tsx, src/components/enrichment/confirm-start.tsx
- summary: Two guard-rail dialogs for expensive or irreversible actions: typing the recipient count to confirm for sends over 500, and re-counting or re-costing when the dialog opens then posting back confirmedRecords so the server can reject a stale confirmation.
- interface: <SendControls/>, <ConfirmStart/>
- external: 
- parameterise: 
- evidence: no component-level test located for send-controls or confirm-start (server-side re-check is a platform concern)

## picasso / enums-single-source-of-truth  [platform]  reuse=4 maturity=4 coupling=low effort=S
- name: Zod enums mirrored as Postgres enums
- paths: src/lib/domain/enums.ts, src/lib/db/schema/enums.ts
- summary: Taxonomies (roles, deliverable categories, production paths, field provenance, craft scope, licence classes, rejection reasons ...
- interface: export const ROLES = [...]; export const roleSchema = z.enum(ROLES); same pattern for deliverableCategorySchema, productionPathSchema ...
- external: zod ^3.24.2, drizzle-orm
- parameterise: Taxonomy contents.
- evidence: tests/unit (domain via architecture rule 1).

## picasso / destructive-and-step-up-patterns  [experience]  reuse=4 maturity=4 coupling=medium effort=M
- name: Destructive-action and step-up patterns
- paths: src/components/ui/alert-dialog.tsx, src/components/settings/step-up.tsx, src/components/ops/kill-switches.tsx, src/components/ops/brand-deletion.tsx
- summary: Confirmations that name the measured consequence, password re-authentication for dangerous operations, kill-switch rows that state what stops and what keeps working, and acknowledgement copy that says it does not fix the condition.
- interface: AlertDialog(tone, confirmLabel, confirming), StepUpForm, KillSwitches
- external: 
- parameterise: Needs an auth backend for step-up and a permission check for operators.
- evidence: e2e kill-switch spec and architecture rules; patterns documented in comments.

## mrko / line-item-builder  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Line-item builder rows
- paths: agency-os/src/app/(dashboard)/dashboard/proposals/page.tsx, agency-os/src/app/(dashboard)/dashboard/invoices/page.tsx, agency-os/src/app/(dashboard)/dashboard/contracts/page.tsx
- summary: Repeatable rows: service select, title, description, qty, unit price, frequency (monthly/yearly/one_time), computed line total; invoice and contract builders reuse the idea (ScopeItemRow).
- interface: 
- external: 
- parameterise: Generic <LineItems columns totals/> with add/remove/reorder, tax (GST 18%) and discount rows, currency from config.
- evidence: Core flow; no tests.

## planet-group / lead-capture-form-suite  [experience]  reuse=5 maturity=3 coupling=medium effort=M
- name: Lead capture forms (newsletter, sponsor, submission)
- paths: apps/site/src/components/LeadCaptureBox.astro
- summary: One card component with three variants: newsletter (name, email, button), sponsor (name, email, company, phone, tier select, URL, notes) and submission (category select, URL, notes). Honeypot field, JSON POST to a lead endpoint, coloured status line, button disabled while sending, query-string prefill for 'claim' flow.
- interface: <LeadCaptureBox kind title subtitle ctaLabel compact/>; POST {cityId,kind,name,email,company,phone,tierId,category,websiteUrl,notes,estimatedValueInr,sourceUrl}
- external: 
- parameterise: Use real labels + error text per field, aria-live status, shared Input/Select/Textarea components, schema validation shared with the server, CAPTCHA option.
- evidence: Used on guides, events, advertise, submit, home; placeholders replace labels, no aria-live, 5 repeated inline input style strings.

## tcktng / form-field-styles-inputs  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Form field conventions and input patterns
- paths: src/app/globals.css, src/app/(auth)/login/page.tsx, src/app/organizer/ui.tsx
- summary: There is no Field component; the conventions are: dark color-scheme, autofill override, >=16px on coarse pointers, 44px min height, +91 prefix input, monospaced OTP input, role=alert error box above the control, friendly error mapping, server-rendered GET search form.
- interface: CSS rules plus patterns; target <Field label hint error>.
- external: 
- parameterise: Extract <Field>, <Input>, <Select>, <Textarea> with label/hint/error wiring.
- evidence: Applied across login, checkout and consoles.

## web-design / quote-form-whatsapp-dispatch  [experience]  reuse=5 maturity=3 coupling=low effort=S
- name: Quote form with WhatsApp dispatch
- paths: websites/prettyumakeovers/assets/js/main.js, websites/prettyumakeovers/contact.html, websites/prettyumakeovers/assets/css/style.css
- summary: Client-side form that builds a wa.me deep link with encodeURIComponent, preselects service from ?service=, styled .form-control with gold focus ring.
- interface: Form submit handler; query-string preselect; wa.me URL builder.
- external: 
- parameterise: Fields, number and message template from config; add honeypot and optional webhook.
- evidence: Deployed on a live client site.

## clinicos / consent-signature-capture  [platform]  reuse=4 maturity=3 coupling=medium effort=S
- name: Consent ledger and signature pad
- paths: backend/migrations/036_digital_consent.sql, frontend/src/pages/Settings.jsx, frontend/src/pages/patient/PatientOnboarding.jsx
- summary: patient_consents with base64 signature_svg and canvas pointer-event signature pad; doctor signature stored on profile.
- interface: patient_consents table; canvas handlers.
- external: 
- parameterise: Extract SignaturePad component and consent table with hash and IP evidence.
- evidence: Signature canvas confirmed by grep in Settings.jsx; embedded in a 2.6k-line page; no evidence hash.

## clinicos / csv-import-wizard  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: CSV import wizard (upload, map, validate, summary)
- paths: frontend/src/components/CSVImportWizard.jsx
- summary: 512-line 4-step modal wizard with SYSTEM_FIELDS config, auto-mapping of CSV headers, quoted-CSV parser, BOM handling, template download, row validation and a results report. Coupled to the patient schema through SYSTEM_FIELDS.
- interface: <CSVImportWizard onClose/> only; fields are defined in-file as SYSTEM_FIELDS and the import call is hard-wired to useBulkImportPatients.
- external: lucide-react, framer-motion, useBulkImportPatients (hooks/useMigration.js)
- parameterise: Accept fields schema (key, label, required, validator, aliases) and onSubmit(rows) as props instead of the hard-wired hook; extract the CSV parser as a util.
- evidence: Read in full; used from Patients.jsx; no unit tests for the parser.

## expenseflow / telegram-miniapp-expense-form  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Telegram Mini App single-column form kit
- paths: webapp/index.html
- summary: Centred gradient title and subtitle, three section cards (Basic Details, Amount, Attendees) with uppercase accent section titles, labelled fields with red asterisks, currency-prefixed amount, native date defaulting to today, fixed bottom gradient CTA (0 4px 20px shadow, scale on press), toast validation, submit via Telegram.WebApp.sendData with a dev fallback when the SDK is absent.
- interface: submitForm(), showToast(); payload {date, category, narration, amount, people_present}; Telegram.WebApp ready(), expand(), sendData(), colorScheme
- external: telegram.org/js/telegram-web-app.js, Google Fonts Inter
- parameterise: Schema-driven fields (categories and currency from settings), Telegram themeParams, safe-area inset, MainButton, inline field errors, bound labels.
- evidence: Rendered at 390px (exp-06). In production use. Gaps: no themeParams/themeChanged/MainButton/BackButton/safe-area, select chevron removed, no inputmode on amount, categories hard-coded (not from settings), button stuck on Submitting... if sendData fails, 0 aria attributes.

## nitksaa / smart-contact-input-parser  [experience]  reuse=3 maturity=4 coupling=medium effort=S
- name: One-box email-or-phone parser
- paths: src/components/public/contact.ts, tests/unit/public/contact.test.ts
- summary: A single input accepts an email or an Indian phone number; parseContact, contactError and contactAssurance tell the user in plain words which route they will be reached on. Indian landline format handled.
- interface: parseContact(text), contactError(text), contactAssurance(text)
- external: 
- parameterise: Swap the Indian number rules for a libphonenumber-based region config.
- evidence: tests/unit/public/contact.test.ts

## nitksaa / batch-capture-keyboard-first-form  [experience]  reuse=4 maturity=3 coupling=high effort=M
- name: Keyboard-first data capture form with live duplicate lookup
- paths: src/components/batches/capture-form.tsx, src/components/batches/duplicate-panel.tsx, src/components/batches/bulk-paste.tsx, src/components/batches/rep-panel.tsx
- summary: Enter saves and returns the cursor to the name field, a debounced AbortController lookup flags duplicates and Enter diverts to a decision on an unresolved match; bulk paste and a rep (field volunteer) surface at b/[token].
- interface: <CaptureForm/>
- external: 
- parameterise: 
- evidence: tests/unit/batches/capture.test.ts, rep-surface.test.tsx

## picasso / editor-form-patterns  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Editor form patterns (list fields, inline edit, section rail, list diff)
- paths: src/components/dna/editor-controls.tsx, src/components/dna/section-rail.tsx, src/components/dna/list-diff.ts, src/components/plan/inline-field.tsx, tests/unit/ui/list-diff.test.ts
- summary: StringListField and Repeatable for list data, an InlineField popover editor that marks edited values, a scroll-tracking SectionRail for long forms, and a pure list diff for version compare.
- interface: StringListField, Repeatable, InlineField, SectionRail, listDiffEntries, isScalarList
- external: 
- parameterise: Some pieces import brand-profile types; extract generics.
- evidence: 8 list-diff tests; used in the brand profile editor and plan surface.

## planet-group / zero-emoji-content-gate  [platform]  reuse=3 maturity=4 coupling=low effort=S
- name: Banned-character content policy enforced at every write path and in CI
- paths: apps/dashboard/src/lib/cities.ts (hasForbiddenEmoji), tools/validate.mjs, tools/audit.mjs, apps/dashboard/src/app/api/public/leads/route.ts, tools/scraper.mjs, tools/draft.mjs, tools/media.mjs, tools/discover.mjs (EMOJI_STRIP)
- summary: One regex, (?!(c)/(R)/(TM))\p{Extended_Pictographic} with the copyright, registered and trademark signs excluded, is enforced at five choke points: dashboard write functions (hasForbiddenEmoji returns the offending char and the route answers 400), the public lead endpoint, scraped and LLM output (stripped silently), validate.mjs (tenant JSON/MD plus all app and tool source) and audit.mjs (built HTML). The written rule is: use inline SVG icons, never emoji. Gotchas: The emoji regex is duplicated in eight files (six tools plus cities.ts and the media route). Public submissions containing an emo…
- interface: hasForbiddenEmoji(value) -> offending char / null; EMOJI_STRIP for sanitising; validate/audit exit code 1.
- external: Unicode property escapes (Node >=10)
- parameterise: Make the banned-pattern list a config (emoji, profanity, brand terms); choose reject vs strip per path; ship as one shared module.
- evidence: Enforced by validate.mjs and audit.mjs on every build; audit-report.json shows 100/100 for all six tenants. Tests: none (the gate itself is the test)

## stridez / auth-form-ui  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Auth form and account panel with no-JS first error handling
- paths: src/components/account/auth-form.tsx, src/components/account/error-summary.tsx, src/components/account/panel.tsx, src/components/account/gate.tsx, src/components/account/signed-out-panel.tsx, src/components/account/copy.ts, src/app/(main)/sign-in, src/app/(main)/account
- summary: Server-rendered sign-in and sign-up form that works without JavaScript; failures are carried as codes in the URL rather than messages; a client ErrorSummary moves focus to the summary; AccountPanel uses a rule-and-rail layout with FactList and FactRow; a gate component for signed-out access.
- interface: AuthForm, ErrorSummary, AccountPanel, FactList, Gate.
- external: 
- parameterise: Wire to the new auth module; replace copy.ts and the hand-wired AuthField with the Field primitive.
- evidence: tests/surfaces/account; backend not examined in this lens.

## web-dashboard / form-controls-and-validation-ux  [experience]  reuse=4 maturity=3 coupling=low effort=M
- name: Form controls, password field and inline validation patterns
- paths: dashboard/styles.css, dashboard/login.html, dashboard/login.js, dashboard/index.html
- summary: .field/.input/.hint/.field-row, select with data-URI caret, mono textarea, aria-invalid red border, 3px accent-soft focus ring, .form-errors summary, password show/hide toggle with aria-pressed, Caps Lock hint, optional-username pattern, one-time secret reveal, rupee-to-paise inputs. Validation is hand-written with novalidate.
- interface: CSS classes plus aria-invalid and [hidden] error regions; promptDialog for single-field input
- external: 
- parameterise: Add a declarative field-schema validator, shared error-message copy rules and a switch control.
- evidence: Login and user-management flows exercised by scripts/ui-test.js; no schema-driven validation layer exists.

## web-design / multi-step-quiz-matchmaker  [experience]  reuse=4 maturity=3 coupling=medium effort=M
- name: Multi-step quiz and matchmaker
- paths: websites/mysore-yoga/shala-matchmaker.html, websites/mysore-yoga/app.js, websites/mysore-yoga/styles.css
- summary: Three-step quiz with progress dots (.quiz-dot), option cards, scored result list and GA4 completion event (shala_matchmaker_complete).
- interface: Step state machine; option cards; result renderer.
- external: 
- parameterise: Question and scoring config in JSON.
- evidence: Live page backed by seeded shala data.

## vep / form-field-kit  [experience]  reuse=5 maturity=2 coupling=low effort=M
- name: Field, SelectField, SearchBox and useForm
- paths: apps/web/src/components/erp-kit.tsx
- summary: Label-wrapped inputs with uppercase 11px label, optional leading icon, hint line, min-h-10 rounded-xl border line-strong, focus border-brand + ring-brand/15; SelectField (native select); SearchBox (type=search, aria-label, 'N shown' counter); useForm generic string-state helper (values,set,reset).
- interface: <Field label icon hint ...input>; <SelectField label icon>; <SearchBox value onChange placeholder count>; useForm(initial) => {values,set(key),reset,setValues}
- external: lucide-react
- parameterise: Add error prop with aria-invalid + aria-describedby, required marker, textarea/checkbox/radio/switch fields, schema validation (zod) and per-field async state.
- evidence: No aria-invalid/aria-describedby anywhere in the repo; writes fail silently because fetch helpers return null (AdmissionsPanel resets the form even when the request failed).

## getfit / stepper-wizard  [experience]  reuse=3 maturity=3 coupling=high effort=M
- name: Multi-step enrolment wizard pattern
- paths: src/components/members/EnrolmentWizard.tsx
- summary: Four-step wizard with aria-current=step Stepper, per-step validation and a partial save (lead stored at step 2). The pattern is reusable, the fields are gym-specific.
- interface: 
- external: 
- parameterise: Extract Stepper and the step-save contract; leave field sets to the app.
- evidence: 

## picasso / reason-code-decision-dialogs  [experience]  reuse=3 maturity=3 coupling=high effort=S
- name: Reason-code reject and approve dialogs
- paths: src/components/review/reject-dialog.tsx, src/components/review/approve-dialog.tsx, src/components/preflight/approve-dialog.tsx
- summary: A radiogroup taxonomy picker with a filter that forces a reason code before the free-text note, and an approve dialog that shows what approval commits to.
- interface: RejectDialog, ApproveDialog
- external: 
- parameterise: Replace the taxonomy and gate list with props.
- evidence: Used in the review workspace; no component tests.

## cc / multi-step-wizard-form  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Multi-step onboarding wizard form
- paths: agencyos/src/app/(dashboard)/clients/new/page.tsx
- summary: 6-step wizard (Basic Info, Services, Business, Content, Contacts, Commercial): step tabs with completed state, per-step canProceed() gate, array fields with add/remove (competitors, USPs, goals, do-not-post), repeatable contacts with a single primary toggle, service/platform multi-select chips.
- interface: steps[]; formData state; canProceed(step) switch; addToList/removeFromList(field,value); contact add/update/remove/setPrimary
- external: lucide-react, next/navigation
- parameterise: Declarative step schema (fields, validators via zod) driving render + gating; persisted draft; inline field errors; async submit with API call
- evidence: UI only; draft state is local

## expenseflow / telegram-miniapp-form-intake  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Telegram Mini App form intake with photo follow-up
- paths: webapp/index.html, bot/handlers/webapp_handler.py, bot/handlers/submit_handler.py
- summary: Single-file Mini App form that posts JSON through tg.sendData, a bot handler that validates and creates the record, then a conversational step that waits for a photo or /skip before notifying the approver.
- interface: webapp: tg.ready, tg.expand, tg.sendData(JSON {date, category, narration, amount, people_present}); bot: handle_webapp_data, handle_photo, skip_photo, /submit with ReplyKeyboardMarkup WebAppInfo. webapp/index.html lines 185-238; webapp_handler.py lines 13-97; submit_handler.py lines 17-47.
- external: telegram.org/js/telegram-web-app.js, python-telegram-bot, env: WEBAPP_URL (must be https)
- parameterise: Shared field schema for form and validator; categories from settings; optional attachment step; durable draft state instead of user_data; notify immediately and attach the photo later; server-side range, date and length validation.
- evidence: Used by the live flow; no tests; server validation accepts nan, inf and negative amounts and an uncaught TypeError for non-string amounts; abandoned flows leave un-notified rows.

## harness / command-bar-intent-editor  [experience]  reuse=2 maturity=4 coupling=high effort=L
- name: Command bar with field-coloured intent segments
- paths: src/features/intake/, src/lib/savedRequests.ts, src/lib/history.ts
- summary: Global command panel (z 90) with block caret, mirror layer behind a transparent textarea that underlines recognised fields in field colours, slash menu, chips, draft store, history, plan preview DAG strip.
- interface: CommandPanel, IntentEditor, segments.ts
- external: 
- parameterise: The mirror-layer highlight technique is generic; the intent grammar is domain.
- evidence: tests/shell/intake.test.ts, tests/pages/saved-requests.test.ts, pasted-name tests; CommandPanel.tsx is 1033 lines

## mrko / tag-chip-adder  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Tag chips and list adders
- paths: agency-os/src/app/(dashboard)/dashboard/clients/[id]/page.tsx, agency-os/src/app/(dashboard)/dashboard/portfolio/tags/page.tsx
- summary: Tag (pill with remove X), TagAdder (input + plus button, Enter commits), ListAdder, SectionHead (icon tile + title + sub), FieldInput; used by the client DNA tab. Portfolio TagRow adds inline rename.
- interface: 
- external: 
- parameterise: Single ChipInput with paste-split, dedupe, max, suggestions, keyboard removal and aria-live announcements.
- evidence: Pattern repeated with different markup across pages.

## mrko / public-wizard-forms  [experience]  reuse=4 maturity=2 coupling=medium effort=M
- name: Public wizard and intake forms
- paths: agency-os/src/app/(public)/join/page.tsx, agency-os/src/app/(public)/onboard/[id]/page.tsx, agency-os/src/app/(public)/careers/page.tsx, agency-os/src/app/(public)/shoots/request/page.tsx
- summary: Four public forms on #0a0a0f with inline-style glass cards: join (2-step invite code), onboard (3-step with progress bars, emoji service chips, INR budget chips, timelines), careers (swallows submit errors and still shows success), shoot request (wa.me WhatsApp CTA).
- interface: 
- external: 
- parameterise: One <Wizard steps/> + <ChipGroup/> + <FormCard/> shared by all four; real validation and error surfaces; replace inline styles with tokens; /join hard-codes 'M' as logo.
- evidence: ~20 near-duplicate hand-rolled form cards with inline styles.

## planet-group / public-lead-capture-endpoint  [platform]  reuse=4 maturity=2 coupling=medium effort=M
- name: Cross-origin public form intake with honeypot, lead/subscriber stores and webhook mirror
- paths: apps/dashboard/src/app/api/public/leads/route.ts, apps/dashboard/src/lib/cities.ts (recordPublicLead), apps/site/src/components/LeadCaptureBox.astro, apps/site/src/layouts/Base.astro (waitlist form)
- summary: Static pages (Cloudflare Pages) POST JSON to the dashboard's public route. Flow: CORS * with OPTIONS 204; honeypot field website_hp is silently acknowledged ({ok:true, ignored:true}); email regex; kind enum newsletter/sponsor/submission/waitlist; emoji gate; recordPublicLead assigns id 'ld-<base36 time>-<rand4>', prepends to cities/_network/leads.json, upserts subscribers.json for newsletters (dedupe email+cityId), mirrors submissions into the tenant inbox.json for editorial triage, and POSTs LEAD_WEBHOOK_URL if set (3 s timeout, errors swallowed). Gotchas: No rate limit, captcha or origin ch…
- interface: POST /api/public/leads {cityId, kind, email, name?, company?, phone?, tierId?, category?, websiteUrl?, notes?, estimatedValueInr?, requestedCity?, sourceUrl?, website_hp?} -> 201 {ok, id, kind, cityId}; <LeadCaptureBox kind compact title subtitle ctaLabel />.
- external: env:LEAD_WEBHOOK_URL (dashboard; absent from .env.example), env:PUBLIC_LEAD_API_URL (site build; undocumented), AbortSignal.timeout
- parameterise: Storage adapter (DB table); allowed-origin list; rate limit plus Turnstile/hCaptcha; consent flags; pluggable sinks (CRM, Slack, email); kind-to-schema map; drop the INR-named field.
- evidence: Wired into all six sites (/advertise, /submit, home, network modal); leads.json and subscribers.json are empty arrays in the repo so no production traffic is evidenced. Tests: none

## rolo / form-screen-pattern  [experience]  reuse=4 maturity=2 coupling=medium effort=S
- name: Create/edit form screen pattern
- paths: lib/features/contacts/presentation/contact_form_screen.dart
- summary: Form with GlobalKey, uppercase label above each filled TextFormField, per-field keyboardType, one required validator, AppBar close + Save that becomes a spinner, load-then-populate for edit, destructive outlined Delete with confirm. Gaps: no textInputAction/autofill, no email/URL validation, no date picker, avatar tile is inert.
- interface: ContactFormScreen({contactId}); _buildTextField({label, controller, hint, validator, keyboardType})
- external: flutter_riverpod, drift (Value)
- parameterise: Extract AppTextField(label, ...) + FormScaffold(saving, onSave, onDelete) with validators library (required, email, phone, url, date), field focus chain, dirty-state guard, snackbar on error.
- evidence: Used for new/edit. No tests (repo has no test/ dir).

## clinicos / phone-normalization-validators  [platform]  reuse=3 maturity=2 coupling=low effort=S
- name: Phone normalisation and validation
- paths: backend/src/services/patients.js
- summary: normalizePhone and isValidIndianPhone; the ^91 strip mangles valid 10-digit numbers that start with 91.
- interface: normalizePhone(phone), isValidIndianPhone(phone).
- external: 
- parameterise: Use libphonenumber, E.164, per-tenant default region.
- evidence: Bug verified by reading, not executed.

## clinicos / rapid-entry-form-pattern  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Rapid-entry (kiosk) form pattern
- paths: frontend/src/pages/NewPatient.jsx
- summary: Oversized text-4xl underlined name input, Enter-to-advance across refs, DOB-to-age calculation, and a simulated ABHA lookup that fills hard-coded sample data and says Identity Verified after a setTimeout (must be removed or labelled demo).
- interface: Page component using refs array and onKeyDown handlers.
- external: lucide-react, framer-motion
- parameterise: useEnterAdvance(refs) hook and <BigField/> input; strip simulated verification.
- evidence: Code read; targets in gemini.md: check-in under 60 seconds.

## mrko / public-intake-forms  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Public intake forms: careers, client onboarding, shoot requests
- paths: agency-os/src/app/api/public/careers/route.ts, agency-os/src/app/api/public/onboard/route.ts, agency-os/src/app/api/public/shoots/route.ts, agency-os/src/app/(public)/careers/page.tsx, agency-os/src/app/(public)/onboard/[id]/page.tsx, agency-os/src/app/(public)/shoots/request/page.tsx
- summary: Unauthenticated POST endpoints and pages persisting submissions; onboard creates its table lazily and stores social credentials in plaintext; no validation library, rate limit or spam control.
- interface: POST /api/public/{careers,onboard,shoots}.
- external: pg
- parameterise: Schema-driven fields with server validation, honeypot or captcha, rate limiting, encryption of sensitive fields, file upload.
- evidence: Read; hiring location JSONB gets a raw string; PAN/Aadhaar/bank fields elsewhere are plaintext.

## planet-group / content-editor-modal  [experience]  reuse=3 maturity=2 coupling=high effort=M
- name: Content editor modal (fields, FAQ builder, media picker, markdown preview)
- paths: apps/dashboard/src/components/cms/ItemModal.tsx
- summary: Modal form that switches between guide and registry editors: text fields, tags (comma) and highlights (one per line), dynamic FAQ pair rows, featured photo with library picker and credit, textarea body with a regex-based preview toggle, Save draft vs Approve.
- interface: <ItemModal cityId mode initial mediaList busy onClose onSave/>
- external: 
- parameterise: Field components with labels and validation; real Markdown preview (same renderer as site); unsaved-changes guard.
- evidence: Preview does not render tables or lists although guides rely on them; inputs use placeholders not labels.

## rolo / interaction-log-sheet  [experience]  reuse=3 maturity=2 coupling=medium effort=S
- name: Quick-capture bottom sheet
- paths: lib/features/contacts/presentation/contact_detail_screen.dart
- summary: Compact capture form in a sheet: channel choice chips (Meeting, Call, Email, LinkedIn), 4-line notes field with prompt copy 'What did you talk about?', full-width Save, keyboard-inset spacer.
- interface: InteractionLogDialog({contactId})
- external: flutter_riverpod
- parameterise: QuickCaptureSheet(options, notePlaceholder, onSave) with validation, date/time picker, optimistic insert + toast.
- evidence: Used. No tests (repo has no test/ dir). No validation or success feedback; saves empty notes.

## web-design / dual-mode-lead-capture-crm  [platform]  reuse=3 maturity=2 coupling=medium effort=M
- name: Dual-mode lead capture and static admin CRM
- paths: websites/mysore-yoga/shala-matchmaker.html, websites/mysore-yoga/admin/admin.js, websites/mysore-yoga/admin/index.html, websites/mysore-yoga/contact.html
- summary: Forms POST to /api/leads and fall back to localStorage (yoganagari_leads); a static admin renders a CRM over seed data and localStorage.
- interface: fetch('/api/leads'), fetch('/api/dashboard/stats'), fetch('/api/shalas') with localStorage fallback.
- external: 
- parameterise: Storage key prefix, endpoint, real backend (serverless or Foundry CRM), auth, error surfacing.
- evidence: Pattern is flawed: on Vercel no /api/leads exists so leads never reach the owner while the UI claims success; contact form submits nowhere; admin has no auth; no tests.

## dd / newsletter-signup-form  [experience]  reuse=4 maturity=1 coupling=low effort=S
- name: Newsletter signup (inline field + submit, fake success state)
- paths: index.html:122 (form in 'STAY UPDATED'), app.js:299-317
- summary: Single-row form h-53px, 1px black border, email input (12px uppercase placeholder 'NAME@EMAIL.COM' #9F9E9E, autocomplete=email, outline-none) and 93x43 charcoal SUBMIT button; handler: empty input triggers alert('Please enter a valid email address.'), otherwise the button text becomes 'SUBSCRIBED plus a check-mark glyph' on #2e7d32, input cleared and disabled. A min-h-20 status div under the form is empty.
- interface: Hook: button text === 'SUBMIT' (text-matching)
- external: 
- parameterise: EmailCaptureForm({action, onSuccess}) with label, validation message region (aria-live), disabled-while-pending, API integration.
- evidence: No network call, no validation beyond non-empty, uses blocking alert(); never attached anyway (init aborted by the carousel exception). Probed: after click button text stays SUBMIT and the browser performs a native GET submit.

## edubuddy / custom-fields-eav  [platform]  reuse=4 maturity=1 coupling=low effort=M
- name: Custom field definitions and values with per-role visibility
- paths: src/db/schema/core.ts
- summary: custom_field_defs(entity, key, type, options, required, visibleToRoles) and custom_field_values(defId, entityId, value text) unique per def and entity.
- interface: tables custom_field_defs, custom_field_values.
- external: 
- parameterise: Typed value columns or jsonb, validation layer, tie visibility to RBAC.
- evidence: Schema only. Values are untyped text, no filter index, role visibility is separate from RBAC field classes.

## rolo / extracted-field-review-form  [experience]  reuse=4 maturity=1 coupling=medium effort=S
- name: Extracted-field review form with confidence
- paths: lib/features/scanner/presentation/scan_review_screen.dart
- summary: Review screen for machine-extracted data: card thumbnail(s), 'Add Back of Card' merge, editable fields each with a confidence indicator (green check vs amber warning under 0.6, amber focus ring), an 'AI Enrichment' switch and Save. Confidence values are hard-coded 0.4-0.95, not from OCR.
- interface: ScanReviewScreen({imagePath, scannedContact}); _buildFieldRow({label, controller, icon, confidence})
- external: image_picker ^1.1.2
- parameterise: Accept fields[{key,label,icon,value,confidence}] from the extractor; show 'low confidence, please check' text; side-by-side source image; diff vs existing record.
- evidence: Used in scan flow. No tests (repo has no test/ dir). Confidence is fake.

## edubuddy / config-driven-compliance-schema  [platform]  reuse=3 maturity=1 coupling=medium effort=L
- name: Versioned compliance rule schemas with fix-naming export errors
- paths: src/db/schema/compliance.ts
- summary: compliance_schemas.fields[] (key, required, type, pattern, maxLength, enum, sourcePath), compliance_exports with row-level errors naming the fix, readiness snapshots with countdown, inspection templates and runs, and compliance_alerts at 90/60/30/7 days unique per subject and threshold.
- interface: tables compliance_schemas, compliance_exports, apaar_records, compliance_readiness, compliance_alerts, inspection_templates, inspection_runs.
- external: 
- parameterise: Replace APAAR/UDISE specifics with a generic regulated-export model.
- evidence: Schema only; no validator. Pattern is validation rules as data for any regulated export.
