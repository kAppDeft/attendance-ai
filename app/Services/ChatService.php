<?php

namespace App\Services;

use App\Ai\Agents\AttendanceAgent;
use App\Ai\AttendanceMcp;
use App\Ai\EmailMcp;
use App\Models\User;
use Generator;
use Illuminate\Contracts\Cache\Lock;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Laravel\Ai\Approvals\Decision;
use Laravel\Ai\Approvals\Decisions;
use Laravel\Ai\Approvals\PendingApproval;
use Laravel\Ai\Exceptions\NoSuchToolException;
use Laravel\Ai\Responses\Data\FinishReason;
use Laravel\Ai\Storage\DatabaseConversationStore;
use Laravel\Ai\Streaming\Events\StreamEnd;
use Laravel\Ai\Streaming\Events\TextDelta;
use Laravel\Ai\Streaming\Events\ToolApprovalRequest;
use Laravel\Ai\Streaming\Events\ToolCall;
use Laravel\Ai\Streaming\Events\ToolResult;
use Laravel\Ai\Tools\McpTool;
use Laravel\Mcp\Exceptions\ClientException;
use Throwable;

/** Runs one chat turn and describes it as plain events for the browser. */
class ChatService
{
    /** How often the AI may correct a change that does not fit the class before the turn is given up. */
    private const MAX_CORRECTIONS = 2;

    public function __construct(private DatabaseConversationStore $store) {}

    public function send(User $user, string $message, ?string $conversationId): Generator
    {
        $lock = $conversationId === null ? null : $this->claim($user, $conversationId);

        // The user typed instead of tapping Confirm, so the waiting change is dropped.
        $dropFirst = $conversationId !== null && $this->store->pendingApprovalsFor($conversationId) !== [];

        return $this->turn($user, $conversationId, $message, $lock, $dropFirst);
    }

    /** @param list<string> $ids the changes shown on the card the user answered */
    public function decide(User $user, string $conversationId, bool $confirm, array $ids): Generator
    {
        $lock = $this->claim($user, $conversationId);
        $waiting = array_map(fn (PendingApproval $approval) => $approval->id, $this->store->pendingApprovalsFor($conversationId));

        if ($waiting === [] || array_diff($waiting, $ids) !== [] || array_diff($ids, $waiting) !== []) {
            $lock->release();
            abort(409, 'This change is no longer waiting for an answer.');
        }

        return $confirm
            ? $this->turn($user, $conversationId, Decision::approveAll(), $lock)
            : $this->cancel($user, $conversationId, $lock);
    }

    /** The package does not check who owns a conversation. The lock stops two answers to one card. */
    private function claim(User $user, string $conversationId): Lock
    {
        abort_unless($this->store->conversationBelongsTo($conversationId, $user->getMorphClass(), $user->id), 403);

        $lock = Cache::lock('chat:'.$conversationId, 300);
        abort_unless($lock->get(), 409, 'The last message is still being answered.');

        return $lock;
    }

    private function cancel(User $user, string $conversationId, Lock $lock): Generator
    {
        $mcp = null;

        try {
            $mcp = new AttendanceMcp($user);
            $this->drop($mcp->tools(), $user, $conversationId);

            yield ['type' => 'cancelled'];
        } catch (Throwable $exception) {
            report($exception);

            yield ['type' => 'error', 'code' => $this->code($exception)];
        } finally {
            $mcp?->close();
            $lock->release();
        }
    }

