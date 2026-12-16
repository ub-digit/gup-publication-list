// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  ssr: true,
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      link: [
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap'
        }
      ]
    }
  },
  routeRules: {
    '/': { redirect: '/publications/list' }
  },
  modules: ['@nuxtjs/i18n'],
  i18n: {
    defaultLocale: 'sv',
    strategy: 'no_prefix',
    langDir: 'locales/',
    locales: [
      { code: 'sv', language: 'sv-SE', file: 'sv.json' },
      { code: 'en', language: 'en-GB', file: 'en.json' }
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'gup_locale'
    }
  },
  runtimeConfig: {
    elasticsearchUrl: 'http:localhost:9200',
    adminBackendUrl: '',
    gupUrl: ''
  }
})
