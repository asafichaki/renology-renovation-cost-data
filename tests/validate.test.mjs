import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve(import.meta.dirname, '..')
const dataset = JSON.parse(await readFile(resolve(root, 'data/city-cost-ranges-2026.json'), 'utf8'))
const csv = await readFile(resolve(root, 'data/city-cost-ranges-2026.csv'), 'utf8')

test('metadata and record count are internally consistent', () => {
  assert.equal(dataset.record_count, dataset.records.length)
  assert.ok(dataset.record_count >= 20)
  assert.equal(dataset.temporal_coverage, '2026')
  assert.equal(dataset.canonical_url, 'https://www.therenology.com/cost-index')
})

test('records are unique, ordered, and valid total-project dollar ranges', () => {
  const keys = dataset.records.map((record) => `${record.state}/${record.metro_slug}/${record.project_slug}`)
  assert.equal(new Set(keys).size, keys.length)
  assert.deepEqual(keys, [...keys].sort((a, b) => a.localeCompare(b)))
  for (const record of dataset.records) {
    assert.match(record.state, /^[A-Z]{2}$/)
    assert.ok(record.metro)
    assert.ok(record.project)
    assert.ok(Number.isInteger(record.low_usd) && record.low_usd > 0)
    assert.ok(Number.isInteger(record.high_usd) && record.high_usd >= record.low_usd)
    assert.equal(record.price_basis, 'total_project_usd')
    assert.equal(record.source_url, dataset.canonical_url)
  }
})

test('CSV row count matches JSON record count', () => {
  const lines = csv.trimEnd().split('\n')
  assert.equal(lines.length - 1, dataset.record_count)
  assert.equal(lines[0], Object.keys(dataset.records[0]).join(','))
})
