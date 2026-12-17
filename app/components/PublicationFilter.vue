<script setup lang="ts">
import type { Person } from '#shared/types/person'
import type { Filter } from '#shared/types/filter'
import Multiselect from '@vueform/multiselect'


// Parent owns the filter object via v-model
const filters = defineModel<Filter>({ required: true })

const { t, locale } = useI18n()

const publicationTypeOptions = ref<{ label: string; value: number }[]>([])

const sortOptions = computed(() => [
  { label: t('filter.year'), value: 'year' },
  { label: t('filter.titleSort'), value: 'title' },
  { label: t('filter.publicationType'), value: 'publication_type_id' }
])

// Props to receive the actual year range from the parent
const props = defineProps<{
  yearRange?: { minYear: number; maxYear: number }
}>()



onMounted(() => {
  if (!filters.value.sortBy) {
    filters.value.sortBy = 'year'
  }
})


// --- Load helpers -------------------------------------------------


const loadPersons = async (query: string): Promise<Person[]> => {
  try {
    const response = await $fetch<Person[] | { data: Person[] }>('/api/persons/persons', {
      method: 'POST',
      headers: {
      'Content-Type': 'application/json'
      },
      body: { name: query },
    })


    const raw = Array.isArray(response) ? response : response?.data ?? []


    const persons = raw.map((p: Person) => ({
      ...p,
      label: getPrimaryFullName(p.names),
      value: p.id,
      gupPersonIds: getGupPersonIds(p.names)
    }))

    return persons
  } catch (error) {
    console.error('Failed to load persons:', error)
    return []
  }
}


const getGupPersonIds = (names: { gup_person_id: number }[]): number[] => {
  return names.map(n => n.gup_person_id).filter(Boolean)
}


const getPrimaryFullName = (names: { primary: boolean; full_name: string }[]): string => {
  const primary = names.find(n => n.primary)
  return primary?.full_name ?? 'Unknown'
}

const facultyOptions = ref<{ label: string; value: number }[]>([])
const loadFaculties = async (language: string): Promise<{ label: string; value: number }[]> => {
  try {
    const response = await $fetch('/api/publications/faculty', {
      method: 'GET',
      headers: {
      'Content-Type': 'application/json'
      },
      params: {
        lang: language
      }
    })

    return response || []
  } catch (error) {
    console.error('Failed to load faculties:', error)
    return []
  }
}

watch(locale, async (language, _previousLanguage, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })

  const options = await loadFaculties(language)
  if (!stale) {
    facultyOptions.value = options
  }
}, { immediate: true })


const seriesOptions = ref<{ label: string; value: number }[]>([])

const loadSeries = async (language: string): Promise<{ label: string; value: number }[]> => {
  try {
    const response = await $fetch('/api/publications/series', {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json'
      },
      params: {
        lang: language
      }
    })

    return response || []
  } catch (error) {
    console.error('Failed to load series:', error)
    return []
  }
}

watch(locale, async (language, _previousLanguage, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })

  const options = await loadSeries(language)
  if (!stale) {
    seriesOptions.value = options
  }
}, { immediate: true })


watch(locale, async (language, _previousLanguage, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })

  try {
    const options = await $fetch('/api/publications/publicationtype', {
      params: { lang: language },
      retry: 0
    })

    if (!stale) {
      publicationTypeOptions.value = options
    }
  } catch (error) {
    console.error('Failed to load publication types:', error)
  }
}, { immediate: true })


const projectOptions = ref<{ label: string; value: number }[]>([])

onMounted(async () => {
  try {
    projectOptions.value = await $fetch('/api/publications/projects')
  } catch (error) {
    console.error('Failed to load projects:', error)
  }
})


const loadInstitutions = async (facultyId: number | null, language: string) => {
  try {
    const response = await $fetch('/api/publications/institutions', {
      method: 'GET',
      headers: {
      'Content-Type': 'application/json'
      },
      params: {
        parentId: facultyId || undefined,
        lang: language
      }
    })

    return response || []
  } catch (error) {
    console.error('Failed to load institutions:', error)
    return null
  }
}


// Year options - use actual range from server or default to 1900-2026
const yearOptions = computed(() => {
  // If yearRange is provided and valid, use it
  if (props.yearRange && props.yearRange.minYear && props.yearRange.maxYear) {
    const minYear = props.yearRange.minYear
    const maxYear = props.yearRange.maxYear
    const years: number[] = []
    for (let y = maxYear; y >= minYear; y--) years.push(y)
    return years
  }
  // Fallback to default range if no range provided
  const minYear = 1900
  const maxYear = new Date().getFullYear()
  const years: number[] = []
  for (let y = maxYear; y >= minYear; y--) years.push(y)
  return years
})

