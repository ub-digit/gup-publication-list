import type { Filter } from '../types/filter'

const id = (value: string | null): number | null => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

const multiIds = (params: URLSearchParams, key: string): number[] =>
  [...new Set(params.getAll(key).flatMap(value => value.split(';'))
    .map(id).filter(value => value !== null))]

export function publicationStateFromUrl(fullPath: string): { filter: Filter; page: number } {
  const hashStart = fullPath.indexOf('#')
  const hash = hashStart === -1 ? '' : fullPath.slice(hashStart)
  const params = new URLSearchParams(hash.startsWith('#!') ? hash.slice(2) : '')
  const sortBy = params.get('sortBy')

  return {
    filter: {
      searchTerm: params.get('searchTerm') ?? '',
      selectedPersons: [],
      department_id: multiIds(params, 'department_id').map(String),
      end_year: id(params.get('end_year')),
      faculty_id: id(params.get('faculty_id')),
      only_artistic: params.get('only_artistic') === 'true',
      person_id: multiIds(params, 'person_id'),
      project_id: multiIds(params, 'project_id'),
      publication_type: multiIds(params, 'publication_type'),
      ref_value: params.get('ref_value') === 'ISREF' ? 'ISREF' : null,
      serie_id: multiIds(params, 'serie_id'),
      start_year: id(params.get('start_year')),
      isOa: params.get('isOa') === 'true',
      sortBy: sortBy === 'title' || sortBy === 'publication_type_id' ? sortBy : 'year'
    },
    page: id(params.get('page')) ?? 1
  }
}

export function publicationFilterHash(filter: Filter, page: number): string {
  const params = new URLSearchParams()
  if (filter.department_id.length) params.set('department_id', filter.department_id.join(';'))
  if (filter.end_year) params.set('end_year', String(filter.end_year))
  if (filter.faculty_id) params.set('faculty_id', String(filter.faculty_id))
  if (filter.only_artistic) params.set('only_artistic', 'true')
  if (filter.person_id.length) params.set('person_id', filter.person_id.join(';'))
  if (filter.project_id.length) params.set('project_id', filter.project_id.join(';'))
  if (filter.publication_type.length) params.set('publication_type', filter.publication_type.join(';'))
  if (filter.ref_value) params.set('ref_value', filter.ref_value)
  if (filter.serie_id.length) params.set('serie_id', filter.serie_id.join(';'))
  if (filter.start_year) params.set('start_year', String(filter.start_year))
  if (filter.searchTerm) params.set('searchTerm', filter.searchTerm)
  if (filter.isOa) params.set('isOa', 'true')
  if (filter.sortBy && filter.sortBy !== 'year') params.set('sortBy', filter.sortBy)
  if (page > 1) params.set('page', String(page))

  return params.size ? `#!${params}` : ''
}
