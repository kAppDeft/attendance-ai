import { Form, Head } from '@inertiajs/react';
import { Field, SubmitButton, TextField } from '@/components/app/record-dialog';
import PasswordInput from '@/components/password-input';
import { update } from '@/routes/password';

const FIELDS = [
    { name: 'password', label: 'New password' },
    { name: 'password_confirmation', label: 'Repeat new password' },
];

export default function ResetPassword({ token, email, passwordRules }: { token: string; email: string; passwordRules: string }) {
    return (
        <>
            <Head title="Choose a new password" />
            <Form {...update.form()} transform={(data) => ({ ...data, token, email })} resetOnError={['password', 'password_confirmation']} className="grid gap-5">
                {({ processing, errors }) => (
                    <>
                        <TextField label="Email" name="email" type="email" value={email} error={errors.email} autoComplete="username" readOnly />
                        {FIELDS.map(({ name, label }, i) => (
                            <Field key={name} label={label} error={errors[name]}>
                                {(id) => (
                                    <PasswordInput id={id} name={name} autoComplete="new-password" aria-invalid={!!errors[name]} passwordrules={passwordRules} className="h-11 bg-card" required autoFocus={i === 0} />
                                )}
                            </Field>
                        ))}
                        <SubmitButton busy={processing}>Save password</SubmitButton>
                    </>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = { title: 'Choose a new password' };
