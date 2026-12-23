<script lang="ts">
import type { ComputedRef, InjectionKey } from 'vue'

export type KotoDescriptionVariant = 'default' | 'card' | 'inline'

export const KOTO_DESCRIPTION_VARIANT_KEY: InjectionKey<ComputedRef<KotoDescriptionVariant>> = Symbol(
  'KotoDescriptionVariant',
)

export const KOTO_DESCRIPTION_DENSE_KEY: InjectionKey<ComputedRef<boolean>> = Symbol(
  'KotoDescriptionDense',
)
</script>

<script setup lang="ts">
import { computed, provide } from 'vue'

const props = withDefaults(
  defineProps<{
    columns?: 1 | 2 | 3 | 4 | 6
    variant?: KotoDescriptionVariant
    colsClass?: string
    dense?: boolean
  }>(),
  {
    columns: 2,
    variant: 'default',
    colsClass: undefined,
    dense: false,
  },
)

const variantRef = computed<KotoDescriptionVariant>(() => props.variant)
const denseRef = computed<boolean>(() => props.dense)
provide(KOTO_DESCRIPTION_VARIANT_KEY, variantRef)
provide(KOTO_DESCRIPTION_DENSE_KEY, denseRef)
</script>

<template>
  <dl
    :class="[
      'koto-desc-grid',
      `koto-desc-grid--${variant}`,
      !colsClass ? `koto-desc-grid--cols-${columns}` : colsClass,
      { 'is-dense': dense },
    ]"
  >
    <slot />
  </dl>
</template>
