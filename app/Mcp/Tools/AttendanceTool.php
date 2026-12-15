<?php

namespace App\Mcp\Tools;

use App\Enums\AttendanceStatus;
use App\Models\User;
use App\Services\AttendanceService;
use Carbon\CarbonImmutable;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Support\Collection;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\ResponseFactory;
use Laravel\Mcp\Server\Tool;

/** Runs a tool as the signed-in user and hides whether a record they cannot see exists. */
abstract class AttendanceTool extends Tool
{
    protected const MAX_ROWS = 100;

    public function __construct(protected AttendanceService $attendance) {}

    /** @return array<string, mixed> */
    abstract protected function result(Request $request): array;

    public function handle(Request $request): Response|ResponseFactory
    {
        try {
            return Response::structured($this->result($request));
        } catch (ModelNotFoundException) {
            return Response::error('Class or student not found.');
        }
    }

    /** The MCP route needs a token, so there is always a user. */
    protected function user(Request $request): User
    {
        $user = $request->user();

        return $user instanceof User ? $user : throw new AuthenticationException;
    }

    protected function date(?string $value): CarbonImmutable
    {
        return $value === null
            ? $this->attendance->today()
            : CarbonImmutable::createFromFormat('!Y-m-d', $value, config('attendance.timezone'));
    }

    /**
     * @param  Collection<int, covariant array<string, mixed>>  $rows
     * @return list<array<string, mixed>>
     */
    protected function rows(Collection $rows): array
    {
        return array_values($rows->take(self::MAX_ROWS)->all());
    }

    /** @return list<string> */
    protected static function statuses(): array
    {
        return array_column(AttendanceStatus::cases(), 'value');
    }
}
