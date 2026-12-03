<script setup lang="ts">
import PublicationFilter from '~/components/PublicationFilter.vue'
import type { Person } from '#shared/types/person'
import { publicationFilterQuery, publicationStateFromQuery } from '#shared/utils/publicationFilterUrl'

const route = useRoute()
const router = useRouter()
// Keep the names available when the list remounts after returning from a publication.
const authorSelections = useState<Record<string, Person[]>>('publication-author-selections', () => ({}))
const initialState = publicationStateFromQuery(route.query)
initialState.filter.selectedPersons = authorSelections.value[initialState.filter.person_id.join(';')] ?? []
const filter = ref(initialState.filter)
const currentPage = ref(initialState.page)
const pageSize = 20
const listRouteName = route.name
let applyingRoute = false

onMounted(() => {
  watch(() => route.hash, (hash) => {
    if (!hash || route.name !== listRouteName) return

    void router.replace({ path: route.path, query: route.query })
  }, { immediate: true })
})

watch(() => route.query, (query) => {
  if (route.name !== listRouteName) return

  applyingRoute = true
  const next = publicationStateFromQuery(query)
  const current = filter.value
  if (JSON.stringify(publicationFilterQuery(next.filter, 1)) !== JSON.stringify(publicationFilterQuery(current, 1))) {
    next.filter.selectedPersons = authorSelections.value[next.filter.person_id.join(';')] ?? []
    filter.value = next.filter
  }
  currentPage.value = next.page
  void nextTick(() => {
    applyingRoute = false
  })
})

watch(filter, () => {
  if (!applyingRoute) currentPage.value = 1
}, { deep: true })

watch([filter, currentPage], ([value, page]) => {
  if (applyingRoute) return

  if (value.selectedPersons.length) {
    authorSelections.value[value.person_id.join(';')] = value.selectedPersons
  }

  const current = router.currentRoute.value
  if (current.name !== listRouteName) return

  const next = { path: current.path, query: { ...current.query, ...publicationFilterQuery(value, page) } }
  if (router.resolve(next).fullPath !== current.fullPath) void router.replace(next)
}, { deep: true })

const searchRequest = computed(() => ({
  ...filter.value,
  page: currentPage.value,
  pageSize
}))

const { data: publicationsData, pending, error } = usePublications(searchRequest)

// Extract publications and range from the response
const publications = computed(() => publicationsData.value?.publications || [])
const range = computed(() => publicationsData.value?.range || null)
const total = computed(() => publicationsData.value?.total ?? 0)
const totalPages = computed(() => publicationsData.value?.totalPages ?? 0)

const downloading = ref(false)
const downloadError = ref(false)
const downloadLimited = ref(false)

const downloadPublications = async () => {
  if (downloading.value || pending.value || error.value || total.value === 0) return
  downloading.value = true
  downloadError.value = false
  downloadLimited.value = false
  try {
    const response = await $fetch.raw<Blob>('/api/publications/export', {
      method: 'POST',
      headers: {
      'Content-Type': 'application/json'
      },
      body: { ...filter.value, selectedPersons: undefined },
      responseType: 'blob',
      retry: 0
    })
    const url = URL.createObjectURL(response._data!)
    const link = document.createElement('a')
    link.href = url
    link.download = 'publications.ris'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    downloadLimited.value = response.headers.get('X-Export-Limited') === 'true'
  } catch {
    downloadError.value = true
  } finally {
    downloading.value = false
  }
}

watch(totalPages, (pages) => {
  if (pages > 0 && currentPage.value > pages) {
    currentPage.value = pages
  }
})

const pageNumbers = computed(() => {
  const firstPage = Math.floor((currentPage.value - 1) / 10) * 10 + 1
  const lastPage = Math.min(firstPage + 9, totalPages.value)
  return Array.from({ length: Math.max(0, lastPage - firstPage + 1) }, (_, index) => firstPage + index)
})

const setPage = (page: number) => {
  if (page >= 1 && page <= totalPages.value) {
    currentPage.value = page
  }
}

useHead({
  title: 'Gup - Publications',
  link: [
    {
      rel: 'preconnect',
      href: 'https://fonts.googleapis.com'
    },
    {
      rel: 'preconnect',
      href: 'https://fonts.gstatic.com',
      crossorigin: true
    },
    {
      rel: 'stylesheet',
      href: 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@300;400;500;600;700&display=swap'
    }
  ]
})
</script>

