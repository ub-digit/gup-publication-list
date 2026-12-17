// app/composables/usePublications.ts
// export function usePublications() {
//   return useAsyncData('publications', () => $fetch('/api/publications'))
// }


// composables/usePublications.ts
export function usePublications(filter: Ref<Record<string, any>> | ComputedRef<Record<string, any>>) {
  const pendingRequestBody = computed(() => JSON.stringify(filter.value))
  const requestBody = ref(pendingRequestBody.value)

  // Wait for dependent filter and pagination updates before starting a search.
  watch(pendingRequestBody, (body) => {
    requestBody.value = body
  }, { flush: 'post' })

  return useAsyncData(
    () => `publications-${requestBody.value}`,
    () => $fetch('/api/publications', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: requestBody.value
    })
  )
}
