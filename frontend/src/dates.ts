type TDateTimeParts = Partial<Record<Intl.DateTimeFormatPartTypes, string>>;

// Shows dates as "MMM DD YYYY, HH:mm" (24-hour), in the viewer's time zone unless one is given.
export const formatDateTime = (value: string, timeZone?: string): string => {
  const parts: TDateTimeParts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone,
    })
      .formatToParts(new Date(value))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.month} ${parts.day} ${parts.year}, ${parts.hour}:${parts.minute}`;
};
