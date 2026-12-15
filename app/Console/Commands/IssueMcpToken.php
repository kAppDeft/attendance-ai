<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('mcp:token {email : The account the AI client will act as}')]
#[Description('Create a 30-day token for connecting an AI client to the attendance MCP server')]
class IssueMcpToken extends Command
{
    public function handle(): int
    {
        $user = User::firstWhere('email', $this->argument('email'));

        if ($user === null) {
            $this->error('No account uses that email.');

            return self::FAILURE;
        }

        $token = $user->createToken('mcp-client', ['*'], now()->addDays(30))->plainTextToken;
        $this->line('claude mcp add --transport http attendance '.route('mcp.attendance').' --header "Authorization: Bearer '.$token.'"');

        return self::SUCCESS;
    }
}
