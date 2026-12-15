import { Link, router, usePage } from '@inertiajs/react';
import { CalendarCheck, ChartLine, GraduationCap, LayoutDashboard, LogOut, Moon, Settings, Sparkles, Sun, Users } from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { EASE, EASE_IO } from '@/components/app/motion';
import { Avatar, ICON_BTN } from '@/components/app/parts';
import { ChatContext } from '@/components/chat/context';
import { ChatPanel } from '@/components/chat/chat-panel';
import { useChat } from '@/components/chat/use-chat';
import AppLogoIcon from '@/components/app-logo-icon';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useAppearance } from '@/hooks/use-appearance';
import { cn } from '@/lib/utils';
import { attendance, classes, dashboard, logout, reports, students } from '@/routes';
import { edit as settings } from '@/routes/profile';

const NAV = [
    { label: 'Home', page: 'dashboard', href: dashboard(), icon: LayoutDashboard },
    { label: 'Attendance', page: 'attendance', href: attendance(), icon: CalendarCheck },
    { label: 'Classes', page: 'classes', href: classes(), icon: GraduationCap },
    { label: 'Students', page: 'students', href: students(), icon: Users },
    { label: 'Reports', page: 'reports', href: reports(), icon: ChartLine },
];

export default function AppLayout({ children }: { children: ReactNode }) {
    const { component, props } = usePage();
    const { user } = props.auth;
    const { resolvedAppearance, updateAppearance } = useAppearance();
    const dark = resolvedAppearance === 'dark';
    const chat = useChat();
    const [open, setOpen] = useState(false);
    const openButton = useRef<HTMLButtonElement>(null);

    const ask = (message: string) => {
        setOpen(true);
        void chat.send(message);
    };

    const close = () => {
        setOpen(false);
        openButton.current?.focus();
    };

    return (
        <MotionConfig reducedMotion="user">
            <ChatContext value={{ ask }}>
                <a
                    href="#main"
                    className="sr-only z-50 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
                >
                    Skip to content
                </a>

                <header className="sticky top-0 z-30 bg-[var(--bar)] shadow-[0_1px_0_var(--border)] backdrop-blur-md backdrop-saturate-150">
                    <div className="mx-auto flex h-16 max-w-[100rem] items-center gap-3 px-4 lg:gap-5 lg:px-6">
                        <Link href={dashboard()} className="inline-flex shrink-0 items-center gap-2.5 rounded-[10px]">
                            <AppLogoIcon className="size-8 text-ink-accent" />
                            <span className="text-[19px] font-extrabold tracking-[-0.04em]">{props.name}</span>
                        </Link>

                        <nav aria-label="Main" className="ml-2 hidden lg:block">
                            <ul className="flex gap-0.5">
                                {NAV.map((item) => {
                                    const on = component === item.page;

                                    return (
                                        <li key={item.page}>
                                            <Link
                                                href={item.href}
                                                prefetch
                                                aria-current={on ? 'page' : undefined}
                                                className={cn(
                                                    'relative isolate flex h-10 items-center gap-2 rounded-[10px] px-[13px] text-sm font-semibold transition-colors',
                                                    on ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
                                                )}
                                            >
                                                {on && (
                                                    <motion.span
                                                        layoutId="nav-tab"
                                                        className="absolute inset-0 -z-10 rounded-[10px] bg-card shadow-[0_0_0_1px_var(--hair-strong),0_1px_2px_rgb(0_0_0/.06)]"
                                                        transition={{ duration: 0.45, ease: EASE_IO }}
                                                    />
                                                )}
                                                <item.icon aria-hidden="true" className={cn('size-[18px]', on && 'text-ink-accent')} strokeWidth={1.8} />
                                                {item.label}
                                            </Link>
                                        </li>
                                    );
                                })}
                            </ul>
                        </nav>

                        <div className="ml-auto flex items-center gap-1 sm:gap-1.5">
                            <button
                                ref={openButton}
                                type="button"
                                aria-expanded={open}
                                onClick={() => (open ? close() : setOpen(true))}
                                className="mr-1 inline-flex h-10 items-center gap-2 rounded-[11px] px-3.5 text-sm font-bold text-[#f1f8f8] transition-transform active:scale-[0.97]"
                                style={{ background: 'linear-gradient(135deg, var(--a700), var(--a950))' }}
                            >
                                <Sparkles aria-hidden="true" className="size-[18px]" strokeWidth={1.8} />
                                Ask
                            </button>
                            <button
                                type="button"
                                className={cn(ICON_BTN, 'overflow-hidden')}
                                aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
                                onClick={() => updateAppearance(dark ? 'light' : 'dark')}
                            >
                                <AnimatePresence mode="wait" initial={false}>
                                    <motion.span
                                        key={resolvedAppearance}
                                        initial={{ rotate: -90, opacity: 0, scale: 0.6 }}
                                        animate={{ rotate: 0, opacity: 1, scale: 1 }}
                                        exit={{ rotate: 90, opacity: 0, scale: 0.6 }}
                                        transition={{ duration: 0.2, ease: EASE }}
                                    >
                                        {dark ? <Moon className="size-5" strokeWidth={1.8} /> : <Sun className="size-5" strokeWidth={1.8} />}
                                    </motion.span>
                                </AnimatePresence>
                            </button>
                            <DropdownMenu>
                                <DropdownMenuTrigger className="grid size-11 place-items-center rounded-full">
                                    <span className="sr-only">Your account</span>
                                    <Avatar name={user.name} size={36} />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-60 rounded-xl p-1.5">
                                    <DropdownMenuLabel className="px-2.5 py-2">
                                        <span className="block truncate font-bold">{user.name}</span>
                                        <span className="block truncate text-xs font-medium text-muted-foreground">
                                            {user.role === 'admin' ? 'Admin' : 'Teacher'} · {user.email}
                                        </span>
                                    </DropdownMenuLabel>
                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem asChild>
                                        <Link href={settings()} className="h-10 w-full cursor-pointer rounded-lg px-2.5">
                                            <Settings className="size-4" /> Settings
                                        </Link>
                                    </DropdownMenuItem>
                                    <DropdownMenuItem asChild>
                                        <Link
                                            href={logout()}
                                            as="button"
                                            onClick={() => router.flushAll()}
                                            className="h-10 w-full cursor-pointer rounded-lg px-2.5"
                                            data-test="logout-button"
                                        >
                                            <LogOut className="size-4" /> Log out
                                        </Link>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </div>
                </header>

                <main
                    id="main"
                    className={cn(
                        'transition-[padding] duration-500 ease-[cubic-bezier(.22,1,.36,1)]',
                        open && 'min-[1400px]:pr-[420px]',
                    )}
                >
                    <div className="mx-auto max-w-[100rem] px-4 pt-5 pb-[calc(104px+env(safe-area-inset-bottom))] lg:px-6 lg:pt-6 lg:pb-10">{children}</div>
                </main>

                <nav
                    aria-label="Main"
                    className="fixed inset-x-2.5 bottom-[calc(10px+env(safe-area-inset-bottom))] z-30 rounded-[18px] bg-[var(--bar)] p-1.5 shadow-[0_0_0_1px_var(--hair-strong),0_12px_30px_-12px_rgb(0_0_0/.3)] backdrop-blur-md backdrop-saturate-150 lg:hidden"
                >
                    <ul className="mx-auto grid max-w-md grid-cols-5">
                        {NAV.map((item) => {
                            const on = component === item.page;

                            return (
                                <li key={item.page}>
                                    <Link
                                        href={item.href}
                                        aria-current={on ? 'page' : undefined}
                                        className={cn(
                                            'relative isolate flex h-[52px] flex-col items-center justify-center gap-0.5 rounded-[13px] text-[11px] font-semibold tracking-[-0.03em]',
                                            on ? 'text-foreground' : 'text-muted-foreground',
                                        )}
                                    >
                                        {on && (
                                            <motion.span
                                                layoutId="nav-dock"
                                                className="absolute inset-0 -z-10 rounded-[13px] bg-card shadow-[0_0_0_1px_var(--hair-strong),0_1px_2px_rgb(0_0_0/.06)]"
                                                transition={{ duration: 0.45, ease: EASE_IO }}
                                            />
                                        )}
                                        <item.icon aria-hidden="true" className={cn('size-5', on && 'text-ink-accent')} strokeWidth={1.8} />
                                        {item.label}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                </nav>

                <ChatPanel chat={chat} open={open} onClose={close} />
            </ChatContext>
        </MotionConfig>
    );
}
