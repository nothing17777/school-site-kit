// Writes an iCalendar (RFC 5545) feed that phone calendars can subscribe to.
import { addDays, instantOf } from './time.ts';
import type { Event } from './content.ts';

// Commas, semicolons, backslashes and newlines have special meaning inside a value.
export const escapeText = (text: string) =>
  text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

// Lines may be at most 75 bytes. Count bytes, not letters, and never split a letter like "ñ".
export function fold(line: string): string {
  let out = '';
  let bytes = 0;
  for (const char of line) {
    const size = Buffer.byteLength(char);
    if (bytes + size > 75) {
      out += '\r\n ';
      bytes = 1; // the leading space counts
    }
    out += char;
    bytes += size;
  }
  return out;
}

const day = (date: string) => date.replaceAll('-', '');
const stamp = (instant: Date) => instant.toISOString().replace(/[-:]|\.\d+/g, '');

export function toIcs(events: Event[], lang: string, opts: { name: string; timezone: string; built: string }): string {
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//school-site-kit//EN', 'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeText(opts.name)}`,
  ];
  for (const e of events) {
    lines.push('BEGIN:VEVENT', `UID:${e.id}-${lang}@school-site-kit.example.org`, `DTSTAMP:${day(opts.built)}T000000Z`);
    if (e.start === undefined) {
      // All-day events end on the day after the last one.
      lines.push(`DTSTART;VALUE=DATE:${day(e.date)}`, `DTEND;VALUE=DATE:${day(addDays(e.end, 1))}`);
    } else {
      // UTC times avoid having to ship time zone rules inside the file.
      lines.push(`DTSTART:${stamp(instantOf(e.date, e.start, opts.timezone))}`);
      lines.push(`DTEND:${stamp(instantOf(e.date, e.finish ?? e.start + 60, opts.timezone))}`);
    }
    lines.push(`SUMMARY:${escapeText(e.title[lang])}`);
    if (e.place) lines.push(`LOCATION:${escapeText(e.place[lang])}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
