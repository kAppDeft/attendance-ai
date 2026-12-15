import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import { EASE, EASE_IO, RiseTitle } from '@/components/app/motion';
import { cn } from '@/lib/utils';

/* Layout parts from Halden by Code and Chill. */

const BTN =
    'inline-flex h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-[11px] px-[18px] text-[14.5px] font-bold transition-colors disabled:opacity-60';
export const BTN_PRIMARY = `${BTN} bg-primary text-primary-foreground shadow-[inset_0_-1px_0_rgb(0_0_0/.18)] hover:bg-[var(--primary-hover)]`;
export const BTN_GHOST = `${BTN} bg-card text-foreground shadow-[inset_0_0_0_1px_var(--hair-strong)] hover:bg-muted`;
export const ICON_BTN =
    'relative grid size-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground';
export const LINK = 'rounded-md text-[13px] font-bold text-ink-accent hover:underline hover:underline-offset-[3px]';
export const CARD_TITLE = 'text-[15.5px] font-extrabold tracking-[-0.02em]';
export const CARD_SUB = 'mt-0.5 block text-[12.5px] text-muted-foreground';

export function PageHead({ eyebrow, title, children }: { eyebrow: string; title: string; children?: ReactNode }) {
    return (
        <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3.5">
            <div className="min-w-0">
                <motion.p
                    className="mb-1.5 text-[13px] font-bold text-ink-accent"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, ease: EASE }}
                >
                    {eyebrow}
                </motion.p>
                <RiseTitle text={title} />
            </div>
            {children && <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">{children}</div>}
        </div>
    );
}

/** Segmented control: one pill travels to the pressed button. */
export function Seg<T extends string | number>({
    id,
    label,
    value,
    options,
    onChange,
}: {
    id: string;
    label: string;
    value: T;
    options: { value: T; label: ReactNode }[];
    onChange: (value: T) => void;
}) {
    return (
        <div
            role="group"
            aria-label={label}
            className="no-scrollbar relative isolate inline-flex max-w-full gap-0.5 overflow-x-auto rounded-[11px] bg-muted p-[3px] shadow-[inset_0_0_0_1px_var(--border)]"
        >
            {options.map((option) => {
                const on = option.value === value;

                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onChange(option.value)}
                        className={cn(
                            'relative inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-[13.5px] font-bold whitespace-nowrap transition-colors',
                            on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                        )}
                    >
                        {on && (
                            <motion.span
                                layoutId={`${id}-seg`}
                                className="absolute inset-0 -z-10 rounded-lg bg-card shadow-[0_0_0_1px_var(--hair-strong),0_1px_3px_rgb(0_0_0/.08)]"
                                transition={{ duration: 0.4, ease: EASE_IO }}
                            />
                        )}
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
}

const TINTS = ['#f3cdb8', '#cfe0f6', '#d6efd6', '#f1dcf2', '#f6e5b9', '#d3ece9'];

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
    const initials = name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0].toUpperCase())
        .join('');
    const tint = TINTS[[...name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0) % TINTS.length];

    return (
        <span
            aria-hidden="true"
            className="grid shrink-0 place-items-center rounded-full font-bold text-[#111a1b]/80"
            style={{ width: size, height: size, fontSize: Math.round(size * 0.35), background: tint }}
        >
            {initials}
        </span>
    );
}

export function Meter({ label, value, max, delay = 0 }: { label: string; value: number; max: number; delay?: number }) {
    return (
        <span
            role="meter"
            aria-label={label}
            aria-valuemin={0}
            aria-valuemax={max}
            aria-valuenow={value}
            className="block h-1.5 overflow-hidden rounded-full bg-muted"
        >
            <motion.span
                className="block h-full origin-left rounded-full bg-ink-accent"
                initial={{ scaleX: 0 }}
                animate={{ scaleX: max === 0 ? 0 : value / max }}
                transition={{ duration: 0.9, ease: EASE, delay }}
            />
        </span>
    );
}

export function Empty({ children }: { children: ReactNode }) {
    return <div className="grid justify-items-center gap-3 px-4 py-12 text-center text-sm text-muted-foreground">{children}</div>;
}
