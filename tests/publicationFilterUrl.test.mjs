import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { publicationFilterHash, publicationStateFromUrl } from '../shared/utils/publicationFilterUrl.ts'
import { buildPublicationQuery } from '../server/utils/publicationQuery.ts'

const legacyHash = '#!department_id=1300&end_year=2003&faculty_id=63&only_artistic=true&person_id=194321%3B149081%3B1335095&project_id=41&publication_type=21&ref_value=ISREF&serie_id=1482&start_year=1942'

test('round-trips the legacy URL and applies all filters to search and export', async () => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: {} }] })
  await router.push('/' + legacyHash)
  const { filter, page } = publicationStateFromUrl(router.currentRoute.value.fullPath)

  assert.equal(publicationFilterHash(filter, page), legacyHash)
  assert.equal(page, 1)
  assert.deepEqual(filter.person_id, [194321, 149081, 1335095])

  const search = buildPublicationQuery(filter)
  const exportQuery = buildPublicationQuery(filter, { aggregations: false })
  assert.deepEqual(search.query, exportQuery.query)
  assert.deepEqual(search.query.bool.filter, [
    { term: { source: 'gup' } },
    { terms: { 'authors.person.id': [194321, 149081, 1335095] } },
    { terms: { publication_type_id: [21] } },
    { terms: { 'authors.affiliations.faculty_id': [63] } },
    { terms: { 'authors.affiliations.department_id': [1300] } },
    { terms: { 'series.series_id': [1482] } },
    { terms: { 'projects.project_id': [41] } },
    { term: { 'ref_value.keyword': 'ISREF' } },
    { term: { artistic_basis: true } },
    { range: { pubyear: { gte: 1942, lte: 2003 } } }
  ])
})

test('preserves escaped text, additional filters and pagination', () => {
  const { filter } = publicationStateFromUrl('/')
  const next = { ...filter, searchTerm: 'A & B; C # D + E %26', isOa: true, sortBy: 'title' }
  assert.deepEqual(publicationStateFromUrl('/' + publicationFilterHash(next, 2)), { filter: next, page: 2 })
})

test('ignores camelCase query links and omits a fragment when filters are cleared', () => {
  const defaults = publicationStateFromUrl('/')
  assert.deepEqual(publicationStateFromUrl('/?startYear=1942&peerReviewed=true'), defaults)
  assert.equal(publicationFilterHash(defaults.filter, defaults.page), '')
})
