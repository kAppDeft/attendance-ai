import { Head, router } from '@inertiajs/react';
import { Check, ChevronLeft, ChevronRight, Kanban, List, LoaderCircle } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { EASE, EASE_IO, Num } from '@/components/app/motion';
import { Avatar, BTN_PRIMARY, Empty, ICON_BTN, PageHead, Seg } from '@/components/app/parts';
import { STATUSES, StatusMark, statusForLetter, statusOf } from '@/components/app/status';
import { useMarks } from '@/components/app/use-marks';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { addDays, formatDay } from '@/lib/dates';
import { cn } from '@/lib/utils';
import { attendance } from '@/routes';
import type { ClassOption, RosterRow, Status } from '@/types';

type Props = { today: string; date: string; classes: ClassOption[]; class: ClassOption | null; roster: RosterRow[] };
type View = 'board' | 'list';

const firstView = (): View =>
    (localStorage.getItem('attendance-view') as View | null) ?? (window.matchMedia('(min-width: 1024px)').matches ? 'board' : 'list');

export default function Attendance({ today, date, classes, class: current, roster }: Props) {
    const [view, setView] = useState<View>(firstView);
    const go = (query: { class?: number; date?: string }) =>
        router.get(attendance.url(), { class: current?.id, date, ...query }, { preserveScroll: true, preserveState: true });

    if (!current) {
        return (
            <>
                <Head title="Attendance" />
                <PageHead eyebrow={formatDay(date)} title="Attendance" />
                <div className="card">
                    <Empty>There is no class to mark yet.</Empty>
                </div>
            </>
        );
    }

    return (
        <>
            <Head title={`Attendance ${current.name}`} />
            <PageHead eyebrow={date === today ? 'Today' : formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })} title={`Attendance ${current.name}`}>
                <div className="flex items-center rounded-[11px] bg-card shadow-[inset_0_0_0_1px_var(--hair-strong)]">
                    <button type="button" className={ICON_BTN} aria-label="Previous day" onClick={() => go({ date: addDays(date, -1) })}>
                        <ChevronLeft className="size-5" />
                    </button>
                    <input
                        type="date"
                        aria-label="Date"
                        value={date}
                        max={today}
                        required
                        onChange={(event) => event.target.value && event.target.value <= today && go({ date: event.target.value })}
                        className="h-[42px] rounded-lg bg-transparent px-1 text-sm font-bold"
                    />
                    <button type="button" className={cn(ICON_BTN, 'disabled:opacity-40')} aria-label="Next day" disabled={date >= today} onClick={() => go({ date: addDays(date, 1) })}>
                        <ChevronRight className="size-5" />
                    </button>
                </div>
                {classes.length > 1 && (
                    <Select value={String(current.id)} onValueChange={(id) => go({ class: Number(id) })}>
                        <SelectTrigger aria-label="Class" className="!h-[42px] w-28 rounded-[11px] bg-card font-bold">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {classes.map((option) => (
                                <SelectItem key={option.id} value={String(option.id)}>
                                    {option.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                )}
                <Seg
                    id="view"
                    label="View"
                    value={view}
                    onChange={(next) => {
                        localStorage.setItem('attendance-view', next);
                        setView(next);
                    }}
                    options={[
                        { value: 'board', label: <><Kanban aria-hidden="true" className="size-4" /> Board</> },
                        { value: 'list', label: <><List aria-hidden="true" className="size-4" /> List</> },
                    ]}
                />
            </PageHead>

            <Marks key={`${current.id}/${date}`} classId={current.id} date={date} roster={roster} view={view} />
        </>
    );
}

function Marks({ classId, date, roster: initial, view }: { classId: number; date: string; roster: RosterRow[]; view: View }) {
    const { roster, state, mark } = useMarks(classId, date, initial);
    const unmarked = roster.filter((row) => row.status === null);

    if (roster.length === 0) {
        return (
            <div className="card">
                <Empty>No students were in this class on this day.</Empty>
            </div>
        );
    }

    return (
        <>
            <div className="mb-4 flex min-h-[42px] flex-wrap items-center gap-x-5 gap-y-3">
                <p className="text-sm text-muted-foreground">
                    <b className="text-foreground">{roster.length - unmarked.length}</b> of {roster.length} marked
                </p>
                <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-muted-foreground">
                    {state === 'saving' && (
                        <>
                            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" /> Saving
                        </>
                    )}
                    {state === 'saved' && (
                        <>
                            <Check aria-hidden="true" className="size-4 text-[var(--present)]" strokeWidth={3} /> Saved
                        </>
                    )}
                    {state === 'failed' && 'Not saved'}
                </p>
                <AnimatePresence>
                    {unmarked.length > 0 && (
                        <motion.button
                            type="button"
                            exit={{ opacity: 0, scale: 0.95 }}
                            whileTap={{ scale: 0.97 }}
                            className={cn(BTN_PRIMARY, 'ml-auto')}
                            onClick={() => mark(unmarked.map((row) => row.student_id), 'present')}
                        >
                            Mark {unmarked.length === roster.length ? 'all' : `the other ${unmarked.length}`} present
                        </motion.button>
                    )}
                </AnimatePresence>
            </div>
            {view === 'board' ? <Board roster={roster} mark={mark} /> : <Rows roster={roster} mark={mark} />}
        </>
    );
}

type ViewProps = { roster: RosterRow[]; mark: (ids: number[], status: Status) => void };

const columnAt = (x: number, y: number) =>
    document
        .elementsFromPoint(x, y)
        .find((element): element is HTMLElement => element instanceof HTMLElement && element.dataset.column !== undefined)?.dataset.column;

function Board({ roster, mark }: ViewProps) {
    const [dragged, setDragged] = useState<RosterRow | null>(null);
    const [over, setOver] = useState<string>();
    const [focusOn, setFocusOn] = useState<number>();
    const [menu, setMenu] = useState<number>();
    const justDragged = useRef(false);
    // Touch screens scroll the board with a finger, so they use the card's menu instead of dragging.
    const [canDrag] = useState(() => window.matchMedia('(pointer: fine)').matches);

    // A moved card is drawn again in its new column, so put the keyboard focus back on it.
    useEffect(() => {
        if (focusOn) {
            document.getElementById(`student-${focusOn}`)?.focus();
        }
    }, [focusOn, roster]);

    const columns: { id: string; label: string; color: string; status: Status | null }[] = [
        { id: 'unmarked', label: 'Not marked', color: 'var(--unmarked)', status: null },
        ...STATUSES.map((status) => ({ ...status, status: status.id })),
    ];

    return (
        <div className="-mx-4 overflow-x-auto px-4 pb-2 lg:mx-0 lg:overflow-visible lg:px-0">
            <div className="grid grid-cols-[repeat(5,minmax(200px,1fr))] items-start gap-3 lg:grid-cols-[repeat(5,minmax(0,1fr))]">
                {columns.map((column, c) => {
                    const rows = roster.filter((row) => row.status === column.status);
                    const target = dragged && column.status && over === column.id && dragged.status !== column.status;

                    return (
                        <motion.section
                            key={column.id}
                            data-column={column.id}
                            aria-labelledby={`column-${column.id}`}
                            className="relative min-h-[320px] rounded-[14px] p-2.5 transition-[background-color,box-shadow] duration-200"
                            style={{
                                zIndex: dragged?.status === column.status ? 10 : 0,
                                background: target ? 'var(--soft)' : 'var(--muted)',
                                boxShadow: `inset 0 3px 0 ${column.color}, inset 0 0 0 ${target ? `2px ${column.color}` : '1px var(--border)'}`,
                            }}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.4, ease: EASE, delay: c * 0.05 }}
                        >
                            <h2 id={`column-${column.id}`} className="flex items-center gap-2 px-1.5 pt-2 pb-3 text-[14.5px] font-bold">
                                {column.status ? <StatusMark status={column.status} /> : <span aria-hidden="true" className="hatch size-[18px] rounded-full" />}
                                {column.label}
                                <span className="ml-auto min-w-7 rounded-full bg-card px-2 py-0.5 text-center text-[12.5px] shadow-[inset_0_0_0_1px_var(--border)]">
                                    <Num value={rows.length} />
                                </span>
                            </h2>
                            <ul className="grid gap-2">
                                {rows.map((row) => (
                                    <motion.li
                                        key={row.student_id}
                                        layoutId={`card-${row.student_id}`}
                                        transition={{ layout: { duration: 0.4, ease: EASE_IO } }}
                                        drag={canDrag}
                                        dragSnapToOrigin
                                        dragElastic={1}
                                        dragMomentum={false}
                                        whileDrag={{ scale: 1.05, rotate: 2, zIndex: 20, boxShadow: '0 30px 60px -20px rgb(0 0 0 / .45)' }}
                                        onDragStart={() => {
                                            justDragged.current = true;
                                            setDragged(row);
                                        }}
                                        onDrag={(event) => setOver(columnAt((event as PointerEvent).clientX, (event as PointerEvent).clientY))}
                                        onDragEnd={(event) => {
                                            const status = columns.find((item) => item.id === columnAt((event as PointerEvent).clientX, (event as PointerEvent).clientY))?.status;
                                            setDragged(null);
                                            setOver(undefined);

                                            if (status) {
                                                mark([row.student_id], status);
                                            }
                                        }}
                                        className={cn('relative rounded-xl bg-card shadow-[inset_0_0_0_1px_var(--border),var(--shadow-card)]', canDrag && 'cursor-grab active:cursor-grabbing')}
                                    >
                                        <DropdownMenu open={menu === row.student_id} onOpenChange={(open) => setMenu(open ? row.student_id : undefined)}>
                                            <DropdownMenuTrigger
                                                id={`student-${row.student_id}`}
                                                className="flex w-full cursor-[inherit] items-center gap-2.5 rounded-xl p-2.5 text-left"
                                                // Radix opens on pointer down, so every drag would open the menu. A click opens it instead.
                                                onPointerDown={(event) => {
                                                    event.preventDefault();
                                                    justDragged.current = false;
                                                }}
                                                onClick={() => !justDragged.current && setMenu(row.student_id)}
                                                onKeyDown={(event) => {
                                                    const status = event.ctrlKey || event.metaKey || event.altKey ? undefined : statusForLetter(event.key);

                                                    if (status) {
                                                        event.preventDefault();
                                                        setFocusOn(row.student_id);
                                                        mark([row.student_id], status);
                                                    }
                                                }}
                                            >
                                                <Avatar name={row.name} size={32} />
                                                <span className="min-w-0">
                                                    <span className="block truncate text-[13.5px] font-bold">{row.name}</span>
                                                    <span className="block text-xs text-muted-foreground">
                                                        Roll {row.roll_no}
                                                        <span className="sr-only">, {column.label}</span>
                                                    </span>
                                                </span>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="start" className="min-w-44 rounded-xl p-1.5">
                                                {STATUSES.map((status) => (
                                                    <DropdownMenuItem
                                                        key={status.id}
                                                        disabled={status.id === row.status}
                                                        onSelect={() => mark([row.student_id], status.id)}
                                                        className="h-10 gap-2.5 rounded-lg px-2.5 font-semibold"
                                                    >
                                                        <StatusMark status={status.id} />
                                                        {status.label}
                                                        <kbd className="ml-auto font-sans text-xs text-muted-foreground">{status.letter}</kbd>
                                                    </DropdownMenuItem>
                                                ))}
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </motion.li>
                                ))}
                            </ul>
                        </motion.section>
                    );
                })}
            </div>
        </div>
    );
}

