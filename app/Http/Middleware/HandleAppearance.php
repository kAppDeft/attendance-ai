<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\View;
use Symfony\Component\HttpFoundation\Response;

class HandleAppearance
{
    private const ACCENTS = ['petrol', 'indigo', 'berry', 'ochre'];

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        View::share('appearance', $request->cookie('appearance') ?? 'system');
        View::share('accent', in_array($request->cookie('accent'), self::ACCENTS, true) ? $request->cookie('accent') : self::ACCENTS[0]);

        return $next($request);
    }
}
