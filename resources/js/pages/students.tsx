import { Head, Link, router } from '@inertiajs/react';
import { Archive, ArchiveRestore, ChevronLeft, ChevronRight, Pencil, Plus, Search } from 'lucide-react';
import { motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { land, Magnetic } from '@/components/app/motion';
import { Avatar, BTN_GHOST, BTN_PRIMARY, Empty, ICON_BTN, PageHead, Seg } from '@/components/app/parts';
import { RecordDialog, SelectField, TextField } from '@/components/app/record-dialog';
import { Input } from '@/components/ui/input';
import { students as index } from '@/routes';
import { archive, store, update } from '@/routes/students';
import type { ClassOption } from '@/types';

type Row = { id: number; name: string; roll_no: string; school_class_id: number; class: string; parent_email: string | null };
type Props = {
    students: { data: Row[]; total: number; from: number | null; to: number | null; prev_page_url: string | null; next_page_url: string | null };
    classes: ClassOption[];
    filters: { class: number | null; search: string; archived: boolean };
    canManage: boolean;
};

export default function Students({ students, classes, filters, canManage }: Props) {
    const [editing, setEditing] = useState<Row | 'new' | null>(null);
    const [search, setSearch] = useState(filters.search);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const row = editing === 'new' ? null : editing;

    const filter = (change: Partial<Props['filters']>) => {
        const next = { ...filters, search, ...change };
        router.get(
            index.url(),
            { class: next.class ?? undefined, search: next.search || undefined, archived: next.archived ? 1 : undefined },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    useEffect(() => () => clearTimeout(timer.current), []);

    return (
        <>
            <Head title="Students" />
            <PageHead eyebrow={`${students.total} ${students.total === 1 ? 'student' : 'students'}`} title="Students">
                {canManage && (
                    <>
                        <Seg
                            id="students"
                            label="Show"
                            value={filters.archived ? 'archived' : 'active'}
                            onChange={(value) => filter({ archived: value === 'archived' })}
                            options={[
                                { value: 'active', label: 'Active' },
                                { value: 'archived', label: 'Archived' },
                            ]}
                        />
                        {classes.length > 0 && (
                            <Magnetic className={BTN_PRIMARY} onClick={() => setEditing('new')}>
                                <Plus aria-hidden="true" className="size-[18px]" /> Add student
                            </Magnetic>
                        )}
                    </>
                )}
            </PageHead>

            <div className="mb-4 flex flex-wrap gap-2.5">
                <div className="relative min-w-52 flex-1 sm:max-w-sm">
                    <Search aria-hidden="true" className="absolute top-1/2 left-3.5 size-[18px] -translate-y-1/2 text-muted-foreground" />
                    <Input
                        type="search"
                        aria-label="Search by name or roll number"
                        placeholder="Name or roll number"
                        value={search}
                        maxLength={100}
                        className="h-11 rounded-[11px] bg-card pl-10"
                        onChange={(event) => {
                            const value = event.target.value;
                            setSearch(value);
                            clearTimeout(timer.current);
                            timer.current = setTimeout(() => filter({ search: value }), 250);
                        }}
                    />
                </div>
                {classes.length > 1 && (
                    <select
                        aria-label="Class"
                        value={filters.class ?? ''}
                        onChange={(event) => filter({ class: event.target.value ? Number(event.target.value) : null })}
                        className="h-11 rounded-[11px] border border-input bg-card px-3 text-sm font-bold"
                    >
                        <option value="">All classes</option>
                        {classes.map((option) => (
                            <option key={option.id} value={option.id}>
                                {option.name}
                            </option>
                        ))}
                    </select>
                )}
            </div>

            <motion.div {...land(0)} className="card p-0">
                {students.data.length === 0 ? (
                    <Empty>{filters.search ? `No student matches “${filters.search}”.` : filters.archived ? 'No archived students.' : 'No students yet.'}</Empty>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="text-left text-[12.5px] text-muted-foreground">
                            <tr>
                                <th scope="col" className="py-3 pl-4 font-semibold sm:pl-5">
                                    Student
                                </th>
                                <th scope="col" className="px-3 py-3 font-semibold">
                                    Class
                                </th>
                                <th scope="col" className="hidden px-3 py-3 font-semibold md:table-cell">
                                    Parent email
                                </th>
                                {canManage && (
                                    <th scope="col">
                                        <span className="sr-only">Actions</span>
                                    </th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {students.data.map((item) => (
                                <tr key={item.id} className="border-t transition-colors hover:bg-muted/50">
                                    <td className="py-2.5 pl-4 sm:pl-5">
                                        <span className="flex items-center gap-3">
                                            <Avatar name={item.name} />
                                            <span className="min-w-0">
                                                <span className="block font-bold">{item.name}</span>
                                                <span className="block text-xs text-muted-foreground">Roll {item.roll_no}</span>
                                            </span>
                                        </span>
                                    </td>
                                    <td className="px-3 py-2.5 font-semibold">{item.class}</td>
                                    <td className="hidden px-3 py-2.5 text-muted-foreground md:table-cell">{item.parent_email ?? 'None'}</td>
                                    {canManage && (
                                        <td className="py-1.5 pr-2 sm:pr-3">
                                            <span className="flex justify-end">
                                                {!filters.archived && (
                                                    <button type="button" className={ICON_BTN} aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                                                        <Pencil className="size-[18px]" strokeWidth={1.8} />
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    className={ICON_BTN}
                                                    aria-label={`${filters.archived ? 'Restore' : 'Archive'} ${item.name}`}
                                                    onClick={() => router.put(archive.url(item.id), { archived: !filters.archived }, { preserveScroll: true })}
                                                >
                                                    {filters.archived ? <ArchiveRestore className="size-[18px]" strokeWidth={1.8} /> : <Archive className="size-[18px]" strokeWidth={1.8} />}
                                                </button>
                                            </span>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </motion.div>

            {(students.prev_page_url || students.next_page_url) && (
                <nav aria-label="Pages" className="mt-4 flex items-center justify-between gap-3 text-sm text-muted-foreground">
                    <span>
                        {students.from} to {students.to} of {students.total}
                    </span>
                    <span className="flex gap-2">
                        {students.prev_page_url && (
                            <Link href={students.prev_page_url} className={BTN_GHOST}>
                                <ChevronLeft aria-hidden="true" className="size-4" /> Previous
                            </Link>
                        )}
                        {students.next_page_url && (
                            <Link href={students.next_page_url} className={BTN_GHOST}>
                                Next <ChevronRight aria-hidden="true" className="size-4" />
                            </Link>
                        )}
                    </span>
                </nav>
            )}

            {editing && (
                <RecordDialog title={row ? `Edit ${row.name}` : 'Add student'} save={row ? 'Save' : 'Add student'} form={row ? update.form(row.id) : store.form()} onClose={() => setEditing(null)}>
                    {(errors) => (
                        <>
                            <TextField label="Name" name="name" defaultValue={row?.name} error={errors.name} required maxLength={120} autoFocus />
                            <div className="grid grid-cols-2 gap-3">
                                <SelectField label="Class" name="school_class_id" defaultValue={row?.school_class_id ?? filters.class ?? classes[0]?.id} error={errors.school_class_id} required>
                                    {classes.map((option) => (
                                        <option key={option.id} value={option.id}>
                                            {option.name}
                                        </option>
                                    ))}
                                </SelectField>
                                <TextField label="Roll number" name="roll_no" defaultValue={row?.roll_no} error={errors.roll_no} required maxLength={20} />
                            </div>
                            <TextField label="Parent email" name="parent_email" type="email" defaultValue={row?.parent_email ?? ''} error={errors.parent_email} maxLength={255} />
                        </>
                    )}
                </RecordDialog>
            )}
        </>
    );
}
