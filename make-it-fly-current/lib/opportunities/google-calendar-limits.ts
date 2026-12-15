import "server-only";

type CalendarLimit = { fallback: number; min?: number; max: number };

export function calendarLimitReader(errorMessage: string) {
  return (name: string, { fallback, min = 1, max }: CalendarLimit) => {
    const value = Number(process.env[name] ?? fallback);
    if (!Number.isInteger(value) || value < min || value > max) throw new Error(errorMessage);
    return value;
  };
}