// Dynamic year options based on selected values
const startYearOptions = computed(() => {
  if (!filters.value.end_year) return yearOptions.value
  return yearOptions.value.filter(year => year <= filters.value.end_year)
})

const endYearOptions = computed(() => {
  if (!filters.value.start_year) return yearOptions.value
  return yearOptions.value.filter(year => year >= filters.value.start_year)
})

const yearSelects = {
  start_year: useTemplateRef<InstanceType<typeof Multiselect>>('startYearSelect'),
  end_year: useTemplateRef<InstanceType<typeof Multiselect>>('endYearSelect')
}

type YearField = keyof typeof yearSelects

const commitYear = (field: YearField, input: string | null) => {
  if (!input || !/^\d{4}$/.test(input)) return
  const year = Number(input)
  if (year === 0) return

  filters.value[field] = year
  const select = yearSelects[field].value
  select?.clearSearch()
  select?.clearPointer()
  select?.close()
}

const handleYearEnter = (field: YearField, event: KeyboardEvent) => {
  const input = event.target
  if (!(input instanceof HTMLInputElement)) return

  if (event.isComposing || event.keyCode === 229) {
    event.stopPropagation()
    return
  }

  // An open dropdown with no typed year still supports keyboard option selection.
  if (!input.value && input.getAttribute('aria-expanded') === 'true') return

  event.preventDefault()
  event.stopPropagation()
  commitYear(field, input.value)
}

const peerReviewed = computed({
  get: () => filters.value.ref_value === 'ISREF',
  set: (checked: boolean) => {
    filters.value.ref_value = checked ? 'ISREF' : null
  }
})

type AuthorOption = Person | { label: string; value: number; gupPersonIds: number[] }

const authorsMultiselect = ref<InstanceType<typeof Multiselect> | null>(null)
const authorQuery = ref('')
const authorOptions = ref<Person[]>([])
const authorsLoading = ref(false)
const canSearchAuthors = computed(() => authorQuery.value.length >= 3)

watch(authorQuery, (query, _previousQuery, onCleanup) => {
  authorOptions.value = []
  authorsLoading.value = canSearchAuthors.value
  if (!canSearchAuthors.value) return

  let current = true
  const timer = setTimeout(async () => {
    const persons = await loadPersons(query)
    if (!current) return

    authorOptions.value = persons
    authorsLoading.value = false
  }, 300)

  onCleanup(() => {
    current = false
    clearTimeout(timer)
  })
})

watch(authorOptions, () => authorsMultiselect.value?.setPointerFirst(), { flush: 'post' })

const authorLabels = ref<Record<number, string | null>>({})
const authorLookupFailed = ref(false)
const authorIdsWithoutPerson = computed(() => {
  const { selectedPersons, person_id } = filters.value
  const selectedIds = new Set(selectedPersons.flatMap(person => person.gupPersonIds))
  return person_id.filter(id => !selectedIds.has(id))
})
const authorNamesLoading = computed(() => !authorLookupFailed.value &&
  authorIdsWithoutPerson.value.some(id => !(id in authorLabels.value))
)

onMounted(() => {
  watch(authorIdsWithoutPerson, async (ids, _previousIds, onCleanup) => {
    const missingIds = ids.filter(id => !(id in authorLabels.value))
    if (!missingIds.length) return

    authorLookupFailed.value = false
    let stale = false
    onCleanup(() => { stale = true })

    try {
      const labels = await $fetch<Record<number, string>>('/api/persons/persons', {
        method: 'POST',
        body: { person_ids: missingIds }
      })
      if (stale) return

      for (const id of missingIds) {
        authorLabels.value[id] = labels[id] ?? null
      }
    } catch (error) {
      if (stale) return
      authorLookupFailed.value = true
      console.error('Failed to look up author names:', error)
    }
  }, { immediate: true })
})

const authorSelection = computed<AuthorOption[]>({
  get: () => {
    const pastedIds = authorIdsWithoutPerson.value.map(id => ({
      // Multiselect keeps the selected object while its value stays the same.
      get label() {
        const label = authorLabels.value[id]
        if (typeof label === 'string') return label
        return label === null || authorLookupFailed.value
          ? t('filter.authorNameUnavailable')
          : ''
      },
      value: -id,
      gupPersonIds: [id]
    }))
    return [...filters.value.selectedPersons, ...pastedIds]
  },
  set: (authors) => {
    filters.value.selectedPersons = authors.filter(author => 'names' in author)
    filters.value.person_id = [...new Set(authors.flatMap(author => author.gupPersonIds))]
  }
})

// Watch for changes in startYear and endYear to maintain proper filtering
watch(
  () => filters.value.start_year,
  (newStartYear) => {
    if (newStartYear && filters.value.end_year && newStartYear > filters.value.end_year) {
      filters.value.end_year = null
    }
  }
)

