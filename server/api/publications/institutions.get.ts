type DepartmentHit = {
    _id: string
    _source: { name_sv?: unknown; name_en?: unknown }
}

export default defineEventHandler(async (event) => {

    const config = useRuntimeConfig(event)

    const query = getQuery(event)
    const parentId = query.parentId as number | undefined
    const lang = query.lang === 'en' ? 'en' : 'sv'

    const must: { term?: QueryTerm; terms?: { parent_id: string[] } }[] = [
        {
            term: {
                is_faculty: false
            }
        }
    ]

    if (parentId) {
        must.push({
            term: {
                parent_id: parentId
            }
        })
    }

    const response = await fetch(`${config.elasticsearchUrl}/departments/_search`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            size: 1000,
            query: {
                bool: {
                    must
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

    const data: { hits?: { hits?: DepartmentHit[] } } = await response.json()
    const institutions = (data.hits?.hits ?? []).flatMap(hit => {
        const names = {
            en: hit._source.name_en,
            sv: hit._source.name_sv
        }
        const name = names[lang]
        const label = typeof name === 'string' ? name.trim() : ''
        if (!label) {
            console.warn('Omitting department with missing localized label', { id: hit._id, lang })
            return []
        }
        return [{ label, value: hit._id, names }]
    })

    return institutions.sort((a, b) => a.label.localeCompare(b.label, lang))
})
