import { Head, Link, router, usePage } from '@inertiajs/react';
import { ArrowUpRight, CalendarCheck, Sparkles } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { EASE, land, Magnetic, Num } from '@/components/app/motion';
import { Avatar, BTN_PRIMARY, CARD_SUB, CARD_TITLE, Empty, LINK, Meter, PageHead } from '@/components/app/parts';
import { STATUSES, StatusSplit } from '@/components/app/status';
import { useAsk } from '@/components/chat/context';
import { formatDay } from '@/lib/dates';
import { attendance, reports } from '@/routes';
import type { ClassDay, Counts, DayTotal, StudentSummary } from '@/types';

type Props = { today: string; classes: ClassDay[]; days: DayTotal[]; low: StudentSummary[]; lowPercent: number };

function greeting() {
    const hour = new Date().getHours();

    return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

export default function Dashboard({ today, classes, days, low, lowPercent }: Props) {
    const { user } = usePage().props.auth;
    const ask = useAsk();

    const counts = Object.fromEntries(STATUSES.map(({ id }) => [id, classes.reduce((sum, row) => sum + row[id], 0)])) as Counts;
    const unmarked = classes.reduce((sum, row) => sum + row.unmarked, 0);
    const marked = STATUSES.reduce((sum, { id }) => sum + counts[id], 0);
    const total = marked + unmarked;
    const percent = days.find((day) => day.date === today)?.percent ?? null;
    const open = classes.find((row) => row.unmarked > 0);
    const questions = [
        'Who is absent today?',
        open ? `Who is not marked yet in ${open.name}?` : 'How did this week compare with last week?',
        `Who is below ${lowPercent}% this month?`,
    ];

    return (
        <>
            <Head title="Home" />
            <PageHead
                eyebrow={formatDay(today, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                title={`${greeting()}, ${user.name.split(' ')[0]}`}
            >
                {classes.length > 0 && (
                    <Magnetic className={`${BTN_PRIMARY} flex-1 sm:flex-none`} onClick={() => router.visit(attendance({ query: open ? { class: open.class_id } : {} }))}>
                        <CalendarCheck aria-hidden="true" className="size-[18px]" />
                        Take attendance
                    </Magnetic>
                )}
            </PageHead>

            {classes.length === 0 ? (
                <div className="card">
                    <Empty>{user.role === 'admin' ? 'No classes yet.' : 'No classes are assigned to you yet.'}</Empty>
                </div>
            ) : (
                <div className="grid gap-3.5 md:grid-cols-2 xl:grid-cols-12">
                    <motion.section {...land(0)} className="card hero grid content-between gap-7 md:col-span-2 xl:col-span-7" aria-labelledby="h-today">
                        <div className="flex justify-between gap-4">
                            <div>
                                <h2 id="h-today" className="text-sm font-bold text-[#c5e0e1]">
                                    Attendance today
                                </h2>
                                <p className="mt-2 text-[clamp(44px,4.6vw,64px)] leading-none font-extrabold tracking-[-0.05em]">
                                    {percent === null ? 'Not started' : <Num value={percent} decimals={percent % 1 ? 1 : 0} suffix="%" delay={0.2} />}
                                </p>
                            </div>
                            <Link
                                href={reports()}
                                aria-label="Open reports"
                                className="grid size-10 shrink-0 place-items-center rounded-[10px] shadow-[inset_0_0_0_1px_currentColor] transition duration-300 hover:rotate-45 hover:bg-[#eef7f7] hover:text-[var(--a950)]"
                            >
                                <ArrowUpRight aria-hidden="true" className="size-[18px]" />
                            </Link>
                        </div>
                        <div>
                            <div
                                role="meter"
                                aria-label="Students marked today"
                                aria-valuemin={0}
                                aria-valuemax={total}
                                aria-valuenow={marked}
                                className="h-2.5 overflow-hidden rounded-full bg-[#eef7f7]/15"
                            >
                                <motion.span
                                    className="block h-full origin-left rounded-full"
                                    style={{ background: 'linear-gradient(90deg, var(--a400), var(--a100))' }}
                                    initial={{ scaleX: 0 }}
                                    animate={{ scaleX: total ? marked / total : 0 }}
                                    transition={{ duration: 1.2, ease: EASE, delay: 0.25 }}
                                />
                            </div>
                            <p className="mt-2.5 flex justify-between text-[13px] text-[#c5e0e1]">
                                <span>
                                    <b className="text-white">{marked}</b> of {total} students marked
                                </span>
                                <span>{unmarked === 0 ? 'All done' : `${unmarked} to go`}</span>
                            </p>
                        </div>
                    </motion.section>

                    <motion.section {...land(1)} className="card md:col-span-2 xl:col-span-5" aria-labelledby="h-split">
                        <h2 id="h-split" className={`${CARD_TITLE} mb-5`}>
                            By status
                        </h2>
                        <StatusSplit counts={counts} unmarked={unmarked} />
                    </motion.section>

                    <motion.section {...land(2)} className="card flex flex-col md:col-span-2 xl:col-span-5" aria-labelledby="h-days">
                        <h2 id="h-days" className={CARD_TITLE}>
                            Last {days.length} school days
                        </h2>
                        {days.length === 0 ? <Empty>No attendance in the last month.</Empty> : <DayBars days={days} today={today} />}
                    </motion.section>

                    <motion.section {...land(3)} className="card xl:col-span-4" aria-labelledby="h-low">
                        <div className="flex items-start justify-between gap-3">
                            <h2 id="h-low" className={CARD_TITLE}>
                                Below {lowPercent}%<span className={CARD_SUB}>Last 30 days</span>
                            </h2>
                            <Link href={reports()} className={LINK}>
                                View all
                            </Link>
                        </div>
                        {low.length === 0 ? (
                            <Empty>Everyone is at {lowPercent}% or above.</Empty>
                        ) : (
                            <ul className="mt-2.5">
                                {low.map((row) => (
                                    <li key={row.student_id} className="flex items-center gap-3 border-t py-2.5 first:border-t-0">
                                        <Avatar name={row.name} />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-bold">{row.name}</span>
                                            <span className="block text-xs text-muted-foreground">
                                                {row.class} · {row.absent} {row.absent === 1 ? 'day' : 'days'} absent
                                            </span>
                                        </span>
                                        <b className="text-sm font-extrabold">{row.percent}%</b>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </motion.section>

                    <motion.section {...land(4)} className="card flex flex-col bg-soft xl:col-span-3" aria-labelledby="h-ask">
                        <h2 id="h-ask" className={`${CARD_TITLE} flex items-center gap-2`}>
                            <span
                                aria-hidden="true"
                                className="grid size-[26px] place-items-center rounded-lg text-[#f1f8f8]"
                                style={{ background: 'linear-gradient(135deg, var(--a600), var(--a950))' }}
                            >
                                <Sparkles className="size-[15px]" />
                            </span>
                            Ask
                        </h2>
                        <ul className="mt-4 grid gap-2">
                            {questions.map((question) => (
                                <li key={question}>
                                    <button
                                        type="button"
                                        onClick={() => ask(question)}
                                        className="min-h-11 w-full rounded-xl bg-card px-3.5 py-2.5 text-left text-[13.5px] font-semibold shadow-[inset_0_0_0_1px_var(--border)] transition hover:shadow-[inset_0_0_0_1.5px_var(--ink-accent)] active:scale-[0.98]"
                                    >
                                        {question}
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </motion.section>

                    <motion.section {...land(5)} className="card md:col-span-2 xl:col-span-12" aria-labelledby="h-classes">
                        <h2 id="h-classes" className={CARD_TITLE}>
                            Classes today
                        </h2>
                        <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                            {classes.map((row, i) => {
                                const size = STATUSES.reduce((sum, { id }) => sum + row[id], row.unmarked);

                                return (
                                    <li key={row.class_id}>
                                        <Link href={attendance({ query: { class: row.class_id } })} className="group block rounded-lg">
                                            <span className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                                                <span className="font-extrabold group-hover:underline">{row.name}</span>
                                                <span className="text-[13px] text-muted-foreground">
                                                    {size === 0 ? (
                                                        'No students'
                                                    ) : (
                                                        <>
                                                            <b className="text-foreground">{size - row.unmarked}</b> of {size} marked
                                                        </>
                                                    )}
                                                </span>
                                            </span>
                                            <Meter label={`${row.name} marked`} value={size - row.unmarked} max={size} delay={0.3 + i * 0.05} />
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </motion.section>
                </div>
            )}
        </>
    );
}

function DayBars({ days, today }: { days: DayTotal[]; today: string }) {
    const [active, setActive] = useState(days.length - 1);
    const shown = days[Math.min(active, days.length - 1)];

    return (
        <>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground" aria-live="polite">
                {formatDay(shown.date)}: <b className="text-foreground">{shown.percent === null ? 'everyone excused' : `${shown.percent}% attended`}</b>, {shown.absent} absent
            </p>
            <ol className="mt-5 flex min-h-[170px] flex-1 items-stretch gap-2">
                {days.map((day, i) => (
                    <li key={day.date} className="flex min-w-0 flex-1">
                        <button
                            type="button"
                            aria-pressed={i === active}
                            aria-label={`${day.date === today ? 'Today, ' : ''}${formatDay(day.date)}: ${day.percent ?? 'no'}${day.percent === null ? ' percentage' : '%'}`}
                            onClick={() => setActive(i)}
                            onFocus={() => setActive(i)}
                            onPointerEnter={(event) => event.pointerType === 'mouse' && setActive(i)}
                            className="flex w-full flex-col items-center gap-2 rounded-lg"
                        >
                            <span className="flex w-full flex-1 items-end justify-center border-b">
                                <motion.span
                                    className={`w-6 origin-bottom rounded-t ${day.percent === null ? 'hatch' : 'bg-ink-accent'}`}
                                    style={{ height: `${day.percent ?? 4}%` }}
                                    initial={{ scaleY: 0, opacity: 1 }}
                                    animate={{ scaleY: 1, opacity: i === active ? 1 : 0.45 }}
                                    transition={{ duration: 0.7, ease: EASE, delay: 0.2 + i * 0.04, opacity: { duration: 0.2 } }}
                                />
                            </span>
                            <span className={`text-xs ${day.date === today ? 'font-extrabold' : 'font-semibold text-muted-foreground'}`}>
                                {day.date === today ? 'Today' : formatDay(day.date, { weekday: 'short' })}
                            </span>
                        </button>
                    </li>
                ))}
            </ol>
        </>
    );
}
