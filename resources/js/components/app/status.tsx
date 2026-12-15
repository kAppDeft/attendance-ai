import { Check, Clock, ShieldCheck, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { motion } from 'motion/react';
import { EASE_IO } from '@/components/app/motion';
import type { Counts, Status } from '@/types';

/** A status always shows its icon or name next to its colour. */
export const STATUSES: { id: Status; label: string; letter: string; color: string; icon: LucideIcon }[] = [
    { id: 'present', label: 'Present', letter: 'P', color: 'var(--present)', icon: Check },
    { id: 'late', label: 'Late', letter: 'L', color: 'var(--late)', icon: Clock },
    { id: 'absent', label: 'Absent', letter: 'A', color: 'var(--absent)', icon: X },
    { id: 'excused', label: 'Excused', letter: 'E', color: 'var(--excused)', icon: ShieldCheck },
];

export const statusOf = (id: Status) => STATUSES.find((status) => status.id === id)!;

export const statusForLetter = (letter: string): Status | undefined =>
    STATUSES.find((status) => status.letter === letter.toUpperCase())?.id;

export function StatusMark({ status, size = 18 }: { status: Status; size?: number }) {
    const { icon: Icon, color } = statusOf(status);

    return (
        <span
            aria-hidden="true"
            className="grid shrink-0 place-items-center rounded-full text-white"
            style={{ width: size, height: size, background: color }}
        >
            <Icon style={{ width: size * 0.62, height: size * 0.62 }} strokeWidth={3} />
        </span>
    );
}

/** One bar cut by status, with the figures below it in words. */
export function StatusSplit({ counts, unmarked }: { counts: Counts; unmarked: number }) {
    const parts = [
        ...STATUSES.map((status) => ({ id: status.id as string, value: counts[status.id], color: status.color })),
        { id: 'unmarked', value: unmarked, color: undefined },
    ];

    return (
        <>
            <div aria-hidden="true" className="flex h-7 gap-0.5">
                {parts
                    .filter((part) => part.value > 0)
                    .map((part) => (
                        <motion.span
                            key={part.id}
                            initial={{ flexGrow: 0 }}
                            animate={{ flexGrow: part.value }}
                            transition={{ duration: 0.7, ease: EASE_IO }}
                            className={`min-w-1 basis-0 rounded ${part.color ? '' : 'hatch'}`}
                            style={{ background: part.color }}
                        />
                    ))}
            </div>
            <dl className="mt-4 grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-x-6 gap-y-2.5 whitespace-nowrap">
                {STATUSES.map((status) => (
                    <div key={status.id} className="flex items-center gap-2 text-[13px]">
                        <StatusMark status={status.id} size={16} />
                        <dt className="text-muted-foreground">{status.label}</dt>
                        <dd className="ml-auto font-extrabold">{counts[status.id]}</dd>
                    </div>
                ))}
                <div className="flex items-center gap-2 text-[13px]">
                    <span aria-hidden="true" className="hatch size-4 rounded-full" />
                    <dt className="text-muted-foreground">Not marked</dt>
                    <dd className="ml-auto font-extrabold">{unmarked}</dd>
                </div>
            </dl>
        </>
    );
}
