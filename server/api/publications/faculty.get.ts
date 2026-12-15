type FacultyHit = {
    _id: string
    _source: { name_sv?: unknown; name_en?: unknown }
}

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig(event)
    const lang = getQuery(event).lang === 'en' ? 'en' : 'sv'
    const response = await fetch(`${config.elasticsearchUrl}/departments/_search`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            size: 1000,
            query: {
                term: {
                    is_faculty: true
                }
            }
        })
    })

    if (!response.ok) {
        throw createError({
            statusCode: response.status,
            statusMessage: `Elasticsearch error: ${response.statusText}`
        })
    }

    const data: { hits?: { hits?: FacultyHit[] } } = await response.json()
    const faculties: { label: string; value: number }[] = []

    for (const hit of data.hits?.hits ?? []) {
        const name = lang === 'en' ? hit._source.name_en : hit._source.name_sv
        const label = typeof name === 'string' ? name.trim() : ''
        if (!label) {
            console.warn('Omitting faculty with missing localized label', { id: hit._id, lang })
            continue
        }

        const value = Number(hit._id)
        if (Number.isSafeInteger(value) && value > 0) {
            faculties.push({ label, value })
        }
    }

    return faculties.sort((a, b) => a.label.localeCompare(b.label, lang))
})
