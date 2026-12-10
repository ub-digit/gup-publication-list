export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const config = useRuntimeConfig(event)

  if (body?.person_ids !== undefined) {
    return lookupPersonLabels(config.elasticsearchUrl, body.person_ids)
  }

  const searchTerm = body.name
  console.log('Received search term:', searchTerm)

  const response = await fetch(`${config.elasticsearchUrl}/persons/_search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      // Fetch a wider candidate set before excluding people without
      // publications; the UI still receives the best 10 results below.
      // size: 100,
      // query: {
      //   bool: {
      //     must: [{
      //       multi_match: {
      //         query: searchTerm,
      //         fields: ['names.full_name^3', 'names.first_name^2', 'names.last_name^2'],
      //         fuzziness: 'AUTO'
      //       }
      //     }],
      //     should: [{
      //       constant_score: {
      //         filter: { term: { 'identifiers.code': 'X_ACCOUNT' } },
      //         boost: 1000
      //       }
      //     }]
      //   }
      // },
      // sort: [{ _score: 'desc' }]
      size: 100,
      query: {
        function_score: {
          query: {
            bool: {
              must: {
                query_string: {
                  default_operator: "AND",
                  fields: [
                    "names.first_name",
                    "names.last_name",
                    "names.full_name",
                    "identifiers.value"
                  ],
                  query: searchTerm
                }
              },
              filter: [
                {
                  bool: {
                    must_not: [
                      { term: { deleted: true } }
                    ]
                  }
                }
              ]
            }
          },
          functions: [
            {
              filter: {
                nested: {
                  path: "nested_identifiers",
                  query: {
                    term: { "nested_identifiers.code": "POP_ID" }
                  }
                }
              },
              weight: 30000
            },
            {
              filter: {
                nested: {
                  path: "nested_identifiers",
                  query: {
                    term: { "nested_identifiers.code": "X_ACCOUNT" }
                  }
                }
              },
              weight: 200
            }
          ],
          score_mode: "max",
          boost_mode: "multiply"
        }
      }
    })
  })

  if (!response.ok) {
    throw createError({ statusCode: response.status, statusMessage: `Elasticsearch error: ${response.statusText}` })
  }

  const data = await response.json()
  const personHits = data.hits.hits as Array<{ _source: any; _score: number }>
  const personIds = [...new Set(personHits.flatMap(hit =>
    (hit._source.names || [])
      .map((name: { gup_person_id?: number }) => Number(name.gup_person_id))
      .filter(Number.isFinite)
  ))]

  if (personIds.length === 0) return []

  // Count publications for all matched people in one request. People without
  // GUP publications are excluded, and X_ACCOUNT identities rank first.
  const publicationResponse = await fetch(`${config.elasticsearchUrl}/publications/_search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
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
  })

  if (!publicationResponse.ok) {
    throw createError({
      statusCode: publicationResponse.status,
      statusMessage: `Elasticsearch error: ${publicationResponse.statusText}`
    })
  }

  const publicationData = await publicationResponse.json()
  const publicationCounts = new Map(
    (publicationData.aggregations?.publications_by_person?.buckets || [])
      .map((bucket: { key: string | number; doc_count: number }) => [Number(bucket.key), bucket.doc_count])
  )

  return personHits
    .map((hit, index) => {
      const publicationCount = (hit._source.names || []).reduce(
        (count: number, name: { gup_person_id?: number }) => count + (publicationCounts.get(Number(name.gup_person_id)) || 0),
        0
      )
      const hasXAccount = (hit._source.identifiers || []).some(
        (identifier: { code?: string }) => identifier.code === 'X_ACCOUNT'
      )

      return { person: hit._source, publicationCount, hasXAccount, score: hit._score, index }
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
})

async function lookupPersonLabels(elasticsearchUrl: string, ids: unknown): Promise<Record<number, string>> {
  if (!Array.isArray(ids) || !ids.every(id => Number.isSafeInteger(id) && id > 0)) {
    throw createError({ statusCode: 400, statusMessage: 'person_ids must be an array of positive integers' })
  }

  const personIds = new Set<number>(ids)
  if (!personIds.size) return {}

  const response = await fetch(`${elasticsearchUrl}/persons/_search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      size: personIds.size,
      _source: ['names'],
      query: { terms: { 'names.gup_person_id': [...personIds] } }
    })
  })

  if (!response.ok) {
    throw createError({ statusCode: response.status, statusMessage: `Elasticsearch error: ${response.statusText}` })
  }

  type PersonName = { gup_person_id?: number | string; primary?: boolean; full_name?: string }
  const data: { hits: { hits: { _source: { names?: PersonName[] } }[] } } = await response.json()
  const labels: Record<number, string> = {}

  for (const { _source } of data.hits.hits) {
    const names = _source.names ?? []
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



