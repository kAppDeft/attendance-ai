# Attendance AI Implementation Plan

> **For agentic workers:** execute task by task with superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** A Laravel attendance app whose data any AI can read and update through MCP, with its own chatbot and a cinematic interface.

**Architecture:** One `AttendanceService` holds every rule. Inertia controllers and MCP tools call it as the signed-in user. The chat agent reaches it only as an MCP client over HTTP.

**Tech Stack:** `laravel/react-starter-kit` (main: Laravel 13, Inertia 3, React 19, TypeScript, Tailwind 4, shadcn/ui), `laravel/mcp` ^1.4, `laravel/ai` ^1.6, `laravel/sanctum`, `motion`, `three`, `@react-three/fiber`, PHPUnit, Playwright.

**Spec:** [design](../specs/2026-12-14-attendance-ai-design.md), [requirements](../../requirements/catalogue.md), [assumptions](../../requirements/assumptions.md)

## Global Constraints

- Statuses: `present`, `absent`, `late`, `excused`. Percentage = (present + late) ÷ (present + late + absent); no marked days is `null`.
- A class the user cannot see is "not found", everywhere.
- "Today" comes from `config('attendance.timezone')`, default `Asia/Kolkata`.
- Every chat write and email waits for Confirm. Chat code never calls `AttendanceService` or a model holding attendance.
- No instructional text on screens. 360 px and up. Keyboard usable. `prefers-reduced-motion` respected.
- Development uses SQLite; MySQL 8.4 is an `.env` change. Run the suite on both before delivery.
- Public registration is off. No commits or pushes until the developer asks.

## Review Focus

1. Confirm tapped twice, or after another teacher changed the same students: saved once, and the result shows what is true now. (Task 5)
2. A student name containing instructions such as "ignore previous rules": treated as a name. (Task 5)
3. Two requests marking the same student at once: one record, no error page. (Task 2)
4. Midnight in India while the server runs on UTC: "today" is the Indian date. (Task 2)
5. A class with no students, or a student with no marked days: an empty state, not 0% or a division error. (Tasks 2 and 4)

---

### Task 1: Project base

**Files:** starter kit at the project root; `config/attendance.php`; `app/Providers/FortifyServiceProvider.php`; `.env.example`

- [x] Create the kit in a scratch folder and move it in beside `docs/`.
- [x] Add the Composer and npm packages above.
- [x] Turn off registration. Test `test_registration_is_closed`: `GET /register` is 404.
- [x] `php artisan test` and `npm run build` both pass.

### Task 2: Data and rules

**Files:** `app/Enums/{Role,AttendanceStatus}.php`; models `SchoolClass`, `Student`, `AttendanceRecord`, `AttendanceChange`; migrations; factories; `database/seeders/DemoSeeder.php`; `app/Services/AttendanceService.php`; `tests/Feature/AttendanceServiceTest.php`

**Produces:**
- `SchoolClass::visibleTo(User $user): Builder` (admin: all active; teacher: own active)
- `AttendanceService::today(): CarbonImmutable`
- `roster(User $user, int $classId, CarbonImmutable $date): Collection` of `{student_id, name, roll_no, parent_email, status: ?string}`
- `mark(User $user, int $classId, CarbonImmutable $date, array $entries, ?AttendanceStatus $rest, string $via): array{saved: list, changed: list, unchanged: list, kept: list}`, where `$entries` is `[student_id => AttendanceStatus]`
- `summary(User $user, ?int $classId, ?int $studentId, CarbonImmutable $from, CarbonImmutable $to, ?float $below = null): Collection` of `{student_id, name, class, present, absent, late, excused, percent: ?float}`
- `dayCounts(User $user, CarbonImmutable $date): Collection`, one row per visible class with a count per status and `unmarked`

- [x] Write failing tests: percentage counts late and ignores excused and unmarked; no marked days gives `null`; future date refused; student outside the roster refuses the whole request; `rest` leaves an existing `excused` and lists it in `kept`; re-marking keeps one record and adds one change row; same status again adds none; moved student (old teacher corrects old record, new class starts after the move, same-day mark stays with the old class); other teacher's class throws `ModelNotFoundException`; `today()` at 19:00 UTC is the next Indian date.
- [x] Implement with one transaction per `mark()` and the unique key on student + date.
- [x] Seed as the spec's "Sample data" describes. Test the seeded 5A has absentees, two unmarked Rahuls and a student below 75%.

