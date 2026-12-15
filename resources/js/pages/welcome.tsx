import { Head, Link, usePage } from '@inertiajs/react';
import AppLogoIcon from '@/components/app-logo-icon';
import { PinnedScreens } from '@/components/landing/pinned';
import { LoginButton, SchoolWalk } from '@/components/landing/walk';
import { login } from '@/routes';

export default function Welcome() {
    const { name } = usePage().props;

    return (
        <div className="dark bg-[#06191d] text-white">
            <Head>
                <meta name="description" content="Class attendance you can mark by hand, or by asking." />
            </Head>
            <header className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-5 py-5 sm:px-10 lg:px-16 lg:py-7">
                <span className="inline-flex items-center gap-2.5">
                    <AppLogoIcon className="size-8 text-[#ffd59a]" />
                    <span className="text-xl font-extrabold tracking-[-0.04em]">{name}</span>
                </span>
                <Link href={login()} viewTransition className="inline-flex h-11 items-center rounded-xl px-4 text-[15px] font-bold shadow-[inset_0_0_0_1.5px_rgb(255_255_255/.5)] transition-colors hover:bg-white hover:text-[#0a2a2f]">
                    Log in
                </Link>
            </header>
            <main>
                <SchoolWalk />
                <div className="py-16 lg:py-0">
                    <PinnedScreens />
                </div>
                <section className="flex flex-col items-center px-5 pt-16 pb-28 text-center lg:pb-36">
                    <h2 className="max-w-[14ch] text-[clamp(40px,6vw,88px)] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance">The bell is about to ring.</h2>
                    <p className="mt-9">
                        <LoginButton />
                    </p>
                </section>
            </main>
        </div>
    );
}
