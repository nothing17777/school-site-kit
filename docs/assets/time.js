// Date and time rules. No Node or DOM imports: the build, the browser and the tests share this file.
// Dates are "YYYY-MM-DD" strings and times are minutes after midnight, both on the school's own clock.

                                                                                  
                                                                           

                        
                   
                   
                  
                                                                               
                                                         
                                                                         
                                      
  

                                                      

const DAY_MS = 86_400_000;
const toUtcMs = (date        ) => Date.parse(`${date}T00:00:00Z`);

export const addDays = (date        , days        ) =>
  new Date(toUtcMs(date) + days * DAY_MS).toISOString().slice(0, 10);

export const weekdayOf = (date        ) => new Date(toUtcMs(date)).getUTCDay();

// What a wall clock in the given time zone reads at this instant.
// Visitors may be travelling, so the device's own time zone is never used.
export function clockIn(instant      , timezone        )        {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(instant);
  const get = (type        ) => parts.find((p) => p.type === type) .value;
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    seconds: Number(get('hour')) * 3600 + Number(get('minute')) * 60 + Number(get('second')),
  };
}

// The reverse of clockIn, needed for the calendar feed.
// The offset depends on the answer (daylight saving), so guess once and then correct.
export function instantOf(date        , minutes        , timezone        )       {
  const wanted = toUtcMs(date) + minutes * 60_000;
  const offsetAt = (ms        ) => {
    const clock = clockIn(new Date(ms), timezone);
    return toUtcMs(clock.date) + clock.seconds * 1000 - ms;
  };
  const first = wanted - offsetAt(wanted);
  const second = wanted - offsetAt(first);
  // A time skipped by "spring forward" never matches; the later guess moves it past the gap.
  return new Date(offsetAt(first) === wanted - first ? first : Math.max(first, second));
}

                     
                                                    
                                                                                                               

export function planFor(date        , cal          )          {
  if (date < cal.firstDay) return { school: false, why: 'before-year' };
  if (date > cal.lastDay) return { school: false, why: 'after-year' };
  const closed = cal.noSchool.find((c) => date >= c.from && date <= c.to);
  if (closed) return { school: false, why: 'closed', name: closed.name };
  // A special date wins over the usual weekday, so a school can even hold class on a Saturday.
  const id = cal.special[date] ?? cal.weekdays[weekdayOf(date)];
  if (!id) return { school: false, why: 'weekend' };
  return { school: true, id, schedule: cal.schedules[id] };
}

export function nextSchoolDay(after        , cal          )                {
  let date = after < cal.firstDay ? addDays(cal.firstDay, -1) : after;
  while (date < cal.lastDay) {
    date = addDays(date, 1);
    if (planFor(date, cal).school) return date;
  }
  return null;
}

                    
                                                               
                                                                      
                                                            
                      

export function statusAt(clock       , cal          )         {
  const plan = planFor(clock.date, cal);
  if (!plan.school) return { state: 'off', plan };
  const periods = plan.schedule.periods;
  for (const [i, period] of periods.entries()) {
    if (clock.seconds < period.start * 60) {
      const state = i === 0 ? 'before' : 'between';
      return { state, next: period, secondsLeft: period.start * 60 - clock.seconds };
    }
    if (clock.seconds < period.end * 60) {
      return { state: 'during', period, secondsLeft: period.end * 60 - clock.seconds };
    }
  }
  return { state: 'done' };
}

export function duration(seconds        )         {
  const h = Math.floor(seconds / 3600);
  const mm = String(Math.floor(seconds / 60) % 60).padStart(2, '0');
  const ss = String(seconds % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const formatDate = (date        , lang        , options                            ) =>
  new Intl.DateTimeFormat(lang === 'es' ? 'es-US' : 'en-US', { ...options, timeZone: 'UTC' })
    .format(toUtcMs(date));

export const formatTime = (minutes        , lang        ) =>
  new Intl.DateTimeFormat(lang === 'es' ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' })
    .format(minutes * 60_000);
