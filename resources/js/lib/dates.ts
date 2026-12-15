/** Dates from the server are plain school days (Y-m-d), so they are read and shown without a time zone shift. */
const at = (date: string) => new Date(`${date}T00:00:00Z`);

export const formatDay = (date: string, options: Intl.DateTimeFormatOptions = { weekday: 'short', day: 'numeric', month: 'short' }) =>
    new Intl.DateTimeFormat('en-GB', { ...options, timeZone: 'UTC' }).format(at(date));

export const addDays = (date: string, days: number) => new Date(at(date).getTime() + days * 86_400_000).toISOString().slice(0, 10);
