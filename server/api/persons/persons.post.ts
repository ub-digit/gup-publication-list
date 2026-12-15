type PersonName = {
  gup_person_id?: number | string
  primary?: boolean
  full_name?: string
}

type PersonDocument = {
  names?: PersonName[]
  identifiers?: { code?: string }[]
}

type SearchHits<Hit> = { hits: { hits: Hit[] } }

type PersonHit = {
  _source: PersonDocument
  _score: number
}

type PublicationCountResponse = {
  aggregations?: {
    publications_by_person?: { buckets?: { key: string | number; doc_count: number }[] }
  }
}

export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const { elasticsearchUrl } = useRuntimeConfig(event)

  if (body?.person_ids !== undefined) {
    return lookupPersonLabels(elasticsearchUrl, body.person_ids)
  }

  return searchPeople(elasticsearchUrl, body.name)
})

async function searchPeople(elasticsearchUrl: string, searchTerm: unknown) {
  console.log('Received search term:', searchTerm)

  const candidates = await findPersonCandidates(elasticsearchUrl, searchTerm)
  const personIds = [...new Set(candidates.flatMap(({ _source: person }) =>
    (person.names || [])
      .map(name => Number(name.gup_person_id))
      .filter(Number.isFinite)
  ))]

  if (personIds.length === 0) return []

  const publicationCounts = await countPublicationsByPerson(elasticsearchUrl, personIds)

  // Keep people with GUP publications and rank X_ACCOUNT identities first.
  return candidates
    .map(({ _source: person, _score: score }, index) => {
      const publicationCount = (person.names || []).reduce((count, name) => {
        return count + (publicationCounts.get(Number(name.gup_person_id)) || 0)
      }, 0)
      const hasXAccount = (person.identifiers || []).some(identifier => identifier.code === 'X_ACCOUNT')

      return { person, publicationCount, hasXAccount, score, index }
    })
    .filter(result => result.publicationCount > 0)
    .sort((left, right) =>
      Number(right.hasXAccount) - Number(left.hasXAccount) ||
      right.publicationCount - left.publicationCount ||
      right.score - left.score ||
      left.index - right.index
    )
    .slice(0, 10)
    .map(({ person }) => person)
}

async function findPersonCandidates(elasticsearchUrl: string, searchTerm: unknown) {
  const data = await searchIndex<SearchHits<PersonHit>>(elasticsearchUrl, 'persons', {
    // Fetch extra candidates because some will be excluded for having no publications.
    size: 100,
    query: {
      function_score: {
        query: {
          bool: {
            must: {
              query_string: {
                default_operator: 'AND',
                fields: ['names.first_name', 'names.last_name', 'names.full_name', 'identifiers.value'],
                query: searchTerm
              }
            },
            filter: [
              { bool: { must_not: [{ term: { deleted: true } }] } }
            ]
          }
        },
        functions: [
          {
            filter: {
              nested: {
                path: 'nested_identifiers',
                query: { term: { 'nested_identifiers.code': 'POP_ID' } }
              }
            },
            weight: 30000
          },
          {
            filter: {
              nested: {
                path: 'nested_identifiers',
                query: { term: { 'nested_identifiers.code': 'X_ACCOUNT' } }
              }
            },
            weight: 200
          }
        ],
        score_mode: 'max',
        boost_mode: 'multiply'
      }
    }
  })

  return data.hits.hits
}

async function countPublicationsByPerson(elasticsearchUrl: string, personIds: number[]) {
  const data = await searchIndex<PublicationCountResponse>(elasticsearchUrl, 'publications', {
    size: 0,
    query: {
      bool: {
        filter: [
          { term: { source: 'gup' } },
          { terms: { 'authors.person.id': personIds } }
        ]
      }
    },
    aggs: {
      publications_by_person: {
        terms: { field: 'authors.person.id', size: personIds.length }
      }
    }
  })

  const buckets = data.aggregations?.publications_by_person?.buckets || []
  return new Map(buckets.map(bucket => [Number(bucket.key), bucket.doc_count]))
}

async function lookupPersonLabels(elasticsearchUrl: string, ids: unknown): Promise<Record<number, string>> {
  if (!Array.isArray(ids) || !ids.every(id => Number.isSafeInteger(id) && id > 0)) {
    throw createError({ statusCode: 400, statusMessage: 'person_ids must be an array of positive integers' })
  }

  const personIds = new Set<number>(ids)
  if (!personIds.size) return {}

  const data = await searchIndex<SearchHits<{ _source: Pick<PersonDocument, 'names'> }>>(elasticsearchUrl, 'persons', {
    size: personIds.size,
    _source: ['names'],
    query: { terms: { 'names.gup_person_id': [...personIds] } }
  })
  const labels: Record<number, string> = {}

  for (const { _source: person } of data.hits.hits) {
    const names = person.names ?? []
    const primaryName = names.find(name => name.primary)
    const label = typeof primaryName?.full_name === 'string' ? primaryName.full_name.trim() : ''
    if (!label) continue

    for (const name of names) {
      const id = Number(name.gup_person_id)
      if (personIds.has(id) && labels[id] === undefined) {
        labels[id] = label
      }
    }
  }

  return labels
}

async function searchIndex<Result>(elasticsearchUrl: string, index: 'persons' | 'publications', query: Record<string, unknown>): Promise<Result> {
  const response = await fetch(`${elasticsearchUrl}/${index}/_search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(query)
  })

  if (!response.ok) {
    throw createError({ statusCode: response.status, statusMessage: `Elasticsearch error: ${response.statusText}` })
  }

  return response.json()
}
