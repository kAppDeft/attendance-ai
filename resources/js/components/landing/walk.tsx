import { Link } from '@inertiajs/react';
import { ArrowRight } from 'lucide-react';
import { motion, useInView, useMotionTemplate, useReducedMotion, useScroll, useTransform } from 'motion/react';
import type { MotionValue } from 'motion/react';
import { Component, lazy, Suspense, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CHAPTERS } from '@/components/landing/chapters';
import { cn } from '@/lib/utils';
import { login } from '@/routes';

const Scene = lazy(() => import('@/components/landing/scene'));

const hasWebGL = () => {
    try {
        return !!document.createElement('canvas').getContext('webgl2');
    } catch {
        return false;
    }
};

/** If the 3D scene cannot load or run, the still picture behind it stays. */
class KeepStill extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError = () => ({ failed: true });
    render = () => (this.state.failed ? null : this.props.children);
}

export const LOGIN_BUTTON =
    'group inline-flex h-12 items-center gap-2.5 rounded-[13px] bg-[#ffd59a] px-6 text-[15px] font-extrabold text-[#0a2a2f] transition-[background-color,transform] duration-200 hover:bg-[#ffe2b8] active:scale-[0.97]';

export function LoginButton() {
    return (
        <Link href={login()} viewTransition className={LOGIN_BUTTON}>
            Log in
            <ArrowRight aria-hidden="true" className="size-[18px] transition-transform duration-200 group-hover:translate-x-1" strokeWidth={2.4} />
        </Link>
    );
}

const TITLE = 'max-w-[15ch] text-[clamp(38px,6.2vw,92px)] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance';
const TEXT = 'mt-5 max-w-[44ch] text-[clamp(16px,1.35vw,20px)] leading-relaxed text-[#e6eeec]';
const SHADE = 'absolute inset-0 max-md:bg-[linear-gradient(to_top,rgb(4_22_26/.94)_0%,rgb(4_22_26/.78)_34%,transparent_62%),linear-gradient(to_bottom,rgb(4_22_26/.4)_0%,transparent_18%)] md:bg-[radial-gradient(ellipse_75%_80%_at_0%_100%,rgb(4_22_26/.92)_0%,rgb(4_22_26/.7)_45%,transparent_100%),linear-gradient(to_bottom,rgb(4_22_26/.4)_0%,transparent_18%)]';

export function SchoolWalk() {
    const still = useReducedMotion();
    const [webgl] = useState(hasWebGL);

    return still || !webgl ? <StillWalk /> : <LiveWalk />;
}

function LiveWalk() {
    const section = useRef<HTMLElement>(null);
    const { scrollYProgress } = useScroll({ target: section, offset: ['start start', 'end end'] });
    const playing = useInView(section);
    const [ready, setReady] = useState(false);

    return (
        <section ref={section} className="relative h-[620svh]" aria-label="A walk through the school">
            <div className="sticky top-0 h-svh overflow-hidden bg-[#0f3a42]">
                <img src={CHAPTERS[0].still} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
                <KeepStill>
                    <Suspense fallback={null}>
                        <div className={cn('absolute inset-0 transition-opacity duration-1000', ready ? 'opacity-100' : 'opacity-0')}>
                            <Scene progress={scrollYProgress} playing={playing} onReady={() => setReady(true)} />
                        </div>
                    </Suspense>
                </KeepStill>
                <div aria-hidden="true" className={SHADE} />
                {CHAPTERS.map((chapter, i) => (
                    <Chapter key={chapter.title} progress={scrollYProgress} index={i} />
                ))}
                <motion.span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-[#ffd59a]" style={{ scaleX: scrollYProgress }} />
            </div>
        </section>
    );
}

function Chapter({ progress, index }: { progress: MotionValue<number>; index: number }) {
    const { at, title, text } = CHAPTERS[index];
    const first = index === 0;
    const last = index === CHAPTERS.length - 1;
    const FADE = 0.035;
    // The browser runs these itself and takes only positions from 0 to 1, so the ends have no fade before or after them.
    const steps = [...(first ? [] : [at[0] - FADE]), at[0], at[1], ...(last ? [] : [at[1] + FADE])];
    const values = (before: number, shown: number, after: number) => [...(first ? [] : [before]), shown, shown, ...(last ? [] : [after])];
    const opacity = useTransform(progress, steps, values(0, 1, 0));
    const y = useTransform(progress, steps, values(56, 0, -56));
    const blur = useTransform(progress, steps, values(10, 0, 10));
    const filter = useMotionTemplate`blur(${blur}px)`;
    const visibility = useTransform(opacity, (value) => (value < 0.02 ? 'hidden' : 'visible'));
    const Title = first ? 'h1' : 'h2';

    return (
        <motion.div style={{ opacity, y, filter, visibility }} className="absolute inset-x-0 bottom-0 px-5 pb-14 sm:px-10 sm:pb-16 lg:px-16 lg:pb-20">
            <Title className={TITLE}>{title}</Title>
            <p className={TEXT}>{text}</p>
            {first && (
                <p className="mt-8">
                    <LoginButton />
                </p>
            )}
        </motion.div>
    );
}

/** The same text over still pictures, for reduced motion and for browsers without WebGL. */
function StillWalk() {
    return (
        <section aria-label="A walk through the school">
            {CHAPTERS.map(({ still, title, text }, i) => {
                const Title = i === 0 ? 'h1' : 'h2';

                return (
                    <div key={title} className="relative flex min-h-[86svh] items-end overflow-hidden px-5 py-14 sm:px-10 lg:px-16 lg:py-20">
                        <img src={still} alt="" loading={i === 0 ? 'eager' : 'lazy'} className="absolute inset-0 size-full object-cover" />
                        <div aria-hidden="true" className={SHADE} />
                        <div className="relative">
                            <Title className={TITLE}>{title}</Title>
                            <p className={TEXT}>{text}</p>
                            {i === 0 && (
                                <p className="mt-8">
                                    <LoginButton />
                                </p>
                            )}
                        </div>
                    </div>
                );
            })}
        </section>
    );
}
