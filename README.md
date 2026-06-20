# ngxhist

`ngxhist` reads an nginx combined access log from a file or stdin and counts
status codes per minute or per hour. JSONL is the default output so the
result can be piped into other tools; CSV is there for spreadsheets.

## Quick start

```sh
git clone https://github.com/hatuuuu/ngxhist
cd ngxhist
node --experimental-strip-types src/cli.ts access.log --by minute
```

## Flags

| flag | value | default | description |
| --- | --- | --- | --- |
| `--by` | `minute`, `hour` | `minute` | bucket width |
| `--status` | `100`..`599` | all codes | keep a single status |
| `--format` | `jsonl`, `csv` | `jsonl` | output encoding |
| `--summary` | none | off | per-status totals with share |
| `-h`, `--help` | none | - | print usage |

The single positional argument is the log path. Without it the tool reads
stdin, so `zcat access.log.gz | ngxhist` works as expected.

## Sample input

```
10.0.0.1 - - [12/Oct/2023:13:55:36 +0000] "GET /health HTTP/1.1" 200 612
10.0.0.2 - - [12/Oct/2023:13:55:58 +0000] "GET /a HTTP/1.1" 404 153
10.0.0.3 - - [12/Oct/2023:13:56:02 +0000] "POST /b HTTP/1.1" 200 44
```

## Sample output

```sh
node --experimental-strip-types src/cli.ts access.log --by minute --status 200
```

```json
{"bucket":"2023-10-12T13:55","status":200,"count":1,"bytes":612}
{"bucket":"2023-10-12T13:56","status":200,"count":1,"bytes":44}
```

With `--summary` the rows become one line per status:

```json
{"status":200,"count":2,"share":0.6667}
{"status":404,"count":1,"share":0.3333}
```

## Exit codes

| code | meaning |
| --- | --- |
| 0 | histogram written to stdout |
| 2 | bad flag, bad value, or unreadable argument |

Malformed log lines never abort a run: they are counted and reported on
stderr, keeping stdout machine readable.

## Tests

```sh
node --experimental-strip-types --test tests/
```