watch(
  () => filters.value.end_year,
  (newEndYear) => {
    if (newEndYear && filters.value.start_year && newEndYear < filters.value.start_year) {
      filters.value.start_year = null
    }
  }
)

const institutions = ref<{ label: string; value: string }[]>([])
let departmentsToValidate: string[] | undefined

let changingFaculty = false
const facultySelection = computed({
  get: () => filters.value.faculty_id,
  set: (facultyId: number | null) => {
    changingFaculty = true
    filters.value.faculty_id = facultyId
    changingFaculty = false
  }
})

watch(
  [() => filters.value.faculty_id, locale],
  async ([facultyId, language], [previousFacultyId], onCleanup) => {
    if (facultyId !== previousFacultyId) {
      departmentsToValidate = changingFaculty ? filters.value.department_id : undefined
    }

    let stale = false
    onCleanup(() => { stale = true })
    const availableInstitutions = await loadInstitutions(facultyId, language)

    if (stale || !availableInstitutions) return

    institutions.value = availableInstitutions
    const selectedDepartments = departmentsToValidate
    departmentsToValidate = undefined
    if (selectedDepartments !== filters.value.department_id) return

    const availableIds = new Set(availableInstitutions.map(institution => institution.value))
    if (selectedDepartments.some(id => !availableIds.has(id))) {
      filters.value.department_id = []
    }
  },
  { immediate: true, flush: 'sync' }
)

</script>


<style src="@vueform/multiselect/themes/default.css"></style>


<style scoped>
.author-field--loading :deep(.multiselect-tag) {
  display: none;
}

.filters-form {
  max-width: 900px;
}

.filters-title {
  font-size: 1.5rem;
  font-weight: 400;
  margin-bottom: 1.5rem;
  color: #333;
}

.filters-row {
  display: flex;
  flex-wrap: wrap;
  gap: 1.5rem 2rem;
  margin-bottom: 1.25rem;
  align-items: flex-start;
}

.year-group {
  display: flex;
  gap: 1.5rem;
}

.field {
  display: flex;
  flex-direction: column;
  min-width: 160px;
}

.filters-form label {
  font-size: 14px;
  line-height: 20px;
  font-weight: 700;
  color: #333;
}

.field label {
  margin-bottom: 5px;
}

.field .multiselect {
  min-width: 160px;
}

.checkboxes {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
  padding-top: 1.6rem; /* aligns with the dropdowns under the labels */
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  cursor: pointer;
  white-space: nowrap;
}

.checkbox-label input[type="checkbox"] {
  margin: 0;
  cursor: pointer;
}

.author-field,
.pubtype-field {
  flex: 1;
  min-width: 220px;
}

.results-toolbar {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 16px;
  margin: 24px 0;
}

.results-toolbar > :slotted(.result-count) {
  grid-column: 1 / -1;
}

