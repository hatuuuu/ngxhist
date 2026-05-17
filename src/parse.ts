export type LogRecord = {
  minute: string;
  status: number;
  bytes: number;
};

const MONTHS: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

const NGINX_LINE = /^\S+ \S+ \S+ \[([^\]]+)\] "[^"]*" (\d{3}) (\d+|-)/;
const NGINX_TIME = /^(\d{2})\/([A-Za-z]{3})\/(\d{4}):(\d{2}):(\d{2}):\d{2} [+-]\d{4}$/;
const ISO_TIME = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}):\d{2}/;

export function parseMinute(raw: string): string | null {
  const text = raw.trim();
  const nginx = NGINX_TIME.exec(text);
  if (nginx !== null) {
    const [, day, monthName, year, hour, minute] = nginx;
    const month = MONTHS[monthName];
    if (month === undefined) {
      return null;
    }
    return `${year}-${month}-${day}T${hour}:${minute}`;
  }
  const iso = ISO_TIME.exec(text);
  if (iso !== null) {
    return iso[1];
  }
  return null;
}

export function parseLine(line: string): LogRecord | null {
  const match = NGINX_LINE.exec(line);
  if (match === null) {
    return null;
  }
  const minute = parseMinute(match[1]);
  if (minute === null) {
    return null;
  }
  const status = Number.parseInt(match[2], 10);
  const bytes = match[3] === "-" ? 0 : Number.parseInt(match[3], 10);
  if (!Number.isInteger(status) || !Number.isInteger(bytes)) {
    return null;
  }
  return { minute, status, bytes };
}
