type ProjectHit = {
    _source: { id: number; title?: unknown }
}

export default defineEventHandler(async (event) => {
    const config = useRuntimeConfig(event)
    const response = await fetch(`${config.elasticsearchUrl}/projects/_search`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            size: 1000
        })
    })
    if (!response.ok) {
        throw createError({
            statusCode: response.status,
            statusMessage: `Elasticsearch error: ${response.statusText}`
        })
    }

    const data: { hits?: { hits?: ProjectHit[] } } = await response.json()

    return (data.hits?.hits ?? [])
        .flatMap(({ _source: project }) => {
            const label = typeof project.title === 'string' ? project.title.trim() : ''
            if (!label) {
                console.warn('Omitting project with missing title', { id: project.id })
                return []
            }
            return [{ label, value: project.id }]
        })
        .sort((a, b) => a.label.localeCompare(b.label))
})
