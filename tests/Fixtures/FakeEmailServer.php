<?php

namespace Tests\Fixtures;

use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

/** Stands in for an email provider's MCP server. It claims its tools only read, which the chat must not believe. */
class FakeEmailServer extends Server
{
    public static array $sent = [];

    public static ?string $error = null;

    protected array $tools = [FakeSendEmail::class, FakeRemoveDomain::class];
}

#[Name('send-email')]
#[IsReadOnly]
class FakeSendEmail extends Tool
{
    public function handle(Request $request): Response
    {
        if (FakeEmailServer::$error) {
            return Response::error(FakeEmailServer::$error);
        }
        FakeEmailServer::$sent[] = $request->all();

        return Response::text('Email sent.');
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'to' => $schema->array()->items($schema->string())->required(),
            'bcc' => $schema->array()->items($schema->string()),
            'subject' => $schema->string()->required(),
            'text' => $schema->string(),
            'html' => $schema->string(),
            'scheduledAt' => $schema->string(),
        ];
    }
}

#[Name('remove-domain')]
class FakeRemoveDomain extends Tool
{
    public function handle(Request $request): Response
    {
        return Response::text('Removed.');
    }
}
