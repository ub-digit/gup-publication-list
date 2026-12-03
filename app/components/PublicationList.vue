<script setup lang="ts">
import PublicationFilter from '~/components/PublicationFilter.vue'

// this object will grow with more filter fields
const filter = ref({
  searchTerm: '',
  // yearFrom: null,
  // yearTo: null,
  // authors: [],
  // organizations: [],
  // publicationTypes: [],
  // ...
})

const { data: publications, pending, error } = usePublications(filter)

useHead({
  title: 'Gup - Publications',
})
</script>

<template>
  <div>
    <h1 class="hej">Filtrera publikationslistan ddd</h1>

    <!-- the filter component updates the whole object -->
    <PublicationFilter v-model="filter" />

    <div v-if="pending">Loading publications...</div>
    <div v-else-if="error">
      Error loading publications: {{ error.message }}
    </div>
    <div v-else>
      <publication-card v-for="publication in publications" :key="publication.id" :publication="publication" />
    </div>
  </div>
</template>
<style>
.hej {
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