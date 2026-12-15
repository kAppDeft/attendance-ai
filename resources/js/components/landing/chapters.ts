/** The walk's text. `at` is where on the scroll each one shows; `still` is the picture used without the 3D scene. */
export const CHAPTERS = [
    {
        at: [0, 0.15],
        still: '/images/school/gate.webp',
        title: "Say who's away. Check it. Done.",
        text: 'Class attendance you can mark by hand, or by asking.',
    },
    {
        at: [0.36, 0.49],
        still: '/images/school/corridor.webp',
        title: 'Twenty names, every morning.',
        text: 'Drag a card, press one key, or mark the class present and change the two who are not.',
    },
    {
        at: [0.53, 0.65],
        still: '/images/school/door.webp',
        title: 'Ask the way you would ask a colleague.',
        text: '“Who is not marked yet in 5A?” The answer is read from the register each time.',
    },
    {
        at: [0.69, 0.81],
        still: '/images/school/class.webp',
        title: 'Nothing is saved until you confirm.',
        text: 'Every student and every change is listed first. Cancel, and the register stays as it was.',
    },
    {
        at: [0.86, 1],
        still: '/images/school/board.webp',
        title: 'Open to the AI you already use.',
        text: 'Claude Code and other MCP assistants connect to the same register, and see only the classes you can see.',
    },
] as const;
