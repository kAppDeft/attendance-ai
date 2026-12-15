# Requirements

Source: [assessment brief](originals/2026-12-14-assessment-brief.md). "Brief 1/2/3/Bonus" is the numbered item it comes from.

| ID | Requirement | Done when | Source |
|---|---|---|---|
| FR-1 | Sign in as admin or teacher | Each seeded login reaches the app; a signed-out visitor is sent to the login page | Implied by "teachers and administrators" |
| FR-2 | Manage classes | Admin creates, edits and archives a class and assigns its teacher | Brief 1 |
| FR-3 | Manage students | Admin creates, edits, archives a student and changes their class; earlier attendance stays with the old class, whose teacher can still correct it | Brief 1 |
| FR-4 | Daily attendance | A teacher opens a class and date, sets every student's status, saves, reloads and sees the same values | Brief 1 |
| FR-5 | Quick insights | The home screen shows today's present, absent, late, excused and not-marked counts for each class the user can see | "pull quick insights" |
| FR-6 | Read over MCP | An MCP client with a valid token lists classes, finds students, reads a day and gets percentages | Brief 2 |
| FR-7 | Update over MCP | `mark_attendance` saves records that then show on the web screen | Brief 2 |
| FR-8 | Ask in chat | "Who was absent in 5A today?" returns the names held in the database | Brief 3 |
| FR-9 | Update in chat | "Mark everyone in 5A present except Rahul" asks which Rahul and his status, then shows a card listing every change; Confirm saves it, Cancel changes nothing | Brief 3 |
| FR-10 | Chat reaches data only through MCP | With the MCP server switched off, chat says it cannot reach attendance and shows no data | Brief 3, "via the MCP server" |
| FR-11 | Second, external MCP | "Email the parents of today's absentees in 5A" drafts the emails, asks for confirmation, then sends them | Bonus |
| FR-12 | Landing page with a scroll-driven camera scene (NEW, 14 December 2026) | Scrolling down and up moves the camera forwards and backwards with no jumps; with reduced motion on, the same text shows over still pictures | [UI direction](originals/2026-12-14-ui-direction.md) |
| FR-13 | App screens in the supplied dashboard style (NEW, 14 December 2026) | Home, attendance board and reports use the supplied design with database figures; no sales content remains | [UI direction](originals/2026-12-14-ui-direction.md) |
| FR-14 | Streaming chat panel on every signed-in screen (NEW, 14 December 2026) | Reply text appears as it is written; after Confirm, the screen behind shows the new status without a manual reload | "advanced in UI as well as functionality" |
| NFR-1 | Permissions | A teacher asking for another teacher's class gets "not found" on the web, over MCP and in chat | "teachers and administrators" |
| NFR-2 | Works without keys | With no AI key the web app and MCP server work fully; with no email MCP set, chat works without email | Our rule |
| NFR-3 | Change history | Every status change records who, when, old value, new value and whether it came from web or MCP | Our rule |
