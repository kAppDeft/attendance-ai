export type User = {
    id: number;
    name: string;
    email: string;
    role: 'admin' | 'teacher';
};

export type Auth = {
    user: User;
};