<template>
  <div>
    <h1>{{ $t('results.title') }}</h1>

    <!-- the filter component updates the whole object -->
    <PublicationFilter v-model="filter" :year-range="range">
      <template #result-count>
        <p v-if="!pending && !error" class="result-count" role="status">
          {{ $t('results.count', { total }) }}
        </p>
      </template>
      <template #result-actions>
        <button type="button" class="download-button"
          :disabled="downloading || pending || !!error || total === 0"
          :aria-busy="downloading" @click="downloadPublications">
          {{ downloading ? $t('results.downloading') : $t('results.download') }}
        </button>
      </template>
    </PublicationFilter>
    <p v-if="downloading" role="status">{{ $t('results.downloading') }}</p>
    <p v-if="downloadError" class="download-error" role="alert">{{ $t('results.downloadError') }}</p>
    <p v-if="downloadLimited" role="status">{{ $t('results.downloadLimited') }}</p>

    <div v-if="pending">{{ $t('results.loading') }}</div>
    <div v-else-if="error">
      {{ $t('results.loadError', { message: error.message }) }}
    </div>
    <div v-else>
      <publication-card
        v-for="publication in publications"
        :key="publication.id"
        :publication="publication"
      />

      <nav v-if="totalPages > 1" class="pagination" :aria-label="$t('results.pagination')">
        <button
          type="button"
          class="pagination-button pagination-previous"
          :disabled="currentPage === 1"
          @click="setPage(currentPage - 1)"
        >
          {{ $t('results.previous') }}
        </button>
        <button
          v-for="page in pageNumbers"
          :key="page"
          type="button"
          class="pagination-button pagination-number"
          :class="{ active: page === currentPage }"
          :aria-current="page === currentPage ? 'page' : undefined"
          @click="setPage(page)"
        >
          {{ page }}
        </button>
        <span class="pagination-status" aria-live="polite">{{ $t('results.pageStatus', { page: currentPage, total: totalPages }) }}</span>
        <button
          type="button"
          class="pagination-button pagination-next"
          :disabled="currentPage === totalPages"
          @click="setPage(currentPage + 1)"
        >
          {{ $t('results.next') }}
        </button>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.download-button {
  justify-self: end;
  max-width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid #37833b;
  border-radius: 4px;
  background: #37833b;
  color: #fff;
  font: inherit;
  cursor: pointer;
}
.download-button:hover:not(:disabled) { background: #28642b; }
.download-button:disabled { opacity: .55; cursor: not-allowed; }
.download-error { color: #a12622; }
@media (max-width: 767px) {
  .download-button { justify-self: stretch; }
}

.result-count {
  margin: 0;
  font-weight: 700;
  text-align: center;
}

.pagination {
  display: flex;
  justify-content: center;
  margin: 2rem 0;
}

.pagination-button {
  min-width: 44px;
  min-height: 44px;
  margin-left: -1px;
  padding: 0 12px;
  color: #0067b1;
  background: #fff;
  border: 1px solid #ddd;
  font: inherit;
  cursor: pointer;
}

.pagination-button:first-child {
  margin-left: 0;
  border-radius: 5px 0 0 5px;
}

.pagination-button:last-child {
  border-radius: 0 5px 5px 0;
}

.pagination-button:hover:not(:disabled):not(.active) {
  background: #f5f5f5;
}

.pagination-button.active {
  position: relative;
  z-index: 1;
  color: #fff;
  background: #0067b1;
  border-color: #0067b1;
}

.pagination-button:disabled {
  color: #999;
  cursor: not-allowed;
}

.pagination-status { display: none; }
@media (max-width: 767px) {
  .pagination { align-items: center; gap: 8px; flex-wrap: wrap; }
  .pagination-number { display: none; }
  .pagination-status { display: block; text-align: center; }
  .pagination-button { margin: 0; border-radius: 4px; }
}

h1 {
  color: rgb(51, 51, 51);
  font-family: "Open Sans", sans-serif;
  font-size: 36px;
  font-weight: 500;
  line-height: 39.6px;
  margin-bottom: 10px;
  margin-left: 0px;
  margin-right: 0px;
  margin-top: 20px
}
</style>
