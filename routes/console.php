<?php

use Illuminate\Support\Facades\Schedule;

// Chat tokens are deleted after each reply; this clears old MCP client tokens.
Schedule::command('sanctum:prune-expired --hours=24')->daily();
