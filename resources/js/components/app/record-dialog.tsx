import { Form } from '@inertiajs/react';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { BTN_GHOST, BTN_PRIMARY } from '@/components/app/parts';
import InputError from '@/components/input-error';
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** The add or edit popup for one record. It closes itself after a successful save. */
export function RecordDialog({
    title,
    form,
    save,
    onClose,
    children,
}: {
    title: string;
    form: Pick<ComponentProps<typeof Form>, 'action' | 'method'>;
    save: string;
    onClose: () => void;
    children: (errors: Record<string, string>) => ReactNode;
}) {
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent aria-describedby={undefined} className="rounded-[18px] bg-card sm:max-w-[460px]">
                <DialogTitle className="text-xl font-extrabold tracking-[-0.035em]">{title}</DialogTitle>
                <Form {...form} options={{ preserveScroll: true }} onSuccess={onClose} className="grid gap-4">
                    {({ errors, processing }) => (
                        <>
                            {children(errors)}
                            <div className="mt-2 flex justify-end gap-2.5">
                                <DialogClose className={BTN_GHOST}>Cancel</DialogClose>
                                <button type="submit" disabled={processing} className={BTN_PRIMARY}>
                                    {save}
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

export function Field({ label, error, children }: { label: string; error?: string; children: (id: string) => ReactNode }) {
    const id = `field-${label.toLowerCase().replaceAll(' ', '-')}`;

    return (
        <div className="grid content-start gap-1.5">
            <Label htmlFor={id} className="text-[13px] font-bold text-muted-foreground">
                {label}
            </Label>
            {children(id)}
            <InputError id={`${id}-error`} message={error} />
        </div>
    );
}

export function TextField({ label, error, ...props }: { label: string; error?: string } & ComponentProps<typeof Input>) {
    return (
        <Field label={label} error={error}>
            {(id) => <Input id={id} aria-invalid={!!error} aria-describedby={error ? `${id}-error` : undefined} className="h-11 bg-card font-medium" {...props} />}
        </Field>
    );
}

export function SelectField({ label, error, children, ...props }: { label: string; error?: string } & ComponentProps<'select'>) {
    return (
        <Field label={label} error={error}>
            {(id) => (
                <select
                    id={id}
                    aria-invalid={!!error}
                    aria-describedby={error ? `${id}-error` : undefined}
                    className="h-11 w-full rounded-md border border-input bg-card px-3 text-base font-medium md:text-sm"
                    {...props}
                >
                    {children}
                </select>
            )}
        </Field>
    );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
    return (
        <button type="submit" disabled={busy} className={`${BTN_PRIMARY} h-12 w-full`} data-test="submit">
            {busy && <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />}
            {children}
        </button>
    );
}
