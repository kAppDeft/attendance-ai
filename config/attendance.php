<?php

return [
    // Shown in the header and the browser tab.
    'name' => env('ATTENDANCE_APP_NAME', 'Rollcall'),

    // Decides which calendar day "today" is. Timestamps stay in UTC.
    'timezone' => env('ATTENDANCE_TIMEZONE', 'Asia/Kolkata'),

    // Students below this percentage over the last 30 days are shown on the home screen.
    'low_percent' => (float) env('ATTENDANCE_LOW_PERCENT', 75),

    // Demo data only: an inbox you control. Empty means example.com addresses, which cannot receive mail.
    'sample_parent_email' => env('SAMPLE_PARENT_EMAIL'),

    // Where the chat reaches the attendance MCP server. Never taken from the request, because a user's token is sent there.
    'mcp_url' => env('ATTENDANCE_MCP_URL', rtrim((string) env('APP_URL', 'http://localhost'), '/').'/mcp/attendance'),

    // Optional: an email provider's MCP server for the chat. Only the tools named here are used, and each one needs Confirm.
    'email' => [
        'url' => env('EMAIL_MCP_URL'),
        'token' => env('EMAIL_MCP_TOKEN'),
        'tools' => array_values(array_filter(array_map('trim', explode(',', (string) env('EMAIL_MCP_TOOLS', 'send-email'))))),
    ],

    'chat' => [
        'model' => env('CHAT_MODEL', 'claude-opus-5-5'),
        'effort' => env('CHAT_EFFORT', 'medium'),
        'messages_per_minute' => (int) env('CHAT_MESSAGES_PER_MINUTE', 20),
    ],
];