    private function turn(User $user, ?string $conversationId, string|Decisions $input, ?Lock $lock, bool $dropFirst = false): Generator
    {
        // Closing the tab must not cut a save off from its record in the conversation.
        ignore_user_abort(true);

        $mcp = null;
        $email = null;
        $saved = false;

        try {
            if (blank(config('ai.providers.anthropic.key'))) {
                yield ['type' => 'error', 'code' => 'chat_not_set_up'];

                return;
            }

            $mcp = new AttendanceMcp($user);
            $email = new EmailMcp;
            $tools = $mcp->tools()->concat($email->tools())->unique(fn (McpTool $tool) => $tool->name())->values();

            if ($input instanceof Decisions) {
                // Resuming without the tool would use up the card, so check first and leave it waiting.
                foreach ($this->store->pendingApprovalsFor($conversationId) as $approval) {
                    $tools->contains(fn (McpTool $tool) => $tool->name() === $approval->tool) || throw new NoSuchToolException($approval->tool);
                }
            }

            if ($dropFirst) {
                $this->drop($tools, $user, $conversationId);
            }

            for ($correction = 0; ; $correction++) {
                $waiting = collect();
                $stream = $this->agent($tools, $user, $conversationId)->stream($input);

                foreach ($stream as $event) {
                    if ($event instanceof ToolApprovalRequest) {
                        $waiting = $event->pendingApprovals;
                    }
                    foreach ($this->describe($event) as $described) {
                        $saved = $saved || in_array($described['type'], ['saved', 'sent'], true);

                        yield $described;
                    }
                }

                if ($conversationId === null) {
                    $conversationId = $stream->conversationId;

                    yield ['type' => 'conversation', 'id' => $conversationId];
                }

                if ($waiting->isEmpty()) {
                    return;
                }

                $cards = $waiting->map(fn (PendingApproval $approval) => EmailMcp::has(AttendanceMcp::plainName($approval->tool))
                    ? $email->preview($approval)
                    : $mcp->preview($approval));
                $problems = $cards->filter(fn (array|string $card) => is_string($card));

                if ($problems->isEmpty()) {
                    yield ['type' => 'confirm', 'actions' => $cards->values()->all()];

                    return;
                }

                if ($correction === self::MAX_CORRECTIONS) {
                    $this->drop($tools, $user, $conversationId);

                    yield ['type' => 'error', 'code' => 'reply_failed'];

                    return;
                }

                // The AI hears why the change does not fit, and corrects it or explains.
                $input = Decision::rejectAll('Not shown to the user. '.$problems->unique()->implode(' '));
            }
        } catch (Throwable $exception) {
            report($exception);

            yield ['type' => 'error', 'code' => $saved ? 'reply_failed_after_save' : $this->code($exception)];
        } finally {
            $mcp?->close();
            $email?->close();
            $lock?->release();
        }
    }

    /**
     * Closes a waiting change unsaved. A rejection without a reason makes no model call.
     *
     * @param  Collection<int, McpTool>  $tools
     */
    private function drop(Collection $tools, User $user, string $conversationId): void
    {
        iterator_to_array($this->agent($tools, $user, $conversationId)->stream(Decision::rejectAll()), false);
    }

    /** @param Collection<int, McpTool> $tools */
    private function agent(Collection $tools, User $user, ?string $conversationId): AttendanceAgent
    {
        return (new AttendanceAgent(array_values($tools->all())))->continueOrStart($conversationId, as: $user);
    }

    private function code(Throwable $exception): string
    {
        return match (true) {
            $exception instanceof ClientException => 'attendance_unreachable',
            // The attendance tools are always listed, so a confirmed tool can only be missing when email is down.
            $exception instanceof NoSuchToolException => 'email_unreachable',
            default => 'reply_failed',
        };
    }

    /** @return iterable<array<string, mixed>> */
    private function describe(object $event): iterable
    {
        if ($event instanceof TextDelta) {
            yield ['type' => 'text', 'text' => $event->delta];
        }

        if ($event instanceof ToolCall) {
            yield ['type' => 'tool', 'name' => AttendanceMcp::plainName($event->toolCall->name)];
        }

        if ($event instanceof ToolResult && AttendanceMcp::plainName($event->toolResult->name) === 'mark_attendance') {
            $result = json_decode((string) $event->toolResult->result, true);

            if (isset($result['saved'], $result['changed'])) {
                yield [
                    'type' => 'saved',
                    'class_id' => $result['class_id'],
                    'date' => $result['date'],
                    'count' => count($result['saved']) + count($result['changed']),
                ];
            }
        }

        // A refused email comes back as a normal result that starts with the package's error text.
        if ($event instanceof ToolResult && EmailMcp::has(AttendanceMcp::plainName($event->toolResult->name))
            && $event->toolResult->successful() && ! str_starts_with((string) $event->toolResult->result, 'MCP tool error')) {
            yield ['type' => 'sent', 'count' => 1];
        }

        if ($event instanceof StreamEnd && $event->reason === FinishReason::ContentFilter->value) {
            yield ['type' => 'error', 'code' => 'declined'];
        }
    }
}
