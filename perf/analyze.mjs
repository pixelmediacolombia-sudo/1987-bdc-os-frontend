import { createReadStream } from 'node:fs'
import { createInterface } from 'node:readline'

const path = process.argv[2]
if (!path) throw new Error('Uso: node perf/analyze.mjs perf/results/archivo.ndjson')

const routes = new Map()
const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity })
for await (const line of lines) {
  const point = JSON.parse(line)
  if (point.type !== 'Point' || point.metric !== 'http_req_duration') continue
  if (point.data.tags.group === '::setup') continue
  const route = point.data.tags.route || 'unknown'
  if (!routes.has(route)) routes.set(route, { values: [], statuses: {} })
  const result = routes.get(route)
  result.values.push(point.data.value)
  const status = point.data.tags.status
  result.statuses[status] = (result.statuses[status] || 0) + 1
}

function percentile(values, p) {
  const position = (values.length - 1) * p
  const lower = Math.floor(position),
    upper = Math.ceil(position)
  return values[lower] + (values[upper] - values[lower]) * (position - lower)
}

for (const [route, result] of [...routes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
  const values = result.values.sort((a, b) => a - b)
  const average = values.reduce((sum, value) => sum + value, 0) / values.length
  console.log(
    JSON.stringify({
      route,
      count: values.length,
      avgMs: +average.toFixed(1),
      p50Ms: +percentile(values, 0.5).toFixed(1),
      p95Ms: +percentile(values, 0.95).toFixed(1),
      p99Ms: +percentile(values, 0.99).toFixed(1),
      maxMs: +values.at(-1).toFixed(1),
      statuses: result.statuses,
    }),
  )
}
