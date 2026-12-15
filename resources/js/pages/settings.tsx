import { Form, Head, usePage } from '@inertiajs/react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { land } from '@/components/app/motion';
import { BTN_PRIMARY, CARD_TITLE, PageHead, Seg } from '@/components/app/parts';
import { Field, TextField } from '@/components/app/record-dialog';
import PasswordInput from '@/components/password-input';
import { useAppearance } from '@/hooks/use-appearance';
import { update as updateProfile } from '@/routes/profile';
import { update as updatePassword } from '@/routes/user-password';

const ACCENTS = [
    { id: 'petrol', label: 'Petrol', color: '#12707a' },
    { id: 'indigo', label: 'Indigo', color: '#3f47c4' },
    { id: 'berry', label: 'Berry', color: '#a8336b' },
    { id: 'ochre', label: 'Ochre', color: '#8f540a' },
];

const PASSWORDS = [
    { name: 'current_password', label: 'Current password', autoComplete: 'current-password' },
    { name: 'password', label: 'New password', autoComplete: 'new-password' },
    { name: 'password_confirmation', label: 'Repeat new password', autoComplete: 'new-password' },
];

export default function Settings({ passwordRules }: { passwordRules: string }) {
    const { user } = usePage().props.auth;
    const { appearance, updateAppearance } = useAppearance();
    const [accent, setAccent] = useState(() => document.documentElement.dataset.accent);

    const chooseAccent = (id: string) => {
        document.documentElement.dataset.accent = id;
        document.cookie = `accent=${id};path=/;max-age=31536000;SameSite=Lax`;
        setAccent(id);
    };

    return (
        <>
            <Head title="Settings" />
            <PageHead eyebrow={user.role === 'admin' ? 'Admin' : 'Teacher'} title="Settings" />
            <div className="grid items-start gap-3.5 lg:grid-cols-2">
                <motion.section {...land(0)} className="card lg:col-span-2" aria-labelledby="h-look">
                    <h2 id="h-look" className={CARD_TITLE}>
                        Appearance
                    </h2>
                    <div className="mt-4 flex flex-wrap items-center gap-x-10 gap-y-5">
                        <Seg
                            id="theme"
                            label="Theme"
                            value={appearance}
                            onChange={updateAppearance}
                            options={[
                                { value: 'light', label: <><Sun aria-hidden="true" className="size-4" /> Light</> },
                                { value: 'dark', label: <><Moon aria-hidden="true" className="size-4" /> Dark</> },
                                { value: 'system', label: <><Monitor aria-hidden="true" className="size-4" /> System</> },
                            ]}
                        />
                        <fieldset className="flex gap-2">
                            <legend className="sr-only">Accent colour</legend>
                            {ACCENTS.map((option) => (
                                <label key={option.id} className="relative grid size-11 cursor-pointer place-items-center rounded-full" title={option.label}>
                                    <input type="radio" name="accent" value={option.id} checked={accent === option.id} onChange={() => chooseAccent(option.id)} className="peer sr-only" />
                                    <span className="sr-only">{option.label}</span>
                                    <span
                                        aria-hidden="true"
                                        className="grid size-8 place-items-center rounded-full text-white ring-offset-2 ring-offset-card transition-shadow peer-checked:ring-2 peer-checked:ring-foreground peer-focus-visible:ring-4"
                                        style={{ background: option.color }}
                                    >
                                        {accent === option.id && <Check className="size-4" strokeWidth={3} />}
                                    </span>
                                </label>
                            ))}
                        </fieldset>
                    </div>
                </motion.section>

                <motion.section {...land(1)} className="card" aria-labelledby="h-profile">
                    <h2 id="h-profile" className={CARD_TITLE}>
                        Profile
                    </h2>
                    <Form {...updateProfile.form()} options={{ preserveScroll: true }} className="mt-4 grid gap-4">
                        {({ errors, processing }) => (
                            <>
                                <TextField label="Name" name="name" defaultValue={user.name} error={errors.name} autoComplete="name" required />
                                <TextField label="Email" name="email" type="email" defaultValue={user.email} error={errors.email} autoComplete="username" required />
                                <button type="submit" disabled={processing} className={`${BTN_PRIMARY} justify-self-start`} data-test="update-profile-button">
                                    Save profile
                                </button>
                            </>
                        )}
                    </Form>
                </motion.section>

                <motion.section {...land(2)} className="card" aria-labelledby="h-password">
                    <h2 id="h-password" className={CARD_TITLE}>
                        Password
                    </h2>
                    <Form
                        {...updatePassword.form()}
                        options={{ preserveScroll: true }}
                        resetOnSuccess
                        resetOnError={PASSWORDS.map(({ name }) => name)}
                        className="mt-4 grid gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                {PASSWORDS.map(({ name, label, autoComplete }) => (
                                    <Field key={name} label={label} error={errors[name]}>
                                        {(id) => (
                                            <PasswordInput
                                                id={id}
                                                name={name}
                                                autoComplete={autoComplete}
                                                aria-invalid={!!errors[name]}
                                                aria-describedby={errors[name] ? `${id}-error` : undefined}
                                                passwordrules={autoComplete === 'new-password' ? passwordRules : undefined}
                                                className="h-11 bg-card"
                                                required
                                            />
                                        )}
                                    </Field>
                                ))}
                                <button type="submit" disabled={processing} className={`${BTN_PRIMARY} justify-self-start`} data-test="update-password-button">
                                    Change password
                                </button>
                            </>
                        )}
                    </Form>
                </motion.section>
            </div>
        </>
    );
}
