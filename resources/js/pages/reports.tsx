import { Head, router } from '@inertiajs/react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { LineChart } from '@/components/app/line-chart';
import { EASE, land, Num } from '@/components/app/motion';
import { Avatar, BTN_GHOST, CARD_SUB, CARD_TITLE, Empty, PageHead, Seg } from '@/components/app/parts';
import { STATUSES, StatusMark } from '@/components/app/status';
import { formatDay } from '@/lib/dates';
import { reports } from '@/routes';
import type { ClassOption, Counts, DayTotal, StudentSummary } from '@/types';

type Total = Counts & { percent: number | null };
type Props = {
    days: DayTotal[];
    total: Total;
    before: Total;
    classes: (Total & ClassOption)[];
    students: StudentSummary[];
    allClasses: ClassOption[];
    filters: { class: number | null; days: number };
    ranges: number[];
    lowPercent: number;
};

const ROWS = 10;

export default function Reports({ days, total, before, classes, students, allClasses, filters, ranges, lowPercent }: Props) {
    const [table, setTable] = useState<'chart' | 'table'>('chart');
    const [all, setAll] = useState(false);
    const filter = (change: Partial<Props['filters']>) => {
        const next = { ...filters, ...change };
        router.get(reports.url(), { days: next.days, class: next.class ?? undefined }, { preserveState: true, preserveScroll: true });
    };
    const change = total.percent !== null && before.percent !== null ? Math.round((total.percent - before.percent) * 10) / 10 : null;
    const withPercent = days.some((day) => day.percent !== null);

    return (
        <>
            <Head title="Reports" />
            <PageHead eyebrow={allClasses.find((option) => option.id === filters.class)?.name ?? 'All classes'} title="Reports">
                {allClasses.length > 1 && (
                    <select
                        aria-label="Class"
                        value={filters.class ?? ''}
                        onChange={(event) => filter({ class: event.target.value ? Number(event.target.value) : null })}
                        className="h-[42px] rounded-[11px] border border-input bg-card px-3 text-sm font-bold"
                    >
                        <option value="">All classes</option>
                        {allClasses.map((option) => (
                            <option key={option.id} value={option.id}>
                                {option.name}
                            </option>
                        ))}
                    </select>
                )}
                <Seg id="range" label="Period" value={filters.days} onChange={(value) => filter({ days: value })} options={ranges.map((value) => ({ value, label: `${value} days` }))} />
            </PageHead>

            {days.length === 0 ? (
                <div className="card">
                    <Empty>No attendance in this period.</Empty>
                </div>
            ) : (
                <div className="grid gap-3.5 lg:grid-cols-12">
                    <motion.section {...land(0)} className="card lg:col-span-12" aria-label="Totals">
                        <dl className="grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-5">
                            <div className="col-span-2 sm:col-span-1">
                                <dt className="text-[13px] font-semibold text-muted-foreground">Attendance</dt>
                                <dd className="mt-1 text-[32px] leading-none font-extrabold tracking-[-0.04em]">
                                    {total.percent === null ? 'None' : <Num value={total.percent} decimals={1} suffix="%" />}
                                </dd>
                                {change !== null && change !== 0 && (
                                    <dd className="mt-2 flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                                        {change > 0 ? <ChevronUp aria-hidden="true" className="size-3.5" strokeWidth={3} /> : <ChevronDown aria-hidden="true" className="size-3.5" strokeWidth={3} />}
                                        {Math.abs(change)} points {change > 0 ? 'up' : 'down'} on the {filters.days} days before
                                    </dd>
                                )}
                            </div>
                            {STATUSES.map((status) => (
                                <div key={status.id}>
                                    <dt className="flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground">
                                        <StatusMark status={status.id} size={15} /> {status.label}
                                    </dt>
                                    <dd className="mt-1 text-2xl font-extrabold tracking-[-0.03em]">
                                        <Num value={total[status.id]} />
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </motion.section>

                    <motion.section {...land(1)} className="card lg:col-span-8" aria-labelledby="h-trend">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 id="h-trend" className={CARD_TITLE}>
                                Attendance by day
                            </h2>
                            <Seg
                                id="trend"
                                label="Show as"
                                value={table}
                                onChange={setTable}
                                options={[
                                    { value: 'chart', label: 'Chart' },
                                    { value: 'table', label: 'Table' },
                                ]}
                            />
                        </div>
                        {table === 'table' ? (
                            <DayTable days={days} />
                        ) : withPercent ? (
                            <LineChart days={days} low={lowPercent} />
                        ) : (
                            <Empty>Everyone was excused in this period.</Empty>
                        )}
                    </motion.section>

                    <motion.section {...land(2)} className="card lg:col-span-4" aria-labelledby="h-compare">
                        <h2 id="h-compare" className={CARD_TITLE}>
                            By class
                        </h2>
                        <ol className="mt-5 grid gap-5">
                            {[...classes]
                                .sort((a, b) => (b.percent ?? -1) - (a.percent ?? -1))
                                .map((row, i) => (
                                    <li key={row.id}>
                                        <p className="mb-2 flex justify-between text-sm">
                                            <span className="font-bold">{row.name}</span>
                                            <b className="font-extrabold">{row.percent === null ? 'None' : `${row.percent}%`}</b>
                                        </p>
                                        <span aria-hidden="true" className="block h-3 rounded bg-muted">
                                            <motion.span
                                                className="block h-full origin-left rounded-r bg-ink-accent"
                                                initial={{ scaleX: 0 }}
                                                animate={{ scaleX: (row.percent ?? 0) / 100 }}
                                                transition={{ duration: 0.8, ease: EASE, delay: 0.2 + i * 0.05 }}
                                            />
                                        </span>
                                    </li>
                                ))}
                        </ol>
                    </motion.section>

                    <motion.section {...land(3)} className="card px-0 lg:col-span-12" aria-labelledby="h-students">
                        <h2 id="h-students" className={`${CARD_TITLE} px-5`}>
                            By student<span className={CARD_SUB}>Lowest first</span>
                        </h2>
                        <div className="mt-3 overflow-x-auto" tabIndex={0} role="region" aria-labelledby="h-students">
                            <table className="w-full text-sm">
                                <thead className="text-left text-[12.5px] text-muted-foreground">
                                    <tr>
                                        <th scope="col" className="py-2 pl-5 font-semibold">
                                            Student
                                        </th>
                                        <th scope="col" className="px-3 py-2 text-right font-semibold">
                                            Attendance
                                        </th>
                                        {STATUSES.map((status) => (
                                            <th key={status.id} scope="col" className="px-3 py-2 text-right font-semibold last:pr-5">
                                                {status.label}
                                            </th>
                                        ))}
                                    </tr>
                                </thead>
                                <tbody>
                                    {(all ? students : students.slice(0, ROWS)).map((row) => (
                                        <tr key={row.student_id} className="border-t">
                                            <td className="py-2.5 pl-5">
                                                <span className="flex items-center gap-3">
                                                    <Avatar name={row.name} />
                                                    <span>
                                                        <span className="block font-bold whitespace-nowrap">{row.name}</span>
                                                        <span className="block text-xs text-muted-foreground">{row.class}</span>
                                                    </span>
                                                </span>
                                            </td>
                                            <td className="px-3 text-right font-extrabold whitespace-nowrap">
                                                {row.percent !== null && row.percent < lowPercent && (
                                                    <span className="mr-2 rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-bold shadow-[inset_0_0_0_1px_var(--absent)]">Low</span>
                                                )}
                                                {row.percent === null ? 'None' : `${row.percent}%`}
                                            </td>
                                            {STATUSES.map((status) => (
                                                <td key={status.id} className="px-3 text-right text-muted-foreground last:pr-5">
                                                    {row[status.id]}
                                                </td>
                                            ))}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        {students.length > ROWS && (
                            <div className="px-5 pt-4">
                                <button type="button" className={BTN_GHOST} aria-expanded={all} onClick={() => setAll(!all)}>
                                    {all ? `Show the lowest ${ROWS}` : `Show all ${students.length}`}
                                </button>
                            </div>
                        )}
                    </motion.section>
                </div>
            )}
        </>
    );
}

function DayTable({ days }: { days: DayTotal[] }) {
    return (
        <div className="mt-4 max-h-[268px] overflow-auto" tabIndex={0} role="region" aria-label="Attendance by day">
            <table className="w-full text-sm">
                <thead className="sticky top-0 bg-card text-left text-[12.5px] text-muted-foreground">
                    <tr>
                        <th scope="col" className="py-2 font-semibold">
                            Day
                        </th>
                        <th scope="col" className="px-2 text-right font-semibold">
                            Attendance
                        </th>
                        {STATUSES.map((status) => (
                            <th key={status.id} scope="col" className="px-2 text-right font-semibold">
                                {status.label}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {[...days].reverse().map((day) => (
                        <tr key={day.date} className="border-t">
                            <td className="py-2 font-semibold whitespace-nowrap">{formatDay(day.date)}</td>
                            <td className="px-2 text-right font-extrabold">{day.percent === null ? 'None' : `${day.percent}%`}</td>
                            {STATUSES.map((status) => (
                                <td key={status.id} className="px-2 text-right text-muted-foreground">
                                    {day[status.id]}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
