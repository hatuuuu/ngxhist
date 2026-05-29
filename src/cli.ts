#!/usr/bin/env node
import { createReadStream } from "node:fs";
import { stdin } from "node:process";
import { createInterface } from "node:readline";

import { Histogram, type Granularity, type Row, type SummaryRow } from "./histogram.ts";
import { parseLine } from "./parse.ts";

type Format = "jsonl" | "csv";

export type Options = {
  file: string | null;
  by: Granularity;
  status: number | null;
  format: Format;
  summary: boolean;
};

const USAGE = `ngxhist <access.log> [--by minute|hour] [--status code]
         [--format jsonl|csv] [--summary]`;

export function parseArgs(argv: string[]): Options {
  const options: Options = { file: null, by: "minute", status: null, format: "jsonl", summary: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "-h" || arg === "--help") {
      throw new Error(USAGE);
    }
    if (arg === "--by") {
      const value = argv[i + 1];
      if (value !== "minute" && value !== "hour") {
        throw new Error(`invalid --by value: ${value ?? ""}`);
      }
      options.by = value;
      i += 1;
    } else if (arg === "--status") {
      const value = Number.parseInt(argv[i + 1] ?? "", 10);
      if (!Number.isInteger(value) || value < 100 || value > 599) {
        throw new Error("--status expects a code between 100 and 599");
      }
      options.status = value;
      i += 1;
    } else if (arg === "--format") {
      const value = argv[i + 1];
      if (value !== "jsonl" && value !== "csv") {
        throw new Error(`invalid --format value: ${value ?? ""}`);
      }
      options.format = value;
      i += 1;
    } else if (arg === "--summary") {
      options.summary = true;
    } else if (arg.startsWith("-")) {
      throw new Error(`unknown flag: ${arg}`);
    } else if (options.file === null) {
      options.file = arg;
    } else {
      throw new Error(`unexpected argument: ${arg}`);
    }
  }
  return options;
}

export function formatRows(rows: Row[], format: Format): string {
  if (format === "csv") {
    const lines = ["bucket,status,count,bytes"];
    for (const row of rows) {
      lines.push(`${row.bucket},${row.status},${row.count},${row.bytes}`);
    }
    return lines.join("\n");
  }
  return rows.map((row) => JSON.stringify(row)).join("\n");
}

export function formatSummary(rows: SummaryRow[], format: Format): string {
  if (format === "csv") {
    const lines = ["status,count,share"];
    for (const row of rows) {
      lines.push(`${row.status},${row.count},${row.share.toFixed(4)}`);
    }
    return lines.join("\n");
  }
  return rows.map((row) => JSON.stringify(row)).join("\n");
}

export async function run(options: Options): Promise<number> {
  const histogram = new Histogram(options.by);
  const input = options.file === null ? stdin : createReadStream(options.file);
  const reader = createInterface({ input, crlfDelay: Infinity });
  let skipped = 0;
  for await (const line of reader) {
    if (line.trim() === "") {
      continue;
    }
    const record = parseLine(line);
    if (record === null) {
      skipped += 1;
      continue;
    }
    if (options.status !== null && record.status !== options.status) {
      continue;
    }
    histogram.add(record);
  }
  const body = options.summary
    ? formatSummary(histogram.summary(), options.format)
    : formatRows(histogram.rows(), options.format);
  if (body !== "") {
    process.stdout.write(`${body}\n`);
  }
  process.stderr.write(`records=${histogram.size} skipped=${skipped}\n`);
  return 0;
}

async function main(argv: string[]): Promise<number> {
  let options: Options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 2;
  }
  return run(options);
}

process.exitCode = await main(process.argv.slice(2));
