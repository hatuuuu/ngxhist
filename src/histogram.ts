import type { LogRecord } from "./parse.ts";

export type Granularity = "minute" | "hour";

export type Row = {
  bucket: string;
  status: number;
  count: number;
  bytes: number;
};

export type SummaryRow = {
  status: number;
  count: number;
  share: number;
};

export class Histogram {
  private readonly granularity: Granularity;
  private readonly cells = new Map<string, Row>();
  private seen = 0;

  constructor(granularity: Granularity = "minute") {
    this.granularity = granularity;
  }

  get size(): number {
    return this.seen;
  }

  add(record: LogRecord): void {
    const bucket = this.granularity === "hour" ? record.minute.slice(0, 13) : record.minute;
    const key = `${bucket}|${record.status}`;
    const cell = this.cells.get(key);
    if (cell === undefined) {
      this.cells.set(key, { bucket, status: record.status, count: 1, bytes: record.bytes });
    } else {
      cell.count += 1;
      cell.bytes += record.bytes;
    }
    this.seen += 1;
  }

  rows(keep?: (row: Row) => boolean): Row[] {
    const out: Row[] = [];
    for (const cell of this.cells.values()) {
      if (keep === undefined || keep(cell)) {
        out.push({ ...cell });
      }
    }
    out.sort((a, b) => (a.bucket === b.bucket ? a.status - b.status : a.bucket < b.bucket ? -1 : 1));
    return out;
  }

  summary(): SummaryRow[] {
    const totals = new Map<number, number>();
    for (const cell of this.cells.values()) {
      totals.set(cell.status, (totals.get(cell.status) ?? 0) + cell.count);
    }
    const denominator = this.seen === 0 ? 1 : this.seen;
    const out: SummaryRow[] = [];
    for (const [status, count] of totals) {
      out.push({ status, count, share: count / denominator });
    }
    out.sort((a, b) => a.status - b.status);
    return out;
  }
}
