import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

const path = process.argv[2]
if (!path) throw new Error('Uso: node perf/analyze-windows.mjs perf/results/corrida.ndjson')
const buckets = new Map()
let start
for await (const line of createInterface({ input: createReadStream(path), crlfDelay: Infinity })) {
  const point = JSON.parse(line)
  if (
    point.type !== 'Point' ||
    point.metric !== 'http_req_duration' ||
    point.data.tags.group === '::setup'
  )
    continue
  const time = Date.parse(point.data.time)
  start ??= time
  const index = Math.floor((time - start) / 30_000)
  if (!buckets.has(index)) buckets.set(index, [])
  buckets.get(index).push(point.data.value)
}
for (const [index, values] of [...buckets].sort(([a], [b]) => a - b)) {
  values.sort((a, b) => a - b)
  const position = (values.length - 1) * 0.95
  const lower = Math.floor(position),
    upper = Math.ceil(position)
  const p95 = values[lower] + (values[upper] - values[lower]) * (position - lower)
  console.log(
    JSON.stringify({
      windowSeconds: `${index * 30}-${(index + 1) * 30}`,
      count: values.length,
      p95Ms: +p95.toFixed(1),
    }),
  )
}
