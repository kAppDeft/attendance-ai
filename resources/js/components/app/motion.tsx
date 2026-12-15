import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { ComponentProps } from 'react';

/* Number counters, rising titles and magnetic buttons from Halden by Code and Chill. */

export const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_IO: [number, number, number, number] = [0.65, 0, 0.35, 1];

/** Cards land in reading order: a short rise with a hint of scale. */
export const land = (i: number) => ({
    initial: { opacity: 0, y: 16, scale: 0.985 },
    animate: { opacity: 1, y: 0, scale: 1 },
    transition: { duration: 0.5, ease: EASE, delay: 0.05 + i * 0.04 },
});

/** A number that counts to its new value. Screen readers get the final value only. */
export function Num({ value, suffix = '', decimals = 0, delay = 0 }: { value: number; suffix?: string; decimals?: number; delay?: number }) {
    const reduce = useReducedMotion();
    const [shown, setShown] = useState(0);
    const last = useRef(0);

    useEffect(() => {
        if (reduce) {
            return;
        }

        const controls = animate(last.current, value, {
            duration: 1,
            delay,
            ease: EASE,
            onUpdate: (next) => {
                last.current = next;
                setShown(next);
            },
        });

        return () => controls.stop();
    }, [value, reduce, delay]);

    return (
        <>
            <span aria-hidden="true">
                {(reduce ? value : shown).toFixed(decimals)}
                {suffix}
            </span>
            <span className="sr-only">
                {value.toFixed(decimals)}
                {suffix}
            </span>
        </>
    );
}

/** Page titles rise letter by letter out of a per-word mask. */
export function RiseTitle({ text }: { text: string }) {
    const words = text.split(' ');

    return (
        <h1 className="text-[clamp(26px,2.4vw,32px)] leading-[1.12] font-extrabold tracking-[-0.035em]">
            <span className="sr-only">{text}</span>
            {words.map((word, w) => {
                const before = words.slice(0, w).join('').length;

                return (
                    <span key={w} aria-hidden="true">
                        {w > 0 && ' '}
                        <span className="-mb-[0.12em] inline-block overflow-hidden pb-[0.12em] align-top">
                            {[...word].map((letter, l) => (
                                <motion.span
                                    key={l}
                                    className="inline-block"
                                    initial={{ y: '115%' }}
                                    animate={{ y: '0%' }}
                                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1], delay: (before + l) * 0.018 }}
                                >
                                    {letter}
                                </motion.span>
                            ))}
                        </span>
                    </span>
                );
            })}
        </h1>
    );
}

/** A button pulled a quarter of the way toward a mouse pointer. */
export function Magnetic({ children, ...props }: ComponentProps<typeof motion.button>) {
    const reduce = useReducedMotion();
    const x = useMotionValue(0);
    const y = useMotionValue(0);
    const springX = useSpring(x, { stiffness: 260, damping: 20 });
    const springY = useSpring(y, { stiffness: 260, damping: 20 });

    return (
        <motion.button
            type="button"
            {...props}
            style={{ x: springX, y: springY }}
            whileTap={{ scale: 0.97 }}
            onPointerMove={(event) => {
                if (reduce || event.pointerType !== 'mouse') {
                    return;
                }

                const box = event.currentTarget.getBoundingClientRect();
                x.set((event.clientX - box.left - box.width / 2) * 0.25);
                y.set((event.clientY - box.top - box.height / 2) * 0.3);
            }}
            onPointerLeave={() => {
                x.set(0);
                y.set(0);
            }}
        >
            {children}
        </motion.button>
    );
}
