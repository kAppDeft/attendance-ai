import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { post } from '@/lib/http';
import { store } from '@/routes/attendance';
import type { RosterRow, Status } from '@/types';

type SaveState = 'idle' | 'saving' | 'saved' | 'failed';

/** Saves each mark as it is made. Marks made while a save is running go together in the next one. */
export function useMarks(classId: number, date: string, initial: RosterRow[]) {
    const [roster, setRoster] = useState(initial);
    const [state, setState] = useState<SaveState>('idle');
    const waiting = useRef(new Map<number, Status>());
    const running = useRef(false);
    const onScreen = useRef(true);
    const saved = useRef(initial); // what the server holds

    // The chat can change this class too: its save reloads the page data.
    const [seen, setSeen] = useState(initial);

    if (seen !== initial) {
        setSeen(initial);
        setRoster(initial);
    }

    useEffect(() => {
        saved.current = initial;
    }, [initial]);

    useEffect(() => {
        onScreen.current = true;
        const warn = (event: BeforeUnloadEvent) => running.current && event.preventDefault();
        window.addEventListener('beforeunload', warn);

        return () => {
            onScreen.current = false;
            window.removeEventListener('beforeunload', warn);
        };
    }, []);

    const flush = async () => {
        if (running.current) {
            return;
        }

        running.current = true;
        setState('saving');
        let failed = false;

        while (waiting.current.size > 0) {
            const batch = new Map(waiting.current);
            waiting.current.clear();

            try {
                const response = await post(store.url(classId), {
                    date,
                    entries: [...batch].map(([student_id, status]) => ({ student_id, status })),
                });
                const { roster: fresh } = (await response.json()) as { roster: RosterRow[] };
                saved.current = fresh;
                setRoster(fresh.map((row) => ({ ...row, status: waiting.current.get(row.student_id) ?? row.status })));
                failed = false;
            } catch (error) {
                failed = true;
                setRoster((rows) =>
                    rows.map((row) =>
                        batch.has(row.student_id) && !waiting.current.has(row.student_id)
                            ? { ...row, status: statusIn(saved.current, row.student_id) }
                            : row,
                    ),
                );
                toast.error(`Not saved. ${error instanceof TypeError ? 'Check your connection and try again.' : (error as Error).message}`);
            }
        }

        running.current = false;
        setState(failed ? 'failed' : 'saved');
        router.flushAll(); // pages fetched ahead of time still have the old numbers

        if (onScreen.current) {
            router.replaceProp('roster', saved.current); // so the browser's Back button shows these marks
        }
    };

    const mark = (ids: number[], status: Status) => {
        const changed = ids.filter((id) => roster.find((row) => row.student_id === id)?.status !== status);

        if (changed.length === 0) {
            return;
        }

        changed.forEach((id) => waiting.current.set(id, status));
        setRoster((rows) => rows.map((row) => (changed.includes(row.student_id) ? { ...row, status } : row)));
        void flush();
    };

    return { roster, state, mark };
}

const statusIn = (rows: RosterRow[], id: number) => rows.find((row) => row.student_id === id)?.status ?? null;
