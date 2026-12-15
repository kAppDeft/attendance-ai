<?php

namespace App\Http\Controllers;

use App\Services\ChatService;
use Generator;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ChatController extends Controller
{
    public function __construct(private ChatService $chat) {}

    public function store(Request $request): StreamedResponse
    {
        $input = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
            'conversation' => ['nullable', 'uuid'],
        ]);

        return $this->lines($this->chat->send($request->user(), $input['message'], $input['conversation'] ?? null));
    }

    public function decide(Request $request, string $conversation): StreamedResponse
    {
        $input = $request->validate([
            'confirm' => ['required', 'boolean'],
            'ids' => ['required', 'array', 'max:20'],
            'ids.*' => ['string', 'max:100'],
        ]);

        return $this->lines($this->chat->decide($request->user(), $conversation, (bool) $input['confirm'], $input['ids']));
    }

    /** One JSON object per line, sent as it happens. */
    private function lines(Generator $events): StreamedResponse
    {
        return response()->stream(function () use ($events) {
            foreach ($events as $event) {
                yield json_encode($event, JSON_THROW_ON_ERROR)."\n";
            }
        }, headers: [
            'Content-Type' => 'application/x-ndjson',
            'Cache-Control' => 'no-cache, no-transform',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
