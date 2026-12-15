export type Status = 'present' | 'late' | 'absent' | 'excused';

export type Counts = Record<Status, number>;

export type ClassDay = Counts & { class_id: number; name: string; unmarked: number };

export type DayTotal = Counts & { date: string; percent: number | null };

export type StudentSummary = Counts & { student_id: number; name: string; class: string; percent: number | null };

export type RosterRow = { student_id: number; name: string; roll_no: string; status: Status | null };

export type ClassOption = { id: number; name: string };
