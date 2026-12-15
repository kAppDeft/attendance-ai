export class HttpError extends Error {
    constructor(
        public status: number,
        message: string,
    ) {
        super(message);
    }
}

/** POSTs JSON with Laravel's CSRF cookie. An expired session goes back to the login page. */
export async function post(url: string, body: unknown): Promise<Response> {
    const token = document.cookie.split('; ').find((cookie) => cookie.startsWith('XSRF-TOKEN='));
    const response = await fetch(url, {
        method: 'POST',
        headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'X-XSRF-TOKEN': decodeURIComponent(token?.split('=')[1] ?? ''),
        },
        body: JSON.stringify(body),
    });

    if (response.status === 401 || response.status === 419) {
        window.location.reload();
    }

    if (!response.ok) {
        const message = ((await response.json().catch(() => null)) as { message?: string } | null)?.message;
        throw new HttpError(response.status, message || 'Something went wrong.');
    }

    return response;
}
