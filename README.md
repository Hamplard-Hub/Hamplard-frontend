# Hamplard — Frontend Repo

[![CI](https://github.com/Hamplard-Hub/Hamplard-frontend/actions/workflows/ci.yml/badge.svg)](https://github.com/Hamplard-Hub/Hamplard-frontend/actions/workflows/ci.yml)

> **Next.js 14 frontend for Africa's practical skills online learning platform**

This is **Repo 3 of 3** in the Hamplard project:

| Repo | Description |
|------|-------------|
| `hamplard-contract` | Soroban smart contract — course payments + certificates |
| `hamplard-backend` | NestJS API — content, progress, users |
| `hamplard-frontend` ← you are here | Next.js 14 — student and instructor portal |

---

## Continuous Integration

Every pull request (and push to `main`) runs `.github/workflows/ci.yml`, which has four independent jobs:

| Job | Command |
|---|---|
| Typecheck | `npm run typecheck` |
| Lint | `npm run lint` |
| Unit tests | `npm test` (full Vitest suite) |
| Build | `npm run build` (with placeholder `NEXT_PUBLIC_*` values, no secrets) |

Run the same checks locally before pushing: `npm run typecheck && npm run lint && npm test && npm run build`.

**Branch protection (repository admins):** in *Settings → Branches*, protect `main` and enable *Require a pull request before merging*, *Require status checks to pass before merging* (select **Typecheck**, **Lint**, **Unit tests**, **Build**), and *Require branches to be up to date before merging*.

---

## Pages

| Route | Auth | Description |
|---|---|---|
| `/` | — | Public course marketplace with search and category filters |
| `/auth/login` | — | Freighter wallet connect with student/instructor role selection |
| `/dashboard/courses` | ✓ | Student: enrolled courses. Instructor: redirects to instructor dashboard |
| `/dashboard/courses/:id` | — | Course detail page — overview, curriculum, enroll button |
| `/dashboard/courses/:id/learn` | ✓ | Video player with lesson sidebar, progress tracking, completion |
| `/dashboard/courses/create` | ✓ INSTRUCTOR | Create course form with on-chain registration |
| `/dashboard/instructor` | ✓ INSTRUCTOR | Revenue stats + my courses list |
| `/dashboard/certificates` | ✓ | Student's earned certificates with copy + share links |
| `/certificates/:id` | — | **Public** certificate verification page (no login needed) |
| `/notifications` | ✓ | Notification feed with colour-coded types |

---

## Design System

Hamplard's foundational token system is documented in:

- `src/styles/tokens.css` (source of truth for CSS variables)
- `design-system-tokens.md` (hex/RGB usage notes + WCAG checks)
- `typography-system.md` (modular type scale and semantic text roles)

**Typography:**
- Display headings: Playfair Display (serif)
- Body: DM Sans
- Code/IDs: JetBrains Mono

---

## Key Features

**Public course marketplace** (`/`) — browse, search, and filter active courses by category and level without signing in. The homepage shows a category pill bar with all eight Hamplard skill areas.

**Role-aware login** (`/auth/login`) — the login page has a student/instructor toggle. First-time users pick their role here and it is set on their account.

**Course learn page** (`/dashboard/courses/:id/learn`) — full-screen layout with a lesson sidebar (modules expanded/collapsed, completed lessons marked with checkmarks) and a main content area with the video player. Students click "Mark complete" after each lesson. Progress percentage updates live.

**Certificate verification page** (`/certificates/:id`) — a public, shareable page showing a gold certificate with the student's name, course title, instructor, issue date, and blockchain verification status. Uses server-side rendering for fast sharing.

**Instructor course creation** — three-step flow: fill in course details → upload thumbnail → register on Stellar via Freighter → submit for admin review. The form generates a unique `courseId` automatically.

---

## Setup

```bash
cp .env.example .env.local   # fill in contract ID + backend URL
npm install
npm run dev                   # → http://localhost:3001
```

### Environment variables

| Variable | Required | Default | Purpose |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | Production | `http://localhost:3000/api/v1` | API base URL; the client warns in production if unset. |
| `NEXT_PUBLIC_STELLAR_NETWORK` | No | `testnet` | Stellar network for on-chain actions. |
| `NEXT_PUBLIC_STELLAR_RPC_URL` | On-chain actions | None | Soroban RPC endpoint. |
| `NEXT_PUBLIC_CONTRACT_ID` | On-chain actions | None | Stellar contract used by on-chain actions. |
| `NEXT_PUBLIC_USDC_ADDRESS` | Course creation and pricing | None | USDC asset address. |
| `NEXT_PUBLIC_SITE_URL` | No | `https://hamplard.com` | Canonical site URL. |
| `NEXT_PUBLIC_TWITTER_HANDLE` | No | None | Optional handle; `twitter:site` is omitted when unset. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | No | None | Stripe key; card payments are disabled when unset. |
| `REVALIDATION_SECRET` | No | None | Server-only; `/api/revalidate` returns HTTP 500 when unset. |

Next.js manages `NODE_ENV`; `npm run build:analyze` sets `ANALYZE=true`.

Install [Freighter](https://freighter.app) and switch it to Testnet.

---

## Testing

### Unit & Component Tests (Vitest)

```bash
npm run test
```

### End-to-End Tests (Playwright)

Run all E2E tests across Chromium, Firefox, and WebKit:

```bash
npm run test:e2e
```

Open the Playwright UI for interactive test authoring and debugging:

```bash
npm run test:e2e:ui
```

### Visual Regression Tests

Visual regression tests use Playwright's `toHaveScreenshot` to catch accidental layout changes on the homepage and course detail page. Baseline screenshots are stored in `e2e/screenshots/`.

#### Run visual tests only

```bash
npx playwright test --project=visual
```

This runs tests tagged with `@visual` across three viewports:
- **Mobile**: 375px × 667px
- **Tablet**: 768px × 1024px
- **Desktop**: 1280px × 800px

#### Update baseline screenshots

After making intentional UI changes, regenerate and commit the new baselines:

```bash
npx playwright test --update-snapshots
```

Then commit the updated files in `e2e/screenshots/` to the repository.

> **Note:** Baseline screenshots must be committed to the repo before CI can pass. Run `--update-snapshots` locally on the same OS/architecture used by CI (Ubuntu Linux) to avoid platform-specific rendering differences.

#### CI Integration

Visual regression tests run automatically in GitHub Actions on every push and pull request. If a visual diff is detected, the CI job will fail and upload:
- The Playwright HTML report (with side-by-side diffs)
- Test traces for debugging

### Continuous Integration

Every pull request runs the `ci` workflow (`.github/workflows/ci.yml`), which executes these steps in order and fails on the first error:

1. `npm ci`
2. `npm run typecheck`
3. `npm run lint`
4. `npm test`
5. `npm run build`

Run the same commands locally before opening a PR. `~/.npm` and `.next/cache` are cached between runs.

**Required checks:** `ci` must pass before a PR can be merged. Maintainers should enable it under **Settings → Branches → Branch protection rules → Require status checks to pass before merging**.

Every push and pull request also runs the `contract-spec` workflow (`.github/workflows/contract-spec.yml`), which fails if the pinned contract spec and the generated TypeScript bindings disagree. It needs no `npm install` — see [Contract Interface](#contract-interface-generated-bindings).

---

## Contract Interface (generated bindings)

Every Soroban call is built from **generated TypeScript bindings**. Nothing outside the generated code constructs `xdr.ScVal`, so a contract signature change is a compile error (or a CI failure) instead of a silent runtime break.

| File | Role |
|------|------|
| `contracts/hamplard.spec.json` | Pinned contract spec (`specVersion` + SHA-256) — the single source of truth for every entry point the frontend calls |
| `src/lib/stellar/generated/hamplard-contract.ts` | Generated bindings: typed argument interfaces and `xdr.ScVal` encoders. **Never edit by hand** |
| `scripts/generate-contract-bindings.mjs` | Generator — plain Node, no dependencies |
| `scripts/check-contract-spec-drift.mjs` | Drift check run by CI (`npm run spec:check`) |
| `src/lib/stellar/contract.ts` | Transport only (simulate → sign → submit); it calls `createHamplardClient()` from the bindings |

### Changing a contract signature

1. Update `contracts/hamplard.spec.json` to match the contract (function name, params, types) and bump `specVersion`.
2. Regenerate the bindings: `npm run spec:generate`
3. Verify: `npm run spec:check && npm test`
4. Commit **the spec and the generated file together** — CI rejects any PR where they disagree.

Supported spec types: `address`, `string`, `symbol`, `bool`, `u32`, `i32`, `u64`, `i64`, `u128`, `i128`, `bytes`, `vec<T>`. Anything else fails generation with instructions rather than emitting a wrong encoding.

---

## License

MIT
TODO: Add and Configure robots.txt

1. Project Discovery

1. [ ] Inspect the repository structure.
2. [ ] Confirm the project uses Next.js.
3. [ ] Confirm the project uses Next.js 14.
4. [ ] Confirm the project uses the App Router.
5. [ ] Locate the "src/app" directory.
6. [ ] Confirm "src/app" contains the application routes.
7. [ ] Check whether a "robots.ts" file already exists.
8. [ ] Check whether a "robots.txt" file already exists.
9. [ ] Check whether another robots implementation exists elsewhere.
10. [ ] Search for existing Metadata API usage.
11. [ ] Search for existing "MetadataRoute" imports.
12. [ ] Search for an existing sitemap implementation.
13. [ ] Locate "src/app/sitemap.ts" if present.
14. [ ] Review the existing sitemap configuration.
15. [ ] Confirm the canonical site domain.
16. [ ] Confirm the required sitemap URL.
17. [ ] Review the project's route structure.
18. [ ] Identify dashboard routes.
19. [ ] Identify checkout routes.
20. [ ] Identify API routes.
21. [ ] Identify authentication routes.
22. [ ] Identify Next.js internal routes.
23. [ ] Identify public course routes.
24. [ ] Identify category routes.
25. [ ] Identify the about page.
26. [ ] Identify the teach page.
27. [ ] Identify the teams page.
28. [ ] Review existing route conventions.
29. [ ] Review existing tests.
30. [ ] Review existing build scripts.
31. [ ] Review existing development scripts.
32. [ ] Review linting configuration.
33. [ ] Review TypeScript configuration.
34. [ ] Confirm no custom robots middleware already exists.
35. [ ] Confirm no static robots file conflicts with the new route.
36. [ ] Check Git working tree status.
37. [ ] Confirm the task can be implemented without unrelated changes.
38. [ ] Identify the issue number for the PR.
39. [ ] Record the required PR closing statement.
40. [ ] Define the implementation scope.

2. robots.ts Creation

41. [ ] Create a new file at "src/app/robots.ts".
42. [ ] Use the Next.js Metadata API.
43. [ ] Import "MetadataRoute" from "next".
44. [ ] Use the "MetadataRoute.Robots" type.
45. [ ] Define the robots function.
46. [ ] Ensure the function returns the correct robots metadata structure.
47. [ ] Keep the implementation server-side compatible.
48. [ ] Avoid client-side directives.
49. [ ] Do not add unnecessary dependencies.
50. [ ] Do not create a custom API route for robots.txt.
51. [ ] Do not manually construct the robots.txt response.
52. [ ] Use the App Router MetadataRoute implementation.
53. [ ] Keep the file limited to robots configuration.
54. [ ] Add appropriate typing.
55. [ ] Ensure TypeScript can infer the return structure correctly.
56. [ ] Ensure the implementation follows Next.js 14 conventions.
57. [ ] Ensure the generated route is "/robots.txt".
58. [ ] Ensure no additional route handler is required.
59. [ ] Confirm Next.js generates the response automatically.
60. [ ] Keep the implementation readable.
61. [ ] Keep the implementation minimal.
62. [ ] Avoid unnecessary comments.
63. [ ] Avoid hard-coded route logic outside the robots configuration.
64. [ ] Avoid introducing unrelated metadata changes.
65. [ ] Verify the file is located exactly under "src/app".
66. [ ] Verify the filename is exactly "robots.ts".
67. [ ] Verify the file extension is TypeScript.
68. [ ] Verify the implementation exports the robots function correctly.
69. [ ] Verify the implementation uses "MetadataRoute.Robots".
70. [ ] Confirm the basic implementation compiles.

3. Allow Rules

71. [ ] Configure the root path "/" as allowed.
72. [ ] Configure "/courses" as allowed.
73. [ ] Configure "/courses/*" as allowed.
74. [ ] Configure "/categories/*" as allowed.
75. [ ] Configure "/about" as allowed.
76. [ ] Configure "/teach" as allowed.
77. [ ] Configure "/teams" as allowed.
78. [ ] Ensure the root public site remains crawlable.
79. [ ] Ensure the courses landing page remains crawlable.
80. [ ] Ensure course detail pages remain crawlable.
81. [ ] Ensure category pages remain crawlable.
82. [ ] Ensure the about page remains crawlable.
83. [ ] Ensure the teach page remains crawlable.
84. [ ] Ensure the teams page remains crawlable.
85. [ ] Confirm wildcard syntax is represented correctly.
86. [ ] Confirm "/courses/*" covers course detail routes.
87. [ ] Confirm "/categories/*" covers category detail routes.
88. [ ] Avoid accidentally disallowing public pages.
89. [ ] Avoid adding unrelated public routes to the allowlist.
90. [ ] Preserve the exact required allowlist.
91. [ ] Confirm "/" is not accidentally overridden by a broad disallow.
92. [ ] Confirm public pages can still be crawled.
93. [ ] Confirm public course content can be discovered.
94. [ ] Confirm category content can be discovered.
95. [ ] Confirm the allow rules generate valid robots directives.
96. [ ] Confirm rules are compatible with search-engine parsing.
97. [ ] Confirm wildcard behavior is valid.
98. [ ] Ensure no duplicate allow directives are generated unnecessarily.
99. [ ] Ensure the final output reflects the intended public routes.
100. [ ] Document any framework-specific wildcard representation if necessary.

4. Disallow Rules

101. [ ] Configure "/dashboard/*" as disallowed.
102. [ ] Configure "/checkout" as disallowed.
103. [ ] Configure "/api/*" as disallowed.
104. [ ] Configure "/auth/*" as disallowed.
105. [ ] Configure "/_next/" as disallowed.
106. [ ] Ensure dashboard pages cannot be crawled.
107. [ ] Ensure dashboard subroutes cannot be crawled.
108. [ ] Ensure checkout is excluded from crawling.
109. [ ] Ensure API routes are excluded from crawling.
110. [ ] Ensure API subroutes are excluded from crawling.
111. [ ] Ensure authentication routes are excluded from crawling.
112. [ ] Ensure authentication subroutes are excluded from crawling.
113. [ ] Ensure Next.js internal assets are excluded where required.
114. [ ] Confirm the dashboard wildcard is represented correctly.
115. [ ] Confirm the API wildcard is represented correctly.
116. [ ] Confirm the authentication wildcard is represented correctly.
117. [ ] Confirm the "/_next/" path is represented correctly.
118. [ ] Ensure no public route is accidentally disallowed.
119. [ ] Avoid broad disallow rules such as "/".
120. [ ] Avoid disallowing "/courses".
121. [ ] Avoid disallowing "/categories".
122. [ ] Avoid disallowing "/about".
123. [ ] Avoid disallowing "/teach".
124. [ ] Avoid disallowing "/teams".
125. [ ] Confirm the checkout path is specifically excluded.
126. [ ] Confirm dashboard paths are excluded before crawling.
127. [ ] Confirm API paths are excluded before crawling.
128. [ ] Confirm auth paths are excluded before crawling.
129. [ ] Confirm internal Next.js paths are excluded.
130. [ ] Verify disallow rules match the acceptance criteria.

5. User-Agent Configuration

131. [ ] Configure the robots policy for all search-engine crawlers.
132. [ ] Use the appropriate wildcard user-agent configuration.
133. [ ] Ensure the rules apply to general crawlers.
134. [ ] Ensure the rules are not limited to a single search engine.
135. [ ] Ensure the generated output contains the intended user-agent directive.
136. [ ] Avoid creating unnecessary crawler-specific rules.
137. [ ] Avoid duplicate user-agent sections.
138. [ ] Confirm the allow rules apply to the intended crawler group.
139. [ ] Confirm the disallow rules apply to the intended crawler group.
140. [ ] Confirm the output remains standards-compatible.
141. [ ] Keep crawler configuration simple.
142. [ ] Avoid adding unsupported directives.
143. [ ] Avoid adding crawl-delay unless explicitly required.
144. [ ] Avoid adding host directives.
145. [ ] Avoid adding unrelated SEO configuration.
146. [ ] Confirm the user-agent configuration is generated correctly.
147. [ ] Confirm the final output is readable.
148. [ ] Confirm crawlers can interpret the rules.
149. [ ] Confirm the implementation matches Next.js MetadataRoute behavior.
150. [ ] Document the intended crawler scope if project documentation requires it.

6. Sitemap Configuration

151. [ ] Add the sitemap URL to the robots configuration.
152. [ ] Use "https://hamplard.com/sitemap.xml".
153. [ ] Ensure the sitemap URL is absolute.
154. [ ] Ensure the URL uses HTTPS.
155. [ ] Ensure the hostname is exactly "hamplard.com".
156. [ ] Ensure the path is exactly "/sitemap.xml".
157. [ ] Ensure the sitemap directive is generated.
158. [ ] Ensure the sitemap appears in "/robots.txt".
159. [ ] Confirm there are no typos in the domain.
160. [ ] Confirm there is no trailing whitespace.
161. [ ] Confirm the sitemap URL is not relative.
162. [ ] Confirm the sitemap URL is not accidentally duplicated.
163. [ ] Check whether an existing sitemap implementation uses the same domain.
164. [ ] Keep robots and sitemap configuration consistent.
165. [ ] Verify the sitemap directive follows the generated robots syntax.
166. [ ] Confirm search engines can identify the sitemap.
167. [ ] Confirm the sitemap directive is not placed inside an invalid user-agent rule.
168. [ ] Confirm the generated output contains exactly the required sitemap.
169. [ ] Avoid adding unrelated sitemap URLs.
170. [ ] Verify the sitemap requirement is fully satisfied.

7. Local Development Validation

171. [ ] Start the Next.js development server.
172. [ ] Confirm the application starts without errors.
173. [ ] Open "/robots.txt".
174. [ ] Confirm "/robots.txt" returns HTTP 200.
175. [ ] Confirm the response is plain text.
176. [ ] Confirm the generated content is not HTML.
177. [ ] Confirm the user-agent directive exists.
178. [ ] Confirm the root allow rule exists.
179. [ ] Confirm the courses allow rule exists.
180. [ ] Confirm course wildcard behavior is represented.
181. [ ] Confirm categories wildcard behavior is represented.
182. [ ] Confirm "/about" is allowed.
183. [ ] Confirm "/teach" is allowed.
184. [ ] Confirm "/teams" is allowed.
185. [ ] Confirm dashboard is disallowed.
186. [ ] Confirm checkout is disallowed.
187. [ ] Confirm API is disallowed.
188. [ ] Confirm auth is disallowed.
189. [ ] Confirm "/_next/" is disallowed.
190. [ ] Confirm the sitemap URL is present.
191. [ ] Confirm the sitemap URL is correct.
192. [ ] Confirm there are no unexpected directives.
193. [ ] Confirm there are no duplicate directives.
194. [ ] Confirm there are no TypeScript runtime errors.
195. [ ] Confirm hot reload detects changes if applicable.
196. [ ] Confirm the generated robots output updates after changes.
197. [ ] Test the route after restarting the dev server.
198. [ ] Test the route in a clean browser request.
199. [ ] Test the route using an HTTP client if available.
200. [ ] Record the final generated output for review.

8. Automated Testing

201. [ ] Search for existing metadata route tests.
202. [ ] Determine the project's preferred testing approach.
203. [ ] Add a test for "/robots.txt".
204. [ ] Verify the route exists.
205. [ ] Verify the route returns successfully.
206. [ ] Verify the output contains the user-agent directive.
207. [ ] Verify the root path is allowed.
208. [ ] Verify "/courses" is allowed.
209. [ ] Verify course wildcard paths are allowed.
210. [ ] Verify category wildcard paths are allowed.
211. [ ] Verify "/about" is allowed.
212. [ ] Verify "/teach" is allowed.
213. [ ] Verify "/teams" is allowed.
214. [ ] Verify "/dashboard/*" is disallowed.
215. [ ] Verify "/checkout" is disallowed.
216. [ ] Verify "/api/*" is disallowed.
217. [ ] Verify "/auth/*" is disallowed.
218. [ ] Verify "/_next/" is disallowed.
219. [ ] Verify the sitemap URL is included.
220. [ ] Verify the exact sitemap URL.
221. [ ] Verify no required allow rule is missing.
222. [ ] Verify no required disallow rule is missing.
223. [ ] Verify the response format.
224. [ ] Verify the generated robots configuration is deterministic.
225. [ ] Ensure tests do not depend on production infrastructure.
226. [ ] Ensure tests do not require external network access.
227. [ ] Ensure tests are repeatable.
228. [ ] Ensure tests use the project's existing testing conventions.
229. [ ] Add regression coverage for future changes.
230. [ ] Confirm the tests pass locally.

9. TypeScript & Build Verification

231. [ ] Run the project's type-check command.
232. [ ] Confirm "robots.ts" passes TypeScript validation.
233. [ ] Confirm the "MetadataRoute.Robots" type is valid.
234. [ ] Confirm there are no implicit "any" errors.
235. [ ] Confirm there are no unused imports.
236. [ ] Confirm there are no unused variables.
237. [ ] Run the project linter.
238. [ ] Fix any lint errors caused by the new file.
239. [ ] Run formatting checks.
240. [ ] Format the new file according to project standards.
241. [ ] Run the production build.
242. [ ] Confirm the build completes successfully.
243. [ ] Confirm "/robots.txt" is generated correctly by the production build.
244. [ ] Confirm the App Router recognizes the metadata route.
245. [ ] Confirm no route conflicts occur.
246. [ ] Confirm no existing sitemap functionality breaks.
247. [ ] Confirm no existing pages break.
248. [ ] Confirm no unrelated build warnings are introduced.
249. [ ] Review the final build output.
250. [ ] Confirm the implementation is production-ready.

10. Final Review & PR

251. [ ] Review the complete Git diff.
252. [ ] Confirm only intended files were changed.
253. [ ] Confirm "src/app/robots.ts" is included.
254. [ ] Confirm ".env" files were not modified unnecessarily.
255. [ ] Confirm no generated files were accidentally committed.
256. [ ] Confirm no dependencies were added unnecessarily.
257. [ ] Confirm no unrelated refactoring was included.
258. [ ] Confirm the implementation follows Next.js 14.
259. [ ] Confirm the implementation uses "MetadataRoute.Robots".
260. [ ] Confirm App Router requirements are satisfied.
261. [ ] Confirm all public pages are allowed.
262. [ ] Confirm all specified private paths are disallowed.
263. [ ] Confirm the sitemap URL is correct.
264. [ ] Confirm "/robots.txt" works in development.
265. [ ] Confirm "/robots.txt" works in production build validation.
266. [ ] Confirm automated tests pass.
267. [ ] Confirm linting passes.
268. [ ] Confirm type checking passes.
269. [ ] Confirm build passes.
270. [ ] Confirm acceptance criteria are fully satisfied.

11. PR Description

271. [ ] Create the pull request.
272. [ ] Use a clear PR title.
273. [ ] Summarize the robots.txt implementation.
274. [ ] Mention that the App Router Metadata API is used.
275. [ ] Mention the public routes that remain crawlable.
276. [ ] Mention the private routes that are disallowed.
277. [ ] Mention the sitemap configuration.
278. [ ] Mention "/robots.txt" validation.
279. [ ] Mention automated test coverage.
280. [ ] Include the required issue-closing syntax.
281. [ ] Replace "[issue_id]" with the actual issue number.
282. [ ] Ensure the PR description contains "Closes #[issue_id]".
283. [ ] Ensure the closing syntax is not accidentally written as plain placeholder text.
284. [ ] Verify GitHub recognizes the issue-closing syntax.
285. [ ] Include testing performed.
286. [ ] Include build/type-check results.
287. [ ] Include any relevant screenshots or output if required.
288. [ ] Confirm the PR description is concise.
289. [ ] Confirm the PR description accurately describes the changes.
290. [ ] Confirm no unrelated work is mentioned as completed.

12. Final Acceptance Checklist

291. [ ] "src/app/robots.ts" exists.
292. [ ] "MetadataRoute.Robots" is used.
293. [ ] "/robots.txt" returns the expected content.
294. [ ] Dashboard routes are disallowed.
295. [ ] API routes are disallowed.
296. [ ] Authentication routes are disallowed.
297. [ ] Checkout is disallowed.
298. [ ] Public pages are allowed.
299. [ ] "https://hamplard.com/sitemap.xml" is included.
300. [ ] PR description contains "Closes #[issue_id]" and the task is ready for review.
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}

# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
# Coordinator Ethereum Listener — Deterministic Range Splitting & Safe Checkpointing

## Overview

Ethereum RPC providers enforce heterogeneous and often undocumented maximum block-range limits for `eth_getLogs` queries. Some providers limit ranges by block span (for example, 1,000, 2,000, or 10,000 blocks), others by the number of returned log entries (for example, 10,000 logs per response), and others by dynamic query execution timeouts.

Previously, when a log query failed, retrying the exact same block range caused the listener to stall indefinitely or loop against a hard provider limit. This README documents how to replace static range retries with a **deterministic range splitter** featuring bounded retries, strict error classification, explicit handling of empty successful ranges, and atomic checkpoint advancement.

---

## Table of Contents

1. [Problem Statement & Design Goals](#1-problem-statement--design-goals)
2. [Step 1: Inspect Existing Range Selection & Retry Helpers](#2-step-1-inspect-existing-range-selection--retry-helpers)
3. [Step 2: Error Classification Taxonomy](#3-step-2-error-classification-taxonomy)
4. [Step 3: Deterministic Range Splitter Architecture](#4-step-3-deterministic-range-splitter-architecture)
5. [Step 4: Safe Checkpoint Persistence Model](#5-step-4-safe-checkpoint-persistence-model)
6. [Edge Cases & Operational Behavior](#6-edge-cases--operational-behavior)
7. [Testing Strategy & Verification Matrix](#7-testing-strategy--verification-matrix)
8. [Observability & Metrics](#8-observability--metrics)
9. [Acceptance Criteria Checklist](#9-acceptance-criteria-checklist)

---

## 1. Problem Statement & Design Goals

When the Coordinator Ethereum listener polls for contract events between `fromBlock` and `toBlock`, a naive implementation sends a single `eth_getLogs` call and retries it identically on failure. Under heterogeneous RPC providers, this introduces three failure modes:

1. **Non-convergent retry loops:** A query spanning 5,000 blocks rejected for exceeding a 2,000-block limit will fail on every retry until the process crashes or operators intervene.
2. **Conflated error semantics:** Treating a range-limit rejection the same as a transient network drop (or worse, a local ABI decoding bug) leads to wasted backoff time or unnecessary splitting on non-recoverable errors.
3. **Checkpoint corruption:** Advancing the persisted block cursor prematurely—or skipping a subrange that failed—permanently drops on-chain events from the Coordinator's state.

### Design Goals

- **Deterministic forward progress:** Any rejected range that can be split is deterministically bisected (`mid = from + floor((to - from) / 2)`) into bounded subranges until it succeeds or reaches a singleton block (`from == to`).
- **Strict error separation:** Provider range limits, transient transport failures, and contract/log parsing errors follow distinct handling paths.
- **Bounded retries:** Transient transport errors use a capped retry budget with backoff; splitting does not infinitely recurse.
- **Empty range clarity:** A successful RPC response with `logs.length === 0` is a valid terminal state for that subrange and allows checkpoint advancement.
- **Zero skipped blocks:** The persisted checkpoint only advances after **every** block in a contiguous range has been fetched, parsed, and processed successfully.

---

## 2. Step 1: Inspect Existing Range Selection & Retry Helpers

Before introducing the splitter, audit the Coordinator Ethereum listener codebase to locate:

1. **Range selection logic:**
   - How `fromBlock` is read from the checkpoint store (last persisted block + 1, or configured start block).
   - How `toBlock` is capped (head block minus confirmation depth, and any static `maxBlockRange` config).
2. **RPC client and retry helpers:**
   - Where `eth_getLogs` (or library equivalents like `provider.getLogs` / `viem.getLogs`) is called.
   - How existing retry middleware wraps RPC calls (ensure the range splitter sits *outside* or *coordinates with* the transport retry helper so you do not multiply retries exponentially).
3. **Log decoding and event handler pipeline:**
   - Where raw RPC logs are parsed against the contract ABI.
   - Confirm that parsing errors throw a distinct error type rather than being swallowed or wrapped as generic RPC errors.
4. **Checkpoint persistence:**
   - Where the last processed block number is written to storage (DB, file, or KV store).
   - Verify whether checkpoint writes are currently executed per batch, per log, or per poll cycle.

---

## 3. Step 2: Error Classification Taxonomy

The listener must classify every failure into one of three mutually exclusive categories before deciding whether to split, retry, or fail fast.

| Category | Typical Causes / Signals | Required Action |
| :--- | :--- | :--- |
| **1. Range-Limit Error** (`RANGE_LIMIT`) | JSON-RPC error codes (`-32005`, `-32602` with range text), HTTP 413, provider messages matching patterns like `"query returned more than"`, `"block range is too wide"`, `"exceeds max block range"`, `"response size exceeded"`, `"limit exceeded"`. | **Split deterministically.** Do not burn transport retries on the same oversized range. If already a singleton (`from == to`), escalate as fatal/unrecoverable for that block. |
| **2. Transport / Transient Error** (`TRANSPORT`) | Network timeouts (`ETIMEDOUT`, `ECONNRESET`), HTTP `429` (rate limit), HTTP `502`/`503`/`504`, provider node temporarily out of sync. | **Retry same subrange** with bounded exponential backoff + jitter up to `maxTransportRetries`. If retries exhaust, abort the poll cycle without advancing the checkpoint. |
| **3. Parsing / Domain Error** (`PARSING`) | ABI decoding failure, unknown event signature, malformed log topic/data, schema validation error, downstream DB write failure. | **Do not split and do not blindly retry.** Fail immediately and halt checkpoint advancement so the bad log or bug is surfaced and never skipped. |

### Classification Helper (Reference Interface)

```ts
export type ListenerErrorKind = 'RANGE_LIMIT' | 'TRANSPORT' | 'PARSING' | 'UNKNOWN';

export interface ClassifiedError {
  kind: ListenerErrorKind;
  original: unknown;
  message: string;
}

const RANGE_LIMIT_PATTERNS = [
  /query returned more than/i,
  /exceeds? max(imum)? (block )?range/i,
  /block range (is )?too (wide|large)/i,
  /response size exceeded/i,
  /log response size/i,
  /too many results/i,
];

export function classifyRpcError(err: unknown): ClassifiedError {
  const message = extractMessage(err);
  const code = extractCode(err);

  if (code === -32005 || RANGE_LIMIT_PATTERNS.some((re) => re.test(message))) {
    return { kind: 'RANGE_LIMIT', original: err, message };
  }

  if (isTransientTransportError(err, code, message)) {
    return { kind: 'TRANSPORT', original: err, message };
  }

  if (isParsingError(err)) {
    return { kind: 'PARSING', original: err, message };
  }

  return { kind: 'UNKNOWN', original: err, message };
}
