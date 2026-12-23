import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays, clockIn, duration, instantOf, nextSchoolDay, planFor, statusAt, type Calendar } from '../../src/time.ts';

const ZONE = 'America/Los_Angeles';
const day = { name: { en: 'Regular' }, periods: [{ name: { en: 'A' }, start: 8 * 60, end: 9 * 60 }, { name: { en: 'B' }, start: 9 * 60 + 10, end: 10 * 60 }] };
const cal: Calendar = {
  timezone: ZONE,
  firstDay: '2026-08-12',
  lastDay: '2027-06-04',
  weekdays: [null, 'regular', 'regular', 'regular', 'regular', 'regular', null],
  special: { '2027-01-13': 'short', '2027-01-16': 'regular' },
  noSchool: [{ from: '2026-12-21', to: '2027-01-01', name: { en: 'Winter break' } }],
  schedules: { regular: day, short: { name: { en: 'Short' }, periods: [day.periods[0]] } },
};
const at = (date: string, hours: number, minutes = 0, seconds = 0) => ({ date, seconds: hours * 3600 + minutes * 60 + seconds });

test('the clock is read in the school time zone, not the device one', () => {
  // 7:30 UTC on 2 January is still New Year's Day in Los Angeles.
  assert.deepEqual(clockIn(new Date('2027-01-02T07:30:00Z'), ZONE), at('2027-01-01', 23, 30));
});

test('school times convert to UTC on both sides of daylight saving', () => {
  assert.equal(instantOf('2027-03-13', 8 * 60, ZONE).toISOString(), '2027-03-13T16:00:00.000Z');
  assert.equal(instantOf('2027-03-15', 8 * 60, ZONE).toISOString(), '2027-03-15T15:00:00.000Z');
  assert.equal(instantOf('2026-11-02', 8 * 60, ZONE).toISOString(), '2026-11-02T16:00:00.000Z');
});

test('a time skipped by spring forward moves to after the gap', () => {
  // 2:30 did not happen on 14 March 2027; it becomes 3:30 daylight time.
  assert.equal(instantOf('2027-03-14', 150, ZONE).toISOString(), '2027-03-14T10:30:00.000Z');
});

test('a time repeated by fall back gives one of its two real instants', () => {
  const instant = instantOf('2026-11-01', 90, ZONE);
  assert.deepEqual(clockIn(instant, ZONE), at('2026-11-01', 1, 30));
});

test('adding days crosses months, years and the spring change', () => {
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2027-03-13', 2), '2027-03-15');
});

test('weekends, breaks, special days and the edges of the year', () => {
  const why = (date: string) => { const p = planFor(date, cal); return p.school ? p.id : p.why; };
  assert.equal(why('2027-01-12'), 'regular');
  assert.equal(why('2027-01-13'), 'short');
  assert.equal(why('2027-01-09'), 'weekend');
  assert.equal(why('2027-01-16'), 'regular'); // a Saturday listed as a special day
  assert.equal(why('2026-12-21'), 'closed');
  assert.equal(why('2027-01-01'), 'closed');
  assert.equal(why('2026-08-11'), 'before-year');
  assert.equal(why('2027-06-04'), 'regular');
  assert.equal(why('2027-06-07'), 'after-year');
});

test('the next school day skips the break and stops at the end of term', () => {
  assert.equal(nextSchoolDay('2026-12-18', cal), '2027-01-04');
  assert.equal(nextSchoolDay('2026-06-01', cal), '2026-08-12');
  assert.equal(nextSchoolDay('2027-06-04', cal), null);
});

test('status through a school day, including exact boundaries', () => {
  const state = (h: number, m = 0, s = 0) => {
    const status = statusAt(at('2027-01-12', h, m, s), cal);
    return [status.state, 'secondsLeft' in status ? status.secondsLeft : null];
  };
  assert.deepEqual(state(7, 59, 0), ['before', 60]);
  assert.deepEqual(state(8), ['during', 3600]);
  assert.deepEqual(state(9), ['between', 600]);
  assert.deepEqual(state(9, 59, 59), ['during', 1]);
  assert.deepEqual(state(10), ['done', null]);
});

test('countdown text', () => {
  assert.equal(duration(59), '00:59');
  assert.equal(duration(3661), '1:01:01');
});
