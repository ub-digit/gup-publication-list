import type { LocationQuery, LocationQueryRaw, LocationQueryValue } from 'vue-router'
import type { Filter } from '../types/filter'

const first = (value: LocationQueryValue | LocationQueryValue[] | undefined): LocationQueryValue =>
  (Array.isArray(value) ? value[0] : value) ?? null

const id = (value: string | null): number | null => {
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null
}

const multiIds = (value: LocationQueryValue | LocationQueryValue[] | undefined): number[] =>
  [...new Set((Array.isArray(value) ? value : [value ?? null]).map(id).filter(id => id !== null))]

export function publicationStateFromQuery(query: LocationQuery): { filter: Filter; page: number } {
  const sortBy = first(query.sortBy)

  return {
    filter: {
      searchTerm: first(query.searchTerm) ?? '',
      selectedPersons: [],
      department_id: multiIds(query.department_id).map(String),
      end_year: id(first(query.end_year)),
      faculty_id: id(first(query.faculty_id)),
      only_artistic: first(query.only_artistic) === 'true',
      person_id: multiIds(query.person_id),
      project_id: multiIds(query.project_id),
      publication_type: multiIds(query.publication_type),
      ref_value: first(query.ref_value) === 'ISREF' ? 'ISREF' : null,
      serie_id: multiIds(query.serie_id),
      start_year: id(first(query.start_year)),
      isOa: first(query.isOa) === 'true',
      sortBy: sortBy === 'title' || sortBy === 'publication_type_id' ? sortBy : 'year'
    },
    page: id(first(query.page)) ?? 1
  }
}

export function publicationFilterQuery(filter: Filter, page: number): LocationQueryRaw {
  // Undefined values remove these keys when merged into the current route query.
  return {
    department_id: filter.department_id.length ? filter.department_id : undefined,
    end_year: filter.end_year ?? undefined,
    faculty_id: filter.faculty_id ?? undefined,
    only_artistic: filter.only_artistic ? 'true' : undefined,
    person_id: filter.person_id.length ? filter.person_id : undefined,
    project_id: filter.project_id.length ? filter.project_id : undefined,
    publication_type: filter.publication_type.length ? filter.publication_type : undefined,
    ref_value: filter.ref_value ?? undefined,
    serie_id: filter.serie_id.length ? filter.serie_id : undefined,
    start_year: filter.start_year ?? undefined,
    searchTerm: filter.searchTerm || undefined,
    isOa: filter.isOa ? 'true' : undefined,
    sortBy: filter.sortBy === 'year' ? undefined : filter.sortBy,
    page: page > 1 ? page : undefined
  }
}
