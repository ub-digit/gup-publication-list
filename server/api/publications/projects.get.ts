type ProjectHit = {
    _source: { id: number; label_sv?: unknown; label_en?: unknown }
}

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig(event)
    const lang = (getQuery(event).lang || 'sv') === 'sv' ? 'sv' : 'en'
    const sortField = lang === 'sv' ? 'label_sv.keyword' : 'label_en.keyword'
    const response = await fetch(`${config.elasticsearchUrl}/projects/_search`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            size: 1000,
            sort: [
                    { [sortField]: { order: 'asc' } }
             ]
        })
    })
    if (!response.ok) {
        throw createError({
            statusCode: response.status,
            statusMessage: `Elasticsearch error: ${response.statusText}`
        })
    }

    const data: { hits?: { hits?: ProjectHit[] } } = await response.json()

    return data.hits?.hits?.flatMap(({ _source: project }) => {
        const name = lang === 'sv' ? project.label_sv : project.label_en
        const label = typeof name === 'string' ? name.trim() : ''
        if (!label) {
            console.warn('Omitting project with missing localized label', { id: project.id, lang })
            return []
        }
        return [{ label, value: project.id }]
    }) ?? []
})
