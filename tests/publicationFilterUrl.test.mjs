import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createMemoryHistory, createRouter } from 'vue-router'
import { publicationFilterQuery, publicationStateFromQuery } from '../shared/utils/publicationFilterUrl.ts'
import { buildPublicationQuery } from '../server/utils/publicationQuery.ts'

const listPath = '/publications/list'
const router = createRouter({ history: createMemoryHistory(), routes: [{ path: listPath, component: {} }] })

test('round-trips query parameters and applies all filters to search and export', () => {
  const searchParams = 'department_id=1300&end_year=2003&faculty_id=63&only_artistic=true&person_id=194321&person_id=149081&person_id=1335095&project_id=41&publication_type=21&ref_value=ISREF&serie_id=1482&start_year=1942'
  const path = `${listPath}?${searchParams}`
  const { filter, page } = publicationStateFromQuery(router.resolve(path).query)

  assert.equal(router.resolve({ path: listPath, query: publicationFilterQuery(filter, page) }).fullPath, path)
  assert.equal(page, 1)
  assert.deepEqual(filter.person_id, [194321, 149081, 1335095])

  const search = buildPublicationQuery(filter)
  const exportQuery = buildPublicationQuery(filter, { aggregations: false })
  assert.deepEqual(search.query, exportQuery.query)
  assert.deepEqual(search.query.bool.filter, [
    { term: { source: 'gup' } },
    { term: { deleted: false } },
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
  const { filter } = publicationStateFromQuery({})
  const next = { ...filter, searchTerm: 'A & B; C # D + E %26', isOa: true, sortBy: 'title' }
  const route = router.resolve({ path: listPath, query: publicationFilterQuery(next, 2) })
  assert.equal(route.hash, '')
  assert.deepEqual(publicationStateFromQuery(router.resolve(route.fullPath).query), { filter: next, page: 2 })
})

test('clearing filters removes their query keys and preserves unrelated parameters', () => {
  const current = router.resolve(`${listPath}?department_id=1133&department_id=1134&page=5&origin=library`)
  const defaults = publicationStateFromQuery({})
  const cleared = publicationFilterQuery(defaults.filter, defaults.page)
  assert.equal(router.resolve({ path: listPath, query: cleared }).fullPath, listPath)
  assert.equal(
    router.resolve({ path: listPath, query: { ...current.query, ...cleared } }).fullPath,
    `${listPath}?origin=library`
  )
})

test('ignores fragment filters and drops invalid or duplicate query IDs', () => {
  const fragment = router.resolve(`${listPath}#!department_id=1133&page=5`)
  assert.deepEqual(publicationStateFromQuery(fragment.query), publicationStateFromQuery({}))

  const route = router.resolve(`${listPath}?department_id=1133&department_id=1134&department_id=1133&department_id=0&department_id&department_id=invalid&page=-1`)
  const { filter, page } = publicationStateFromQuery(route.query)
  assert.deepEqual(filter.department_id, ['1133', '1134'])
  assert.equal(page, 1)
})
