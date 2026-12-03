type PublicationTypeSearchResponse = {
  hits?: {
    hits?: { _source?: { id?: unknown; label_sv?: unknown; label_en?: unknown } }[]
  }
}

export default defineEventHandler(async () => {
  const elasticsearchUrl = process.env.NUXT_ELASTICSEARCH_URL?.trim()
  if (!elasticsearchUrl) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Elasticsearch URL is not configured'
    })
  }

  const response = await fetch(`${elasticsearchUrl.replace(/\/+$/, '')}/publication_types/_search`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      size: 1000,
      _source: ['id', 'label_sv', 'label_en']
    })
  })

  if (!response.ok) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Elasticsearch publication types lookup failed'
    })
  }

  const data: PublicationTypeSearchResponse = await response.json()
  const hits = data?.hits?.hits
  if (!Array.isArray(hits)) {
    throw createError({
      statusCode: 502,
      statusMessage: 'Elasticsearch returned an unexpected publication types response'
    })
  }

  return hits.flatMap((hit) => {
    const { id, label_sv, label_en } = hit?._source ?? {}
    if (typeof id !== 'number' || !Number.isSafeInteger(id)) return []

    const swedish = typeof label_sv === 'string' ? label_sv.trim() : ''
    const english = typeof label_en === 'string' ? label_en.trim() : ''
    return swedish || english ? [{ id, label_sv: swedish, label_en: english }] : []
  })
})
