import { Form, Head } from '@inertiajs/react';
import { LINK } from '@/components/app/parts';
import { SubmitButton, TextField } from '@/components/app/record-dialog';
import TextLink from '@/components/text-link';
import { login } from '@/routes';
import { email } from '@/routes/password';

export default function ForgotPassword({ status }: { status?: string }) {
    return (
        <>
            <Head title="Reset password" />
            {status && (
                <p role="status" className="mb-5 rounded-xl bg-soft px-4 py-3 text-sm font-semibold">
                    {status}
                </p>
            )}
            <Form {...email.form()} className="grid gap-5">
                {({ processing, errors }) => (
                    <>
                        <TextField label="Email" name="email" type="email" error={errors.email} autoComplete="username" required autoFocus />
                        <SubmitButton busy={processing}>Email me a link</SubmitButton>
                        <TextLink href={login()} className={`${LINK} justify-self-center`}>
                            Back to log in
                        </TextLink>
                    </>
                )}
            </Form>
        </>
    );
}

ForgotPassword.layout = { title: 'Reset password' };
