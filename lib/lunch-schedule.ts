export const lunchDays = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];

export function selectedDays(raw = "") {
  const tokens = raw.toLowerCase().split(",").map(s => s.trim());
  const indexes = tokens.map(s => lunchDays.findIndex(d =>
    d.toLowerCase() === s || d.slice(0,3).toLowerCase() === s));
  if (indexes.includes(-1)) return [];
  return lunchDays.filter((_, i) => indexes.includes(i));
}

export function clock(value: string) {
  const [hour, minute] = value.split(":");
  return (Number(hour) % 12 || 12) + ":" + minute + (Number(hour) < 12 ? " AM" : " PM");
}

export function lunchWindow(start: string, end: string) {
  return start && end && start < end ? clock(start) + " to " + clock(end) : "";
}

function parseTime(raw: string) {
  const match = /^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)?$/i.exec(raw.trim());
  if (!match) return "";
  let hour = Number(match[1]);
  const suffix = match[3]?.toLowerCase();
  if (hour > 23 || (suffix && (hour < 1 || hour > 12))) return "";
  if (suffix) hour = hour % 12 + (suffix === "pm" ? 12 : 0);
  return String(hour).padStart(2,"0") + ":" + (match[2] || "00");
}

export function timePair(raw = "") {
  // Existing Android clients may send a shorthand noon-to-2 lunch slot.
  if (/^12\s+to\s+2$/i.test(raw.trim())) return ["12:00","14:00"];
  const parts = raw.split(/\s*(?:to|[-–])\s*/i);
  return parts.length === 2 ? parts.map(parseTime) : ["",""];
}

export function normalizeWindow(raw: string) {
  const [start,end] = timePair(raw);
  return lunchWindow(start,end);
}
