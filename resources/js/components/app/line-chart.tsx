import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { EASE } from '@/components/app/motion';
import { STATUSES } from '@/components/app/status';
import { formatDay } from '@/lib/dates';
import type { DayTotal } from '@/types';

const PAD = { left: 44, right: 14, top: 14, bottom: 6 };
const HEIGHT = 240;

/** Attendance per marked day. Days where everyone was excused have no percentage and are left out. */
export function LineChart({ days, low }: { days: DayTotal[]; low: number }) {
    const points = days.filter((day): day is DayTotal & { percent: number } => day.percent !== null);
    const box = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(600);
    const [hover, setHover] = useState(-1);

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(box.current!);

        return () => observer.disconnect();
    }, []);

    const last = points.length - 1;
    const active = hover > last ? -1 : hover;
    const floor = Math.max(0, Math.min(low, Math.floor((Math.min(...points.map((point) => point.percent)) - 1) / 10) * 10) - 5);
    const bottom = Math.floor(floor / 10) * 10;
    const x = (i: number) => PAD.left + (last === 0 ? 0.5 : i / last) * (width - PAD.left - PAD.right);
    const y = (value: number) => PAD.top + (1 - (value - bottom) / (100 - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
    const line = points.map((point, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(point.percent).toFixed(1)}`).join('');
    const step = bottom < 50 ? 20 : 10;
    const ticks = Array.from({ length: Math.floor((100 - bottom) / step) + 1 }, (_, i) => 100 - i * step);
    const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor(width / 84))));
    const tipWidth = 172;
    const point = points[active];

    return (
        <div
            ref={box}
            className="relative mt-4 rounded-lg"
            tabIndex={0}
            role="group"
            aria-label="Attendance by day. Use the left and right arrow keys to read each day."
            onPointerMove={(event) => {
                const left = event.clientX - event.currentTarget.getBoundingClientRect().left;
                setHover(Math.max(0, Math.min(last, Math.round(((left - PAD.left) / (width - PAD.left - PAD.right)) * last))));
            }}
            onPointerLeave={() => setHover(-1)}
            onBlur={() => setHover(-1)}
            onKeyDown={(event) => {
                const move = { ArrowLeft: -1, ArrowRight: 1 }[event.code];

                if (move) {
                    event.preventDefault();
                    setHover((current) => Math.max(0, Math.min(last, current < 0 ? last : current + move)));
                }
            }}
        >
            <svg width={width} height={HEIGHT} className="block w-full overflow-visible" aria-hidden="true">
                {ticks.map((tick) => (
                    <g key={tick}>
                        <line x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke="var(--border)" />
                        <text x={PAD.left - 10} y={y(tick) + 4} textAnchor="end" fill="var(--muted-foreground)" fontSize={11.5} fontWeight={600}>
                            {tick}%
                        </text>
                    </g>
                ))}
                <line x1={PAD.left} x2={width - PAD.right} y1={y(low)} y2={y(low)} stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="6 4" />
                <text x={width - PAD.right} y={y(low) - 6} textAnchor="end" fill="var(--muted-foreground)" fontSize={11.5} fontWeight={700}>
                    Low {low}%
                </text>
                <motion.path
                    key={line}
                    d={line}
                    fill="none"
                    stroke="var(--ink-accent)"
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 1, ease: EASE }}
                />
                {(point ? [active] : [last]).map((i) => (
                    <g key={i}>
                        {point && <line x1={x(i)} x2={x(i)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--unmarked)" />}
                        <circle cx={x(i)} cy={y(points[i].percent)} r={5} fill="var(--ink-accent)" stroke="var(--card)" strokeWidth={2} />
                    </g>
                ))}
            </svg>
            <div aria-hidden="true" className="relative mt-2 h-5 text-xs font-semibold text-muted-foreground">
                {points.map(
                    (item, i) =>
                        (last - i) % every === 0 && (
                            <span key={item.date} className="absolute -translate-x-1/2 whitespace-nowrap" style={{ left: Math.min(x(i), width - 22) }}>
                                {formatDay(item.date, { day: 'numeric', month: 'short' })}
                            </span>
                        ),
                )}
            </div>
            <div aria-live="polite">
                {point && (
                    <div
                        className="pointer-events-none absolute top-0 z-10 rounded-xl bg-popover px-3 py-2.5 text-[12.5px] shadow-[var(--pop)]"
                        style={{ width: tipWidth, left: x(active) + 16 + tipWidth > width ? x(active) - 16 - tipWidth : x(active) + 16 }}
                    >
                        <p className="flex justify-between font-extrabold">
                            <span>{formatDay(point.date)}</span>
                            <span>{point.percent}%</span>
                        </p>
                        {STATUSES.map((status) => (
                            <p key={status.id} className="mt-1 flex justify-between text-muted-foreground">
                                <span>{status.label}</span>
                                <span className="font-bold text-foreground">{point[status.id]}</span>
                            </p>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
}
