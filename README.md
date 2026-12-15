# Rollcall

Class attendance you can mark by hand, or by asking. A Laravel app with three parts:

1. **Web app.** Classes, students, daily attendance and reports, for admins and teachers.
2. **MCP server** at `/mcp/attendance`. Five tools let any AI read and update attendance, with the same permissions as the person whose token it uses.
3. **AI chat** inside the app. It reaches attendance only through that MCP server, and can also use an email provider's MCP server (the bonus).

## Run it

Needs PHP 8.4.1 or newer with SQLite, Composer, and Node 22.

```bash
composer setup
php artisan db:seed
PHP_CLI_SERVER_WORKERS=4 php artisan serve --no-reload
```

Open http://localhost:8000. The workers matter: the chat calls this same app over HTTP, and with one worker it would wait for itself.

| Login | Password | Sees |
|---|---|---|
| `admin@example.com` | `password` | everything, and can add, edit and archive |
| `vikram@example.com` | `password` | classes 5A and 5B |
| `leela@example.com` | `password` | class 6A |

All students are invented. `php artisan migrate:fresh --seed` deletes everything and loads the sample data again.

## Turn on the chat

Set in `.env`, then restart the server:

```ini
ANTHROPIC_API_KEY=...
```

`APP_URL` must be the address the app really runs on, because the chat finds the MCP server there. `ATTENDANCE_MCP_URL` overrides it. Each message is a paid API call.

| Setting | Default | |
|---|---|---|
| `CHAT_MODEL` | `claude-opus-5-5` | |
| `CHAT_EFFORT` | `medium` | lower is cheaper and faster |
| `CHAT_MESSAGES_PER_MINUTE` | `20` | per user |

## Connect Claude Code, or another MCP client

```bash
php artisan mcp:token vikram@example.com
```

This prints a ready `claude mcp add` command. The token acts as that person and lasts 30 days.

| Tool | Does |
|---|---|
| `list_classes` | the classes this person can see, and today's date at the school |
| `find_students` | by part of a name, or roll number |
| `get_attendance` | one class on one day |
| `attendance_summary` | totals and percentages between two dates |
| `mark_attendance` | saves marks for one class and day |

## Turn on email (bonus)

Any provider with an MCP server over HTTP and a bearer token should work. For Resend:

```ini
EMAIL_MCP_URL=https://mcp.resend.com/mcp
EMAIL_MCP_TOKEN=...
EMAIL_MCP_TOOLS=send-email
MAIL_FROM_ADDRESS=office@your-verified-domain
SAMPLE_PARENT_EMAIL=you@your-inbox
```

Only the tools listed in `EMAIL_MCP_TOOLS` are used. Sample parents have `example.com` addresses, which cannot receive mail; set `SAMPLE_PARENT_EMAIL` to your own inbox and seed again.

## Demo

1. As Vikram: "Who was absent in 5A today?"
2. "Mark everyone in 5A present except Rahul." It asks which Rahul and what status, then shows a card. Confirm, and the screen behind the chat updates.
3. "Who is below 75% this month?"
4. As Leela: "Show 5A attendance." Refused.
5. Question 1 again, from Claude Code.
6. "Email the parents of today's absentees in 5A."

## How it is built

- `app/Services/AttendanceService.php` is the only code that reads or writes attendance. Screens and MCP tools both call it as the signed-in user.
- `app/Ai` and `app/Services/ChatService.php` run the chat. Every tool that is not read-only waits for Confirm, and the card is built from the server's data, not from the AI's words. All email tools wait, whatever the provider claims.
- A student who is not marked is never counted as absent. The percentage is (present + late) ÷ (present + late + absent).
- The 3D school on the landing page loads only there. Reduced motion, or no WebGL, gets still pictures with the same text.

Design, requirements and assumptions are in `docs/`.

## Checks

```bash
composer test          # code style, static analysis, tests
npm run types:check
```

The tests also pass on MySQL 8.4: set `DB_CONNECTION=mysql` and the other `DB_` values in the shell. Use an empty database, because the tests wipe it.
