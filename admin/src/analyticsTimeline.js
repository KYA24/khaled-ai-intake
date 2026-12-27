export function localDayKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function aggregateByDay(events, rangeOrDays, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  let totalDays = 30;
  if (rangeOrDays === "all") {
    let earliest = today.getTime();
    for (const event of events) {
      const date = event.created_at?.toDate?.();
      if (!date) continue;
      const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
      if (dayStart < earliest) earliest = dayStart;
    }
    const spanDays = Math.floor((today.getTime() - earliest) / 86400000) + 1;
    totalDays = Math.min(Math.max(spanDays, 1), 365);
  } else {
    totalDays = Math.min(Math.max(Number(rangeOrDays) || 30, 1), 365);
  }

  const result = [];
  for (let offset = totalDays - 1; offset >= 0; offset--) {
    const date = new Date(today);
    date.setDate(date.getDate() - offset);
    result.push({
      key: localDayKey(date),
      label: new Intl.DateTimeFormat("ar-SA", { day: "numeric", month: "short" }).format(date),
      views: 0,
      leads: 0,
    });
  }

  const byKey = new Map(result.map((item) => [item.key, item]));
  events.forEach((event) => {
    const date = event.created_at?.toDate?.();
    if (!date) return;
    const day = byKey.get(localDayKey(date));
    if (day && event.event_name === "form_view") day.views++;
    if (day && event.event_name === "generate_lead") day.leads++;
  });
  result.max = Math.max(...result.flatMap((day) => [day.views, day.leads]), 1);
  return result;
}

export function focusTimeline(days = []) {
  if (!days.length) return days;
  const firstActive = days.findIndex((day) => Number(day.views) > 0 || Number(day.leads) > 0);
  if (firstActive <= 0) return days;
  const focused = days.slice(firstActive);
  focused.max = Math.max(...focused.flatMap((day) => [Number(day.views) || 0, Number(day.leads) || 0]), 1);
  return focused;
}