.sort-field {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.sort-field .multiselect {
  width: 13rem;
  max-width: 100%;
  min-width: 0;
  margin: 0;
}

.sort-field :deep(.multiselect-dropdown) {
  max-height: none;
  overflow: visible;
}

.field .multiselect:focus-within, .sort-field .multiselect:focus-within { outline: 3px solid #b04d00; outline-offset: 3px; }

@media (max-width: 767px) {
  .results-toolbar { grid-template-columns: minmax(0, 1fr); }
  .sort-field .multiselect { min-height: 44px; font-size: 16px; }
  .filters-row, .year-group { display: flex; flex-direction: column; gap: 16px; }
  .year-group, .field, .author-field, .pubtype-field { width: 100%; min-width: 0; }
  .filters-form label { font-size: 16px; }
  .field .multiselect { min-width: 0; min-height: 44px; font-size: 16px; --ms-tag-font-size: 1rem; }
  .checkboxes { padding-top: 0; gap: 0; }
  .checkbox-label { white-space: normal; min-height: 44px; }
  .checkbox-label input { flex-shrink: 0; }
  .field :deep(.multiselect-clear) { min-width: 44px; min-height: 44px; justify-content: center; }
  .field :deep(.multiselect-search) { font-size: 16px; }
  .field :deep(.multiselect-tag) { max-width: 100%; white-space: normal; }
  .field :deep(.multiselect-tag-wrapper) { min-width: 0; overflow-wrap: anywhere; white-space: normal; }
  .field :deep(.multiselect-tag-remove) { flex-shrink: 0; min-width: 44px; min-height: 44px; }
  .field :deep(.multiselect-option) { white-space: normal; overflow-wrap: anywhere; min-height: 44px; }
  .field :deep(.multiselect-single-label), .field :deep(.multiselect-placeholder) { min-width: 0; }
}
</style>


<template>
  <form class="filters-form" @submit.prevent>

    <!-- Row 1: Startår + Slutår + checkboxes -->
    <div class="filters-row">
      <div class="year-group">
        <div class="field" @keydown.enter.capture="handleYearEnter('start_year', $event)">
          <label for="start-year">{{ $t('filter.startYear') }}</label>
          <Multiselect
            id="start-year"
            ref="startYearSelect"
            v-model="filters.start_year"
            :options="startYearOptions"
            :placeholder="$t('filter.startYear')"
            :can-clear="true"
            :searchable="true"
            :allow-absent="true"
            :search-start="true"
            :attrs="{ inputmode: 'numeric' }"
            :regex="/^\d$/"
            @search-change="commitYear('start_year', $event)"
          />
        </div>

        <div class="field" @keydown.enter.capture="handleYearEnter('end_year', $event)">
          <label for="end-year">{{ $t('filter.endYear') }}</label>
          <Multiselect
            id="end-year"
            ref="endYearSelect"
            v-model="filters.end_year"
            :options="endYearOptions"
            :placeholder="$t('filter.endYear')"
            :can-clear="true"
            :searchable="true"
            :allow-absent="true"
            :search-start="true"
            :attrs="{ inputmode: 'numeric' }"
            :regex="/^\d$/"
            @search-change="commitYear('end_year', $event)"
          />
        </div>
      </div>

      <div class="checkboxes">
        <label class="checkbox-label">
          <input type="checkbox" v-model="peerReviewed" id="peer-reviewed" />
          {{ $t('filter.peerReviewed') }}
        </label>
         <label class="checkbox-label">
          <input type="checkbox" v-model="filters.only_artistic" id="artistic-work" />
          {{ $t('filter.artisticOnly') }}
        </label>
        <label class="checkbox-label">
          <input type="checkbox" v-model="filters.isOa" id="is-oa" />
          {{ $t('filter.openAccess') }}
        </label>
      </div>
    </div>

    <!-- Row 2: Författare + Publikationstyp -->
    <div class="filters-row">
      <div class="field author-field" :class="{ 'author-field--loading': authorNamesLoading }">
        <label for="authors">{{ $t('filter.authors') }}</label>
        <Multiselect
          id="authors"
          ref="authorsMultiselect"
          v-model="authorSelection"
          mode="tags"
          :placeholder="$t('filter.authors')"
          :filter-results="false"
          :loading="authorsLoading || authorNamesLoading"
          :show-options="canSearchAuthors && !authorsLoading"
          :searchable="true"
          :clear-on-select="true"
          :options="authorOptions"
          label="label"
          :object="true"
          @search-change="authorQuery = $event ?? ''"
        />
      </div>

      <div class="field pubtype-field">
        <label for="publication-type">{{ $t('filter.publicationType') }}</label>
        <Multiselect
          id="publication-type"
          v-model="filters.publication_type"
          mode="tags"
          :options="publicationTypeOptions"
          :placeholder="$t('filter.publicationType')"
          :can-clear="true"
          :searchable="true"
        />
      </div>
    </div>

    <div class="filters-row">
       <div class="field pubtype-field">
        <label for="faculty">{{ $t('filter.faculty') }}</label>
        <Multiselect
          id="faculty"
          v-model="facultySelection"
          :options="facultyOptions"
          :placeholder="$t('filter.faculty')"
          :can-clear="true"
          :searchable="true"
          :clear-on-select="true"
        />
      </div>
      
       <div class="field author-field">
        <label for="series">{{ $t('filter.series') }}</label>
        <Multiselect
          id="series"
          v-model="filters.serie_id"
          mode="tags"
          :options="seriesOptions"
          :placeholder="$t('filter.series')"
          :can-clear="true"
          :searchable="true"
        />
      </div>
    </div>

    <div class="filters-row">
     <div class="field author-field">
        <label for="institution">{{ $t('filter.institution') }}</label>
        <Multiselect
          id="institution"
          v-model="filters.department_id"
          mode="tags"
          :options="institutions"
          :allow-absent="true"
          :placeholder="$t('filter.institution')"
          :can-clear="true"
          :searchable="true"
        />
      </div>

      <div class="field pubtype-field">
        <label for="project">{{ $t('filter.project') }}</label>
        <Multiselect
          id="project"
          v-model="filters.project_id"
          mode="tags"
          :options="projectOptions"
          :placeholder="$t('filter.project')"
          :can-clear="true"
          :searchable="true"
          :clear-on-select="true"
        />
      </div>
    </div>

    <div class="results-toolbar">
      <slot name="result-count" />
      <div class="sort-field">
        <label for="sort-by">{{ $t('filter.sort') }}</label>
        <Multiselect
          id="sort-by"
          v-model="filters.sortBy"
          :options="sortOptions"
          :searchable="false"
          :allow-empty="false"
          :can-clear="false" 
        />
      </div>
      <slot name="result-actions" />
    </div>
  </form>
</template>
