import { ArrowUp, Check, CircleAlert, Database, SquarePen, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { EASE } from '@/components/app/motion';
import { BTN_GHOST, BTN_PRIMARY, ICON_BTN } from '@/components/app/parts';
import { StatusMark, statusOf } from '@/components/app/status';
import type { AttendanceAction, Card, Chat, EmailAction, Message } from '@/components/chat/use-chat';
import { formatDay } from '@/lib/dates';
import { cn } from '@/lib/utils';

const TOOLS: Record<string, string> = {
    list_classes: 'classes',
    find_students: 'students',
    get_attendance: 'attendance',
    attendance_summary: 'attendance totals',
    mark_attendance: 'mark attendance',
    'send-email': 'send email',
};

export const SUGGESTIONS = ['Who is absent today?', 'Which classes are not fully marked?', 'Who is below 75% this month?'];

export function ChatPanel({ chat, open, onClose }: { chat: Chat; open: boolean; onClose: () => void }) {
    const [draft, setDraft] = useState('');
    const input = useRef<HTMLTextAreaElement>(null);
    const log = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (open) {
            input.current?.focus();
        }
    }, [open]);

    useEffect(() => {
        log.current?.scrollTo({ top: log.current.scrollHeight });
    }, [chat.messages, open]);

    const send = (text: string) => {
        void chat.send(text);
        setDraft('');
    };

    return (
        <AnimatePresence>
            {open && (
                <motion.aside
                    aria-label="Assistant"
                    className="fixed inset-0 z-40 flex flex-col bg-card shadow-[var(--pop)] sm:inset-y-3 sm:right-3 sm:left-auto sm:w-[400px] sm:rounded-[20px]"
                    initial={{ opacity: 0, x: 40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
                    transition={{ duration: 0.4, ease: EASE }}
                    onKeyDown={(event) => event.code === 'Escape' && onClose()}
                >
                    <header className="flex items-center gap-1 border-b py-3 pr-3 pl-5">
                        <h2 className="mr-auto text-base font-extrabold tracking-[-0.02em]">Assistant</h2>
                        {chat.messages.length > 0 && (
                            <button type="button" className={ICON_BTN} aria-label="New chat" disabled={chat.busy} onClick={chat.reset}>
                                <SquarePen className="size-[18px]" strokeWidth={1.8} />
                            </button>
                        )}
                        <button type="button" className={ICON_BTN} aria-label="Close assistant" onClick={onClose}>
                            <X className="size-5" strokeWidth={1.8} />
                        </button>
                    </header>

                    <div ref={log} className="flex-1 overflow-y-auto overscroll-contain px-5 py-5" tabIndex={0} role="log" aria-label="Messages" aria-busy={chat.busy}>
                        {chat.messages.length === 0 ? (
                            <ul className="grid gap-2">
                                {SUGGESTIONS.map((text, i) => (
                                    <motion.li key={text} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12 + i * 0.05, ease: EASE, duration: 0.4 }}>
                                        <button
                                            type="button"
                                            onClick={() => send(text)}
                                            className="min-h-11 w-full rounded-xl bg-muted px-4 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-soft"
                                        >
                                            {text}
                                        </button>
                                    </motion.li>
                                ))}
                            </ul>
                        ) : (
                            <ol className="grid gap-5">
                                {chat.messages.map((message, i) => (
                                    <motion.li key={message.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}>
                                        {message.from === 'user' ? (
                                            <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm whitespace-pre-wrap text-primary-foreground">
                                                {message.text}
                                            </p>
                                        ) : (
                                            <Reply message={message} writing={chat.busy && i === chat.messages.length - 1} onDecide={(confirm) => void chat.decide(message, confirm)} busy={chat.busy} />
                                        )}
                                    </motion.li>
                                ))}
                            </ol>
                        )}
                    </div>

                    <form
                        className="flex items-end gap-2 border-t p-3 pb-[calc(12px+env(safe-area-inset-bottom))]"
                        onSubmit={(event) => {
                            event.preventDefault();
                            send(draft);
                        }}
                    >
                        <label htmlFor="chat-message" className="sr-only">
                            Message
                        </label>
                        <textarea
                            id="chat-message"
                            ref={input}
                            rows={1}
                            value={draft}
                            maxLength={2000}
                            placeholder="Ask about attendance"
                            onChange={(event) => setDraft(event.target.value)}
                            onKeyDown={(event) => {
                                if (event.code === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                                    event.preventDefault();

                                    if (!chat.busy) {
                                        send(draft);
                                    }
                                }
                            }}
                            className="field-sizing-content max-h-36 min-h-11 flex-1 resize-none rounded-xl bg-muted px-4 py-3 text-base leading-5 placeholder:text-muted-foreground sm:text-sm"
                        />
                        <button
                            type="submit"
                            aria-label="Send"
                            disabled={chat.busy || !draft.trim()}
                            className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground transition hover:bg-[var(--primary-hover)] active:scale-95 disabled:opacity-50"
                        >
                            <ArrowUp className="size-5" strokeWidth={2.2} />
                        </button>
                    </form>
                </motion.aside>
            )}
        </AnimatePresence>
    );
}

