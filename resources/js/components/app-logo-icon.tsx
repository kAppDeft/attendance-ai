import type { SVGAttributes } from 'react';

/** A class register with one student ticked. */
export default function AppLogoIcon(props: SVGAttributes<SVGElement>) {
    return (
        <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
            <rect x="3.5" y="3.5" width="25" height="25" rx="8.5" />
            <path d="m10 16.5 4.2 4.2L22.5 12" />
        </svg>
    );
}
