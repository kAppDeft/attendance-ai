<?php

namespace App\Ai;

use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Laravel\Ai\Approvals\PendingApproval;
use Laravel\Ai\Tools\McpTool;
use Laravel\Mcp\Client;
use Laravel\Mcp\Client\Primitives\Tool;

/** An email provider's MCP server, used by the same chat. Without settings the chat has no email tools. */
class EmailMcp
{
    private ?Client $client = null;

    public function __construct()
    {
        if (config('attendance.email.url')) {
            $this->client = Client::web(config('attendance.email.url'))
                ->withToken((string) config('attendance.email.token'))
                ->onlyTools(config('attendance.email.tools'));
        }
    }

    public static function has(string $tool): bool
    {
        return in_array($tool, config('attendance.email.tools'), true);
    }

    /**
     * Every tool waits for Confirm, whatever the provider says about it. When the provider
     * is down the chat goes on without email.
     *
     * @return Collection<int, McpTool>
     */
    public function tools(): Collection
    {
        return rescue(
            fn () => collect($this->client?->tools())->map(fn (Tool $tool) => (new McpTool($tool))->requireApproval())->values(),
            collect(),
        );
    }

    /** @return array<string, mixed>|string the whole email, or why it cannot be offered */
    public function preview(PendingApproval $approval): array|string
    {
        $email = $approval->arguments;
        $recipients = collect(['to', 'cc', 'bcc'])->mapWithKeys(fn (string $field) => [$field => array_values(Arr::wrap($email[$field] ?? []))]);

        if ($recipients['to'] === [] || $recipients->flatten()->contains(fn ($address) => ! filter_var($address, FILTER_VALIDATE_EMAIL))) {
            return 'Every email needs a valid address in "to", and only addresses in to, cc and bcc.';
        }
        if (! is_string($email['subject'] ?? null) || ! is_string($email['text'] ?? null) || trim($email['text']) === '') {
            return 'The email needs a subject and its message in "text".';
        }
        if (filled($email['html'] ?? null)) {
            return 'Leave out "html". The person must be able to read the whole message, so send plain text only.';
        }

        return [
            'id' => $approval->id,
            'kind' => 'email',
            'recipients' => $recipients->all(),
            'subject' => $email['subject'],
            'text' => $email['text'],
            // Nothing the provider will receive is left off the card.
            'other' => collect($email)->except(['to', 'cc', 'bcc', 'subject', 'text', 'html'])
                ->filter(fn ($value) => filled($value))
                ->map(fn ($value, string $name) => ['name' => $name, 'value' => is_string($value) ? $value : json_encode($value)])
                ->values()->all(),
        ];
    }

    public function close(): void
    {
        rescue(fn () => $this->client?->disconnect(), report: false);
    }
}
