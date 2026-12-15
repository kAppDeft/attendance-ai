import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { EASE } from '@/components/app/motion';
import { cn } from '@/lib/utils';

const STEPS = [
    {
        image: '/images/app/board.webp',
        alt: 'Attendance board for class 5A with a column for each status',
        title: 'Mark',
        text: 'Cards move between Present, Late, Absent and Excused, and each move saves at once. On a phone the same class is a list with four buttons a row.',
    },
    {
        image: '/images/app/chat.webp',
        alt: 'Chat panel showing one change with Cancel and Confirm buttons',
        title: 'Ask',
        text: 'Type what changed. The assistant finds the class and the student, then shows the change for you to confirm.',
    },
    {
        image: '/images/app/reports.webp',
        alt: 'Report with attendance by day, by class and by student',
        title: 'Notice',
        text: 'See who has dropped below 75%, how each class compares, and whether this month is better than the last.',
    },
];

/** The picture stays in place while the text beside it scrolls and changes it. */
export function PinnedScreens() {
    const [active, setActive] = useState(0);
    const still = useReducedMotion();

    return (
        <section aria-label="The app" className="mx-auto grid max-w-[100rem] gap-x-14 px-5 sm:px-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:px-16">
            <div className="lg:py-[18vh]">
                {STEPS.map((step, i) => (
                    <motion.div
                        key={step.title}
                        onViewportEnter={() => setActive(i)}
                        viewport={{ margin: '-48% 0px -48% 0px' }}
                        className="flex flex-col justify-center py-10 lg:min-h-[70vh] lg:py-0"
                    >
                        <h2 className={cn('text-[clamp(40px,5vw,76px)] leading-none font-extrabold tracking-[-0.045em] transition-colors duration-500', active === i ? 'text-[#ffd59a]' : 'lg:text-[#6d9297]')}>
                            {step.title}
                        </h2>
                        <p className="mt-5 max-w-[42ch] text-[17px] leading-relaxed text-[#c9d9d8]">{step.text}</p>
                        <img src={step.image} alt={step.alt} loading="lazy" width={1280} height={800} className="mt-7 w-full rounded-2xl lg:hidden" />
                    </motion.div>
                ))}
            </div>
            <div className="sticky top-0 hidden h-svh items-center lg:flex">
                <div className="relative aspect-[8/5] w-full">
                    {STEPS.map((step, i) => (
                        <motion.img
                            key={step.image}
                            src={step.image}
                            alt={step.alt}
                            aria-hidden={active !== i}
                            loading="lazy"
                            width={1280}
                            height={800}
                            className="absolute inset-0 size-full rounded-[20px] object-cover shadow-[0_0_0_1px_rgb(255_255_255/.14),0_50px_110px_-30px_rgb(0_0_0/.75)]"
                            initial={false}
                            animate={
                                still
                                    ? { opacity: active === i ? 1 : 0 }
                                    : {
                                          clipPath: active >= i ? 'inset(0% 0% 0% 0% round 20px)' : 'inset(100% 0% 0% 0% round 20px)',
                                          scale: active > i ? 0.95 : 1,
                                          y: active > i ? -22 : 0,
                                      }
                            }
                            transition={{ duration: still ? 0 : 0.85, ease: EASE }}
                        />
                    ))}
                </div>
            </div>
        </section>
    );
}
