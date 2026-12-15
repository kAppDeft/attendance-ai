import { Link, usePage } from '@inertiajs/react';
import { MotionConfig, motion } from 'motion/react';
import type { ReactNode } from 'react';
import { EASE } from '@/components/app/motion';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';

/** The school from the landing page, still, behind the form. */
export default function AuthLayout({ title, children }: { title?: string; children: ReactNode }) {
    const { name } = usePage().props;

    return (
        <MotionConfig reducedMotion="user">
            <div className="relative isolate flex min-h-svh flex-col overflow-hidden bg-[#0f3a42] px-4 py-5 sm:px-10 lg:px-16 lg:py-7">
                <motion.img
                    src="/images/school/gate.webp"
                    alt=""
                    fetchPriority="high"
                    className="absolute inset-0 -z-10 size-full object-cover"
                    initial={{ scale: 1.08 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 1.6, ease: EASE }}
                />
                <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(4_22_26/.45)_0%,transparent_22%)]" />
                <Link href={home()} viewTransition className="inline-flex items-center gap-2.5 self-start rounded-lg text-white">
                    <AppLogoIcon className="size-8 text-[#ffd59a]" />
                    <span className="text-xl font-extrabold tracking-[-0.04em]">{name}</span>
                </Link>
                <main className="grid flex-1 place-items-center py-8">
                    <motion.div
                        initial={{ opacity: 0, y: 28 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.7, ease: EASE, delay: 0.1 }}
                        className="w-full max-w-[400px] rounded-[22px] bg-card p-6 shadow-[0_50px_110px_-30px_rgb(0_0_0/.7)] sm:p-8"
                    >
                        <h1 className="mb-6 text-[28px] leading-tight font-extrabold tracking-[-0.04em]">{title}</h1>
                        {children}
                    </motion.div>
                </main>
            </div>
        </MotionConfig>
    );
}
