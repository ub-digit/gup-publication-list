<template>
  <header class="gup-header" @keydown.esc="closeMenu(true)">
    <div class="gup-header__inner">
      <div class="gup-header__brand">
        <NuxtLink to="/publications/list" class="gup-header__org">
          <img
            :src="locale === 'en' ? libraryLogoEn : libraryLogoSv"
            :alt="$t('nav.library')"
            :width="locale === 'en' ? 113 : 134"
            height="22"
          />
        </NuxtLink>
        <span class="gup-header__divider" aria-hidden="true" />
        <NuxtLink :to="gupUrl || '/publications/list'" :external="!!gupUrl" class="gup-header__app">GUP</NuxtLink>
      </div>

      <button type="button" class="gup-header__lang" @click="toggleLocale">{{ localeLabel }}</button>
      <button ref="menuButton" type="button" class="gup-header__menu-button"
        :aria-expanded="menuOpen" aria-controls="header-menu" @click="menuOpen = !menuOpen">
        {{ menuOpen ? $t('nav.closeMenu') : $t('nav.openMenu') }}
      </button>
      <div id="header-menu" class="gup-header__menu" :class="{ 'is-open': menuOpen }">
        <nav class="gup-header__nav" :aria-label="$t('nav.mainMenu')">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="gup-header__link"
            active-class="is-active"
            @click="closeMenu(true)"
          >
            {{ item.label }}
          </NuxtLink>
        </nav>

      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import libraryLogoEn from '~/assets/images/gub-textlogo-en.svg?url'
import libraryLogoSv from '~/assets/images/gub-textlogo-sv.svg?url'

const { locale, t } = useI18n()
const gupUrl = useState<string>('gup-url')
const menuOpen = ref(false)
const menuButton = ref<HTMLButtonElement | null>(null)
const route = useRoute()
const router = useRouter()
const closeMenu = (restoreFocus = false) => {
  if (!menuOpen.value) return
  menuOpen.value = false
  if (restoreFocus) menuButton.value?.focus()
}
watch(() => route.fullPath, () => closeMenu())

const navItems = computed(() =>
  [
    { to: '/publications/list', label: t('nav.lists') }
  ]
)

const localeLabel = computed(() => (locale.value === 'sv' ? 'English' : 'Svenska'))

const toggleLocale = () => router.replace({
  path: route.path,
  query: { ...route.query, lang: locale.value === 'sv' ? 'en' : 'sv' },
  hash: route.hash
})
</script>

<style scoped>
.gup-header {
  background: #004b89;
  color: #fff;
  font-family: "Open Sans", Arial, sans-serif;
}

.gup-header__inner {
  display: flex;
  align-items: stretch;
  min-height: 52px;
  padding: 0 15px;
  gap: 20px;
}

.gup-header__brand {
  display: flex;
  align-items: center;
  gap: 14px;
  flex-shrink: 0;
}

.gup-header__org {
  max-width: 100%;
  color: inherit;
  text-decoration: none;
}

.gup-header__org img {
  display: block;
  max-width: 100%;
  height: auto;
}

.gup-header__divider {
  width: 1px;
  height: 28px;
  background: rgba(255, 255, 255, 0.55);
}

.gup-header__app {
  color: #fff;
  text-decoration: none;
  font: 400 22px/24px "Helvetica Neue", Helvetica, Arial, sans-serif;
}

.gup-header__nav {
  display: flex;
  align-items: stretch;
  gap: 4px;
}

.gup-header__link {
  display: flex;
  align-items: center;
  padding: 0 12px;
  color: #fff;
  text-decoration: none;
  font-size: 14px;
  border-bottom: 2px solid transparent;
}

.gup-header__link:hover:not(.is-active) {
  background: rgba(255, 255, 255, 0.08);
}

.gup-header__link.is-active {
  color: #63c6e3;
  border-bottom-color: #5bc0de;
}

.gup-header__lang {
  background: none;
  border: 0;
  color: #fff;
  text-decoration: none;
  font: inherit;
  font-size: 11.2px;
  cursor: pointer;
}

.gup-header__menu { display: contents; }
.gup-header__menu-button { display: none; }
.gup-header__lang { order: 2; margin-left: auto; min-height: 44px; }
.gup-header__link { min-height: 44px; }

@media (max-width: 959px) {
  .gup-header__inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto auto;
    align-items: center;
    gap: 8px;
    padding: 8px 16px;
  }
  .gup-header__brand { gap: 8px; min-width: 0; flex-wrap: wrap; }
  .gup-header__org { max-width: min(108px, 100%); }
  .gup-header__app { font-size: 20px; }
  .gup-header__lang { order: initial; margin: 0; padding: 0 4px; }
  .gup-header__menu-button {
    display: block;
    min-height: 44px;
    padding: 0 8px;
    border: 1px solid rgba(255,255,255,.7);
    border-radius: 4px;
    color: #fff;
    background: transparent;
    font: inherit;
    cursor: pointer;
  }
  .gup-header__menu { display: none; grid-column: 1 / -1; }
  .gup-header__menu.is-open { display: block; }
  .gup-header__nav { flex-direction: column; }
  .gup-header__link { padding: 10px 0; }
}
</style>
