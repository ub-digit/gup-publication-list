<template>
  <span class="open-access-icon" role="img" :aria-label="$t('filter.openAccess')" />
</template>

<style scoped>
.open-access-icon {
  position: relative;
  display: inline-block;
  width: 9px;
  height: 13px;
  margin-inline-start: 5px;
  color: #f68212;
  background: radial-gradient(circle, currentColor 0.75px, transparent 1px) center bottom / 9px 8px no-repeat;
}

.open-access-icon::before,
.open-access-icon::after {
  content: '';
  position: absolute;
  border: 1px solid currentColor;
}

.open-access-icon::before {
  top: 0;
  right: 1px;
  width: 6px;
  height: 6px;
  border-bottom: 0;
  border-left-color: transparent;
  border-radius: 4px 4px 0 0;
}

.open-access-icon::after {
  inset: auto 0 0;
  height: 8px;
  border-radius: 50%;
}
</style>
