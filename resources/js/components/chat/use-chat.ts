import { router } from '@inertiajs/react';
import { useRef, useState } from 'react';
import { HttpError, post } from '@/lib/http';
import { decide as decideRoute, store } from '@/routes/chat';
import type { Status } from '@/types';

export type Change = { name: string; from: Status | null; to: Status };

export type AttendanceAction = {
    id: string;
    kind: 'attendance';
    class: string;
    date: string;
    changes: Change[];
    kept: { name: string; status: Status }[];
};

export type EmailAction = {
    id: string;
    kind: 'email';
    recipients: { to: string[]; cc: string[]; bcc: string[] };
    subject: string;
    text: string;
    other: { name: string; value: string }[];
};

export type Action = AttendanceAction | EmailAction;

export type Card = { actions: Action[]; state: 'waiting' | 'saving' | 'saved' | 'cancelled' | 'dropped' };

export type Message = {
    id: number;
    from: 'user' | 'assistant';
    text: string;
    tools: string[];
    card?: Card;
    savedCount?: number;
    sentCount?: number;
    error?: string;
};

type ChatEvent =
    | { type: 'conversation'; id: string }
    | { type: 'text'; text: string }
    | { type: 'tool'; name: string }
    | { type: 'confirm'; actions: Action[] }
    | { type: 'saved'; count: number }
    | { type: 'sent'; count: number }
    | { type: 'cancelled' }
    | { type: 'error'; code: string };

const ERRORS: Record<string, string> = {
    chat_not_set_up: 'Chat is not set up yet.',
    attendance_unreachable: 'Chat cannot reach attendance right now. Please try again in a minute.',
    reply_failed: 'No reply came back. Please try again.',
    email_unreachable: 'Email cannot be reached right now. Nothing was sent.',
    reply_failed_after_save: 'This went through, but the reply did not arrive.',
    declined: 'The assistant could not answer that.',
};

async function* readLines(response: Response): AsyncGenerator<ChatEvent> {
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    let buffer = '';

    for (;;) {
        const { done, value } = await reader.read();
        buffer += value ?? '';
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines.filter(Boolean)) {
            yield JSON.parse(line) as ChatEvent;
        }

        if (done) {
            return;
        }
    }
}

export function useChat() {
    const [messages, setMessages] = useState<Message[]>([]);
    const [busy, setBusy] = useState(false);
    const conversation = useRef<string | null>(null);
    const nextId = useRef(1);

    const update = (id: number, change: (message: Message) => Partial<Message>) =>
        setMessages((all) => all.map((message) => (message.id === id ? { ...message, ...change(message) } : message)));

    const setCard = (id: number, state: Card['state']) => update(id, ({ card }) => ({ card: card && { ...card, state } }));

    /** Plays one reply into a new assistant message. `cardId` is the message whose card was just answered. */
    const play = async (request: () => Promise<Response>, cardId?: number) => {
        const id = nextId.current++;
        let saved = false;
        setBusy(true);
        setMessages((all) => [...all, { id, from: 'assistant', text: '', tools: [] }]);

        try {
            for await (const event of readLines(await request())) {
                switch (event.type) {
                    case 'conversation':
                        conversation.current = event.id;
                        break;
                    case 'text':
                        update(id, ({ text }) => ({ text: text + event.text }));
                        break;
                    case 'tool':
                        update(id, ({ tools }) => ({ tools: [...new Set([...tools, event.name])] }));
                        break;
                    case 'confirm':
                        update(id, () => ({ card: { actions: event.actions, state: 'waiting' } }));
                        break;
                    case 'saved':
                        saved = true;
                        update(id, ({ savedCount = 0 }) => ({ savedCount: savedCount + event.count }));
                        // The screen behind shows the new status without a manual reload.
                        router.reload();
                        break;
                    case 'sent':
                        saved = true;
                        update(id, ({ sentCount = 0 }) => ({ sentCount: sentCount + event.count }));
                        break;
                    case 'cancelled':
                        setMessages((all) => all.filter((message) => message.id !== id));
                        break;
                    case 'error':
                        update(id, () => ({ error: ERRORS[event.code] ?? ERRORS.reply_failed }));
                        break;
                }
            }

            return { saved, failed: false };
        } catch (error) {
            const refused = error instanceof HttpError && error.status === 409;
            update(id, () => ({
                error: saved
                    ? ERRORS.reply_failed_after_save
                    : error instanceof HttpError && error.status === 429
                      ? 'That is a lot of messages. Please wait a minute.'
                      : error instanceof HttpError
                        ? error.message
                        : ERRORS.reply_failed,
            }));

            if (refused && cardId) {
                setCard(cardId, 'dropped');
            }

            return { saved, failed: true, refused };
        } finally {
            setBusy(false);
        }
    };

    const send = async (text: string) => {
        const message = text.trim();

        if (!message || busy) {
            return;
        }

        // Typing instead of answering drops a waiting change, here and on the server.
        setMessages((all) => [
            ...all.map((item) => (item.card?.state === 'waiting' ? { ...item, card: { ...item.card, state: 'dropped' as const } } : item)),
            { id: nextId.current++, from: 'user', text: message, tools: [] },
        ]);
        await play(() => post(store.url(), { message, conversation: conversation.current }));
    };

    const decide = async (message: Message, confirm: boolean) => {
        if (!message.card || !conversation.current || busy) {
            return;
        }

        const ids = message.card.actions.map((action) => action.id);
        const url = decideRoute.url(conversation.current);
        setCard(message.id, 'saving');
        const result = await play(() => post(url, { confirm, ids }), message.id);

        if (result.saved) {
            setCard(message.id, 'saved');
        } else if (!result.refused) {
            // Nothing was saved. A cancelled card closes; a failed one can be tried again.
            setCard(message.id, !confirm && !result.failed ? 'cancelled' : 'waiting');
        }
    };

    const reset = () => {
        conversation.current = null;
        setMessages([]);
    };

    return { messages, busy, send, decide, reset };
}

export type Chat = ReturnType<typeof useChat>;
