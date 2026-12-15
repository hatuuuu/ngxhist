import assert from "node:assert/strict";
import test from "node:test";

import { Histogram } from "../src/histogram.ts";
import { parseLine, parseMinute } from "../src/parse.ts";

const OK = '10.0.0.1 - - [12/Oct/2023:13:55:36 +0000] "GET /health HTTP/1.1" 200 612';
const MISS = '10.0.0.2 - - [12/Oct/2023:13:55:58 +0000] "GET /a HTTP/1.1" 404 153';
const NEXT = '10.0.0.3 - - [12/Oct/2023:13:56:02 +0000] "POST /b HTTP/1.1" 200 44';

function mustParse(line: string) {
  const record = parseLine(line);
  if (record === null) {
    throw new Error(`expected a record: ${line}`);
  }
  return record;
}

function fill(histogram: Histogram): Histogram {
  for (const line of [OK, MISS, NEXT]) {
    histogram.add(mustParse(line));
  }
  return histogram;
}

test("parseLine reads the combined format", () => {
  const record = mustParse(OK);
  assert.equal(record.minute, "2023-10-12T13:55");
  assert.equal(record.status, 200);
  assert.equal(record.bytes, 612);
});

test("parseLine rejects malformed lines", () => {
  assert.equal(parseLine("not a log line"), null);
  assert.equal(parseLine('1.2.3.4 - - [12/Foo/2023:13:55:36 +0000] "GET / HTTP/1.1" 200 1'), null);
});

test("parseLine treats dash byte counts as zero", () => {
  const record = mustParse('10.0.0.1 - - [12/Oct/2023:13:55:36 +0000] "GET / HTTP/1.1" 204 -');
  assert.equal(record.bytes, 0);
});

test("parseMinute accepts ISO timestamps", () => {
  assert.equal(parseMinute("2023-10-12T13:55:36Z"), "2023-10-12T13:55");
  assert.equal(parseMinute("yesterday"), null);
});

test("minute buckets keep status codes apart", () => {
  const rows = fill(new Histogram("minute")).rows();
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((row) => row.status), [200, 404, 200]);
});

test("hour buckets merge minutes", () => {
  const rows = fill(new Histogram("hour")).rows();
  assert.equal(rows.length, 2);
  assert.equal(rows[0].bucket, "2023-10-12T13");
  assert.equal(rows[0].count, 2);
});

test("rows can be filtered by status", () => {
  const rows = fill(new Histogram()).rows((row) => row.status === 200);
  assert.equal(rows.length, 2);
  assert.ok(rows.every((row) => row.status === 200));
});

test("summary shares are fractions of the total", () => {
  const summary = fill(new Histogram()).summary();
  assert.equal(summary.length, 2);
  const total = summary.reduce((sum, row) => sum + row.share, 0);
  assert.ok(Math.abs(total - 1) < 1e-9);
});

test("bytes accumulate inside one cell", () => {
  const rows = fill(new Histogram()).rows((row) => row.status === 200 && row.bucket === "2023-10-12T13:55");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bytes, 612);
  assert.equal(rows[0].count, 1);
});

test("empty histogram yields no rows", () => {
  const histogram = new Histogram();
  assert.equal(histogram.size, 0);
  assert.deepEqual(histogram.rows(), []);
  assert.deepEqual(histogram.summary(), []);
});