function Reply({ message, writing, busy, onDecide }: { message: Message; writing: boolean; busy: boolean; onDecide: (confirm: boolean) => void }) {
    return (
        <div className="grid gap-3 text-sm leading-relaxed">
            {message.tools.length > 0 && (
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                    <Database aria-hidden="true" className="size-3.5" />
                    MCP: {message.tools.map((tool) => TOOLS[tool] ?? tool.replaceAll(/[_-]/g, ' ')).join(', ')}
                </p>
            )}
            {message.savedCount !== undefined && (
                <p className="flex items-center gap-2 font-bold">
                    <StatusMark status="present" />
                    {message.savedCount} {message.savedCount === 1 ? 'student' : 'students'} saved
                </p>
            )}
            {message.sentCount !== undefined && (
                <p className="flex items-center gap-2 font-bold">
                    <StatusMark status="present" />
                    {message.sentCount} {message.sentCount === 1 ? 'email' : 'emails'} sent
                </p>
            )}
            {message.text && <p className="whitespace-pre-wrap">{message.text}</p>}
            {message.card && <ConfirmCard card={message.card} busy={busy} onDecide={onDecide} />}
            {message.error && (
                <p role="alert" className="flex items-start gap-2 rounded-xl bg-muted px-3.5 py-3 font-semibold">
                    <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive-foreground" />
                    {message.error}
                </p>
            )}
            {writing && !message.error && (
                <span className="flex h-5 items-center gap-1" role="status" aria-label="Writing a reply">
                    {[0, 1, 2].map((dot) => (
                        <motion.span
                            key={dot}
                            className="size-1.5 rounded-full bg-ink-accent"
                            animate={{ opacity: [0.25, 1, 0.25] }}
                            transition={{ duration: 1, repeat: Infinity, delay: dot * 0.15 }}
                        />
                    ))}
                </span>
            )}
        </div>
    );
}

const OUTCOME: Partial<Record<Card['state'], string>> = {
    cancelled: 'Cancelled. Nothing was changed.',
    dropped: 'Not confirmed. Nothing was changed.',
};

function ConfirmCard({ card, busy, onDecide }: { card: Card; busy: boolean; onDecide: (confirm: boolean) => void }) {
    const closed = card.state !== 'waiting' && card.state !== 'saving';

    return (
        <motion.section
            aria-label="Change to confirm"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35, ease: EASE }}
            className={cn('overflow-hidden rounded-2xl shadow-[inset_0_0_0_1.5px_var(--hair-strong)]', !closed && 'shadow-[inset_0_0_0_1.5px_var(--ink-accent)]')}
        >
            {card.actions.map((action) => (action.kind === 'email' ? <Email key={action.id} action={action} /> : <Changes key={action.id} action={action} />))}
            <footer className="border-t p-3" aria-live="polite">
                {card.state === 'saved' ? (
                    <p className="flex items-center gap-2 px-1 font-bold">
                        <Check aria-hidden="true" className="size-4 text-[var(--present)]" strokeWidth={3} /> {card.actions.every((action) => action.kind === 'email') ? 'Sent' : 'Saved'}
                    </p>
                ) : closed ? (
                    <p className="px-1 font-semibold text-muted-foreground">{OUTCOME[card.state]}</p>
                ) : (
                    <div className="grid grid-cols-2 gap-2">
                        <button type="button" className={BTN_GHOST} disabled={busy} onClick={() => onDecide(false)}>
                            Cancel
                        </button>
                        <button type="button" className={BTN_PRIMARY} disabled={busy} onClick={() => onDecide(true)}>
                            Confirm
                        </button>
                    </div>
                )}
            </footer>
        </motion.section>
    );
}

function Changes({ action }: { action: AttendanceAction }) {
    return (
        <div className="p-4">
            <h3 className="font-extrabold">
                {action.class} · {formatDay(action.date)}
            </h3>
            <p className="text-xs text-muted-foreground">
                {action.changes.length} {action.changes.length === 1 ? 'student' : 'students'} will change
            </p>
            <ul className="mt-3 grid max-h-64 gap-2 overflow-y-auto overscroll-contain" tabIndex={0} aria-label="Changes">
                {action.changes.map((change, i) => (
                    <li key={i} className="flex items-center gap-2.5">
                        <StatusMark status={change.to} />
                        <span className="min-w-0 flex-1 truncate font-semibold">{change.name}</span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                            {change.from && <>{statusOf(change.from).label} → </>}
                            <b className="text-foreground">{statusOf(change.to).label}</b>
                        </span>
                    </li>
                ))}
            </ul>
            {action.kept.length > 0 && (
                <p className="mt-3 text-xs text-muted-foreground">
                    Stays the same: {action.kept.map((kept) => `${kept.name} (${statusOf(kept.status).label.toLowerCase()})`).join(', ')}
                </p>
            )}
        </div>
    );
}

/** The whole email: what is confirmed here is exactly what is sent. */
function Email({ action }: { action: EmailAction }) {
    const lines = [
        ...(['to', 'cc', 'bcc'] as const).filter((field) => action.recipients[field].length > 0).map((field) => ({ name: { to: 'To', cc: 'Cc', bcc: 'Bcc' }[field], value: action.recipients[field].join(', ') })),
        { name: 'Subject', value: action.subject },
        ...action.other,
    ];

    return (
        <div className="border-t p-4 first:border-t-0">
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1">
                {lines.map((line) => (
                    <div key={line.name} className="contents">
                        <dt className="text-muted-foreground first-letter:uppercase">{line.name}</dt>
                        <dd className="font-semibold break-words">{line.value}</dd>
                    </div>
                ))}
            </dl>
            <p className="mt-3 max-h-64 overflow-y-auto overscroll-contain rounded-xl bg-muted px-3.5 py-3 break-words whitespace-pre-wrap" tabIndex={0} aria-label="Message">
                {action.text}
            </p>
        </div>
    );
}
