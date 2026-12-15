import { Head, Link, router } from '@inertiajs/react';
import { Archive, ArchiveRestore, Pencil, Plus } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { land, Magnetic } from '@/components/app/motion';
import { BTN_PRIMARY, Empty, ICON_BTN, Meter, PageHead, Seg } from '@/components/app/parts';
import { RecordDialog, SelectField, TextField } from '@/components/app/record-dialog';
import { attendance } from '@/routes';
import { archive, store, update } from '@/routes/classes';
import type { ClassOption } from '@/types';

type Row = ClassOption & { teacher_id: number | null; teacher: string | null; students: number; percent: number | null };
type Props = { classes: Row[]; archived: Row[]; teachers: ClassOption[]; canManage: boolean };

export default function Classes({ classes, archived, teachers, canManage }: Props) {
    const [editing, setEditing] = useState<Row | 'new' | null>(null);
    const [tab, setTab] = useState<'active' | 'archived'>('active');
    const rows = tab === 'active' ? classes : archived;
    const row = editing === 'new' ? null : editing;

    return (
        <>
            <Head title="Classes" />
            <PageHead eyebrow={`${classes.length} active`} title="Classes">
                {canManage && (
                    <>
                        <Seg
                            id="classes"
                            label="Show"
                            value={tab}
                            onChange={setTab}
                            options={[
                                { value: 'active', label: 'Active' },
                                { value: 'archived', label: 'Archived' },
                            ]}
                        />
                        <Magnetic className={BTN_PRIMARY} onClick={() => setEditing('new')}>
                            <Plus aria-hidden="true" className="size-[18px]" /> Add class
                        </Magnetic>
                    </>
                )}
            </PageHead>

            {rows.length === 0 ? (
                <div className="card">
                    <Empty>{tab === 'archived' ? 'No archived classes.' : canManage ? 'No classes yet.' : 'No classes are assigned to you yet.'}</Empty>
                </div>
            ) : (
                <ul className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                    {rows.map((item, i) => (
                        <motion.li key={item.id} {...land(i)} className="card flex flex-col gap-5">
                            <div className="flex items-start gap-2">
                                <div className="min-w-0 flex-1">
                                    <h2 className="truncate text-2xl font-extrabold tracking-[-0.04em]">{item.name}</h2>
                                    <p className="truncate text-sm text-muted-foreground">{item.teacher ?? 'No teacher'}</p>
                                </div>
                                {canManage && tab === 'active' && (
                                    <button type="button" className={ICON_BTN} aria-label={`Edit ${item.name}`} onClick={() => setEditing(item)}>
                                        <Pencil className="size-[18px]" strokeWidth={1.8} />
                                    </button>
                                )}
                                {canManage && (
                                    <button
                                        type="button"
                                        className={ICON_BTN}
                                        aria-label={`${tab === 'active' ? 'Archive' : 'Restore'} ${item.name}`}
                                        onClick={() => router.put(archive.url(item.id), { archived: tab === 'active' }, { preserveScroll: true })}
                                    >
                                        {tab === 'active' ? <Archive className="size-[18px]" strokeWidth={1.8} /> : <ArchiveRestore className="size-[18px]" strokeWidth={1.8} />}
                                    </button>
                                )}
                            </div>
                            <div className="mt-auto">
                                <p className="mb-2 flex justify-between text-[13px] text-muted-foreground">
                                    <span>
                                        <b className="text-foreground">{item.students}</b> {item.students === 1 ? 'student' : 'students'}
                                    </span>
                                    <span>
                                        {item.percent === null ? (
                                            'No attendance this month'
                                        ) : (
                                            <>
                                                <b className="text-foreground">{item.percent}%</b> last 30 days
                                            </>
                                        )}
                                    </span>
                                </p>
                                <Meter label={`${item.name} attendance, last 30 days`} value={item.percent ?? 0} max={100} delay={0.2 + i * 0.04} />
                            </div>
                            {tab === 'active' && (
                                <Link
                                    href={attendance({ query: { class: item.id } })}
                                    className="rounded-[11px] bg-muted py-2.5 text-center text-sm font-bold transition-colors hover:bg-soft"
                                >
                                    Take attendance<span className="sr-only"> for {item.name}</span>
                                </Link>
                            )}
                        </motion.li>
                    ))}
                </ul>
            )}

            {editing && (
                <RecordDialog title={row ? `Edit ${row.name}` : 'Add class'} save={row ? 'Save' : 'Add class'} form={row ? update.form(row.id) : store.form()} onClose={() => setEditing(null)}>
                    {(errors) => (
                        <>
                            <TextField label="Name" name="name" defaultValue={row?.name} error={errors.name} required maxLength={60} autoFocus />
                            <SelectField label="Teacher" name="teacher_id" defaultValue={row?.teacher_id ?? ''} error={errors.teacher_id}>
                                <option value="">No teacher</option>
                                {teachers.map((teacher) => (
                                    <option key={teacher.id} value={teacher.id}>
                                        {teacher.name}
                                    </option>
                                ))}
                            </SelectField>
                        </>
                    )}
                </RecordDialog>
            )}
        </>
    );
}