function Rows({ roster, mark }: ViewProps) {
    const focusRow = (index: number) =>
        document.getElementById(`row-${roster[Math.max(0, Math.min(roster.length - 1, index))].student_id}`)?.focus();

    return (
        <ul className="card grid p-0" aria-label="Students">
            {roster.map((row, i) => (
                <li
                    key={row.student_id}
                    id={`row-${row.student_id}`}
                    tabIndex={0}
                    aria-label={`${row.name}, roll ${row.roll_no}, ${row.status ? statusOf(row.status).label : 'not marked'}`}
                    onKeyDown={(event) => {
                        const status = event.ctrlKey || event.metaKey || event.altKey ? undefined : statusForLetter(event.key);

                        if (status) {
                            event.preventDefault();
                            mark([row.student_id], status);
                            focusRow(i + 1);
                        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                            event.preventDefault();
                            focusRow(i + (event.key === 'ArrowDown' ? 1 : -1));
                        }
                    }}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t px-4 py-2.5 transition-colors first:rounded-t-[18px] first:border-t-0 last:rounded-b-[18px] focus-visible:-outline-offset-2 sm:px-5"
                >
                    <span className="w-6 text-sm text-muted-foreground">{row.roll_no}</span>
                    <Avatar name={row.name} size={32} />
                    <span className="min-w-0 flex-1 truncate text-[14.5px] font-bold">{row.name}</span>
                    <span role="group" aria-label={`Status of ${row.name}`} className="grid w-full grid-cols-4 gap-1 sm:w-[400px]">
                        {STATUSES.map((status) => {
                            const on = row.status === status.id;

                            return (
                                <button
                                    key={status.id}
                                    type="button"
                                    tabIndex={-1}
                                    aria-pressed={on}
                                    onClick={() => mark([row.student_id], status.id)}
                                    className={cn(
                                        'inline-flex h-11 items-center justify-center gap-1 rounded-lg text-[12px] font-bold transition-[background-color,box-shadow,transform] active:scale-95 sm:h-9 sm:gap-1.5 sm:text-[13px]',
                                        on ? 'bg-muted text-foreground shadow-[inset_0_0_0_1.5px_var(--on)]' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                                    )}
                                    style={{ '--on': status.color } as React.CSSProperties}
                                >
                                    {on && <StatusMark status={status.id} size={15} />}
                                    {status.label}
                                </button>
                            );
                        })}
                    </span>
                </li>
            ))}
        </ul>
    );
}
