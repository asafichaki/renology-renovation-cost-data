import { mkdir, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

const SOURCE_URL = 'https://www.therenology.com/cost-index/data.json'
const CANONICAL_URL = 'https://www.therenology.com/cost-index'
const RETRIEVED_AT = '2026-07-19'
const root = resolve(import.meta.dirname, '..')

const response = await fetch(SOURCE_URL, {
  headers: { 'user-agent': 'renology-renovation-cost-data/1.0 (+https://github.com/asafichaki/renology-renovation-cost-data)' },
})
if (!response.ok) throw new Error(`Upstream request failed: ${response.status} ${response.statusText}`)

const upstream = await response.json()
if (!Array.isArray(upstream.records)) throw new Error('Upstream payload has no records array')

const records = upstream.records
  .filter((record) => record.scope === 'city')
  .map((record) => ({
    year: Number(upstream.temporal_coverage),
    state: record.state,
    metro: record.metro,
    metro_slug: record.metro_slug,
    project: record.project,
    project_slug: record.project_slug,
    low_usd: record.low_usd,
    high_usd: record.high_usd,
    price_basis: 'total_project_usd',
    source_url: CANONICAL_URL,
    upstream_date_modified: upstream.date_modified,
    retrieved_at: RETRIEVED_AT,
  }))
  .sort((a, b) => `${a.state}/${a.metro_slug}/${a.project_slug}`.localeCompare(`${b.state}/${b.metro_slug}/${b.project_slug}`))

if (records.length === 0) throw new Error('No city records found')

const payload = {
  title: '2026 U.S. Home Renovation Planning Cost Data',
  description: 'City-level total-project planning ranges from the Renology Renovation Cost Index. Planning benchmarks, not quotes.',
  publisher: 'Renology (JOYOAI LLC)',
  canonical_url: CANONICAL_URL,
  methodology_url: 'https://www.therenology.com/methodology',
  source_url: SOURCE_URL,
  upstream_date_modified: upstream.date_modified,
  retrieved_at: RETRIEVED_AT,
  temporal_coverage: upstream.temporal_coverage,
  record_count: records.length,
  license: 'https://creativecommons.org/licenses/by/4.0/',
  commercial_disclosure: 'Renology publishes renovation guidance and operates a contractor-matching service. This is publisher-maintained data, not independent validation.',
  records,
}

const headers = Object.keys(records[0])
const csvCell = (value) => {
  let text = value == null ? '' : String(value)
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}
const csv = [headers.join(','), ...records.map((record) => headers.map((header) => csvCell(record[header])).join(','))].join('\n') + '\n'

await mkdir(resolve(root, 'data'), { recursive: true })
await Promise.all([
  writeFile(resolve(root, 'data/city-cost-ranges-2026.json'), `${JSON.stringify(payload, null, 2)}\n`),
  writeFile(resolve(root, 'data/city-cost-ranges-2026.csv'), csv),
])

console.log(`Wrote ${records.length} city-level records retrieved from ${SOURCE_URL}`)
