# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project does not yet use semantic versioning; entries are grouped by
unreleased work and then by approximate development phase.

---

## [Unreleased]

### Added
- `CertificateVerifyResult` type exported from `src/types/index.ts`; `certificatesApi.verify` now returns `Promise<CertificateVerifyResult>` instead of `Promise<any>`.
- `getErrorMessage(err: unknown)` helper in `src/lib/utils/error.ts` for consistent error extraction across catch blocks (handles Axios response payloads, `Error` instances, and plain strings).

### Fixed
- Checkout recovery resets external state outside React state updaters and remounts checkout after the retry countdown (#579).
- Contact form validation narrows Zod errors and uses the supported Zod 4 schema options; submission errors use the shared API error helper (#602).
- Removed all `catch (err: any)` and `let result: any` annotations in `certificates/[id]/page.tsx`, `dashboard/courses/[id]/page.tsx`, `dashboard/courses/create/page.tsx`, and `dashboard/profile/page.tsx`; replaced with `unknown` plus `getErrorMessage`.

### Security
- **Revalidation secret timing attack** (`fix(revalidate)` #687): on-demand revalidation route now compares secrets with `timingSafeEqual` over SHA-256 digests; accepts `Authorization: Bearer` header; restricts revalidatable paths to `/courses/`, `/categories/`, and `/instructors/`.

---

## [Unreleased – recent merges]

### Added
- On-demand revalidation API (`/api/revalidate`) for instructor content updates after publish or edit.
- ISR caching with 5-minute `revalidate` on course and category pages.
- Self-hosted fonts via `next/font` to eliminate layout shift and remove the external Google Fonts request.
- Accessible `DatePicker` component used in gift, promo-code, and revenue-chart forms.
- Dashboard routes (`/dashboard/**`) emit `noindex` meta tag and are listed in `robots.txt` as disallowed.
- E2E tests for the full checkout flow (Playwright, work in progress).
- Storybook stories for core UI components.
- E2E coverage for signup and login flows.

### Changed
- Bundle size reduced: heavy libraries (chart, PDF) loaded via dynamic imports.

### Fixed
- `fix(api)`: restored broken API config; gift-flow tests re-enabled.
- `fix`: 401 response interceptor no longer redirects on the login request itself, breaking re-authentication.

### Security
- **JSON-LD script injection** (#537): JSON-LD payloads in blog, course, and instructor pages are now serialised through a central `structured-data.ts` helper that escapes `</script>` sequences before injection.
- **Open redirect on login** (`fix(auth)`): `callbackUrl` is now validated against an allow-list of same-origin paths via `safe-redirect.ts` before the redirect is followed.
- **HTTP security headers** added in `next.config.js`:
  - `X-Content-Type-Options: nosniff`
  - `X-Frame-Options: DENY`
  - `Strict-Transport-Security: max-age=31536000`
  - `Referrer-Policy: strict-origin-when-cross-origin` (overridden to `no-referrer` on `/reset-password` and `/gift/claim/:token*` to prevent token leakage)
  - `Content-Security-Policy-Report-Only` covering Stripe, Stellar RPC, and hamplard.com origins
  - `Permissions-Policy` with camera, microphone, and geolocation off; payment scoped to Stripe
- `/components-demo` page returns 404 in production (`NODE_ENV === 'production'`).
- **Soroban RPC HTTP policy**: contract client now enforces the correct HTTP transport policy for the RPC endpoint.

### Dependencies
- `zod` bumped to `^4.6.7` (DoS fix in 4.6.6).
- `source-map-js` resolved to `1.2.4`.
- `next` upgraded to `14.2.0`.

---

## [Unreleased – instructor tooling & learn page]

### Added
- Instructor course edit page with tabbed editor (Details, Curriculum, Pricing, Media, Settings) backed by react-hook-form + Zod; warns before leaving with unsaved changes.
- Drag-and-drop `CurriculumBuilder` component (HTML5 drag API, no extra dependency) with keyboard move-up/move-down fallback.
- Instructor assignment review queue page.
- Instructor announcements workflow.
- Promo code CSV export for instructors.
- Instructor earnings/payout page wired to real API (previously mock data).
- On-demand revalidation API for content updates.

### Added (student learn experience)
- Course notes panel with timestamped notes keyed by `courseId + lectureId` in `localStorage`, video timestamp capture, seek-on-click, and `.txt` export.
- Printable step-by-step lesson guide.
- Practical lesson checklists and module prerequisite gating.
- Focus mode and step image lightbox with keyboard navigation (arrows, Esc, zoom) and touch-swipe.
- Reading progress indicator on lesson pages.
- Quiz timer and question randomisation options.
- Q&A discussion section with threaded replies and upvoting.
- Student showcase gallery, live sessions schedule, ICS calendar export, and skill glossary pages.

### Added (UI components)
- `Drawer`, `Switch`, command palette, `SmartImage`, ARIA tabs, focus-trap, skip-nav link, and form accessibility primitives.
- `DatePicker` with full keyboard and screen-reader support.
- `FileUpload` with multi-file drag-and-drop and per-file progress.
- `AvatarUpload` with 1:1 crop, pan, pinch, and zoom.
- `Pagination` with jump-to-page input.
- Notification bell dropdown with unread badge and mark-all-read.
- Saved payment methods management page.
- Apple Pay and Google Pay via Payment Request Button on checkout.
- Wishlist bulk actions: move all to cart, clear wishlist.
- Move-all-to-cart and clear-wishlist bulk actions.
- Retry-with-backoff on checkout; newsletter signup; billing-period URL sync; social share preview card.
- Price range slider, active filter count badge, and saved searches with search history.
- Rating distribution bar chart and helpful/not-helpful voting on reviews.
- Review image and video attachment support.
- Cookie consent with granular category preferences.

### Changed
- Dashboard assignments and payouts pages migrated from mock data to real API calls.
- Cart persistence bugs fixed (items lost on page reload).
- Duplicate route definitions consolidated; stale routes return 308 redirects.
- Duplicate component definitions removed across the codebase.

### Fixed
- Lesson HTML now sanitised with DOMPurify (`sanitizeHtml` util) before `dangerouslySetInnerHTML`; `javascript:` and `data:` URI schemes blocked; external links get `rel="noopener noreferrer"`. Closes #370.
- Learn page sidebar is responsive on mobile. Closes #377.
- Selected lesson synced to `?lesson=` query param. Closes #376.
- `CountdownTimer` no longer fires `onExpire` repeatedly or early.
- Stale links pointing to non-existent routes removed.
- `StarRating` keyboard selection and missing average display fixed.
- `IntersectionObserver` `entry.id` reference and missing `clearRecentlyViewed` export fixed.
- Playwright e2e specs excluded from Vitest; Vitest timeout raised.
- API base URL evaluation made lazy to support build-time compilation.
- Breadcrumb `BreadcrumbList` JSON-LD hardened against malformed paths.

### Security
- Lesson HTML sanitised with DOMPurify to prevent XSS from instructor-authored content. Closes #370.

---

## [Unreleased – foundations]

### Added
- `Material` type and `MaterialsList` component; `Lesson` type extended with optional `materials` array.
- `NEXT_PUBLIC_API_URL` documented in `.env.example`.
- Centralised API client with Axios, response interceptor, and production URL validation.
- Authentication pages: login with form validation, signup with password strength meter.
- Student dashboard with sidebar, progress tracking, enrolled courses, and multi-step course creation form.
- Certificate verification page at `/certificates/[id]` with Stellar transaction link.
- Instructor dashboard with revenue chart and course management table.
- Course browse page with filter sidebar, responsive grid, and infinite scroll.
- Course detail page with sticky enrollment sidebar and curriculum accordion.
- Video player component.
- Notification system with dropdown and mark-all-read.
- Breadcrumb navigation with SEO `BreadcrumbList` JSON-LD schema.
- Skeleton loading states for cards, dashboard, and course detail.
- 404 and error boundary pages.
- Mobile hamburger navigation with slide-in drawer.
- Open Graph and Twitter Card meta tags on all public pages.
- CI workflow: typecheck, lint, unit tests, and build on every push.

### Changed
- `tsconfig.tsbuildinfo` removed from version control.

[Unreleased]: https://github.com/vally111/Hamplard-frontend/compare/main...HEAD
