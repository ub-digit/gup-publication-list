const supportedLocale = (value: unknown) =>
  value === 'sv' || value === 'en' ? value : undefined

export default defineNuxtRouteMiddleware(async (to) => {
  const { $i18n } = useNuxtApp()
  // The old gup_locale cookie also stored automatically detected languages.
  const preference = useCookie('gup_language_preference', {
    path: '/',
    sameSite: 'lax',
    maxAge: 60 * 60 * 24 * 365
  })

  const requestedLocale = supportedLocale(to.query.lang)
  const locale = requestedLocale ?? supportedLocale(preference.value) ?? $i18n.defaultLocale

  if ($i18n.locale.value !== locale) {
    await $i18n.setLocale(locale)
  }
  if (requestedLocale) {
    preference.value = requestedLocale
  }
})