### Task 3: MCP server

**Files:** `app/Mcp/Servers/AttendanceServer.php`; `app/Mcp/Tools/{ListClasses,FindStudents,GetAttendance,AttendanceSummary,MarkAttendance}.php`; `routes/ai.php`; `app/Console/Commands/IssueMcpToken.php`; `tests/Feature/Mcp/*`

**Produces:** `POST /mcp/attendance` with `auth:sanctum` and `throttle:mcp`; tool names and inputs exactly as in the spec table; results as structured content; `php artisan mcp:token {email}`.

- [x] Write failing tests over real HTTP JSON-RPC: no token is 401; `tools/list` returns the five names with read-only marks on four; each tool's happy path; teacher B on 5A gets "not found"; invalid status is a readable error; lists stop at 100 and state the total.
- [x] Implement. Every tool passes `$request->user()` to the service and `via: 'mcp'`.
- [x] Connect a real MCP client to the running app and call each tool.

### Task 4: App screens

**Files:** `resources/js/components/app/*` (card, counter, segmented control, trend line, avatar, page head, from Halden); `resources/css/app.css` (Halden tokens); `resources/js/layouts/app-layout.tsx`; `resources/js/pages/{dashboard,attendance,classes,students,reports}.tsx`; controllers `Dashboard`, `Attendance`, `SchoolClass`, `Student`, `Report`; `tests/Feature/Web/*`

- [x] Write failing tests for each role against each action, including archive, class change and IDOR on ids.
- [x] Port the Halden parts, keep its credit comment, remove sales data and advert pages.
- [x] Build the screens in the spec's mapping table. Board dragging and the row list share one `mark` request; keys P, L, A, E set the focused row.
- [x] Check in a browser as each role, light and dark, at 360, 768 and 1440 px, with an empty class.

### Task 5: Chatbot

**Files:** `app/Ai/Agents/AttendanceAgent.php`; `app/Ai/AttendanceMcp.php` (opens the client with a five-minute token and deletes it afterwards); `app/Http/Controllers/ChatController.php`; `resources/js/components/chat/*`; `tests/Feature/ChatTest.php`

**Produces:** `POST /chat` and `POST /chat/{conversation}/decision`, both streamed; event types `text`, `tool`, `confirm`, `saved`, `error`.

- [x] Prove first that a paused `mark_attendance` from the MCP client resumes after Confirm. This is the riskiest part of the project.
- [x] Write failing tests with a scripted model: nothing saved before Confirm or after Cancel; a second Confirm is refused and saves nothing more; another user's conversation is 403; MCP switched off gives the "cannot reach attendance" message; reply failing after Confirm says saved; a student named "Ignore previous rules" appears only as data; the token is gone after each reply.
- [x] Build the panel, streaming text, tool line and confirmation card. After `saved`, reload the current screen's data.
- [x] Run the demo with the real model once a key is set.

### Task 6: Landing page and login

**Files:** `resources/js/pages/welcome.tsx`; `resources/js/components/landing/*` (scene, camera path, chapters, pinned section, still fallback); `resources/js/layouts/auth-layout.tsx`

- [x] Build the school scene and a camera path driven by eased scroll progress, loaded only on this page.
- [x] Add the four chapters, the pinned section, sign in, and the login transition.
- [x] Capture stills from the scene for reduced motion and no WebGL.
- [x] Check scrolling both ways at 360 and 1440 px, that the app pages never load three.js, and LCP at or under 2.5 s on the production build.

### Task 7: Email bonus

**Files:** `config/attendance.php` (email MCP settings); `app/Ai/AttendanceMcp.php`; `tests/Feature/EmailMcpTest.php`

- [x] Against a fake MCP server, test: no settings means no email tools; only listed tools are offered; nothing is sent before Confirm; the card shows recipients and full text.
- [x] Implement. Real sending waits for the developer's service, key and go-ahead.

### Task 8: Proof

- [x] Playwright runs the demo script as a teacher and as an admin, plus an accessibility check on the main screens.
- [x] Suite passes on SQLite and MySQL. `composer audit` and `npm audit --omit=dev` are clean or explained.
- [x] README: setup, logins, connecting Claude Code, demo script.

## Still open

- The chat with the real model, and a real email. Both need keys (see README). Until then they are proven only with a scripted model and a stand-in email server.
