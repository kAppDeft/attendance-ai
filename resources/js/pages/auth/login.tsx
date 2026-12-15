import { Form, Head } from '@inertiajs/react';
import { LINK } from '@/components/app/parts';
import { Field, SubmitButton, TextField } from '@/components/app/record-dialog';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

export default function Login({ status, canResetPassword }: { status?: string; canResetPassword: boolean }) {
    return (
        <>
            <Head title="Log in" />
            {status && (
                <p role="status" className="mb-5 rounded-xl bg-soft px-4 py-3 text-sm font-semibold">
                    {status}
                </p>
            )}
            <Form {...store.form()} options={{ viewTransition: true }} resetOnError={['password']} className="grid gap-5">
                {({ processing, errors }) => (
                    <>
                        <TextField label="Email" name="email" type="email" error={errors.email} autoComplete="username" required autoFocus />
                        <Field label="Password" error={errors.password}>
                            {(id) => <PasswordInput id={id} name="password" autoComplete="current-password" aria-invalid={!!errors.password} className="h-11 bg-card" required />}
                        </Field>
                        <div className="flex items-center justify-between gap-3">
                            <span className="flex items-center gap-2.5">
                                <Checkbox id="remember" name="remember" />
                                <Label htmlFor="remember" className="py-2">
                                    Stay logged in
                                </Label>
                            </span>
                            {canResetPassword && (
                                <TextLink href={request()} className={LINK}>
                                    Forgot password?
                                </TextLink>
                            )}
                        </div>
                        <SubmitButton busy={processing}>Log in</SubmitButton>
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = { title: 'Log in' };
