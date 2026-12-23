<script setup lang="ts">
import { computed, useSlots, type Component } from 'vue'
import KotoButton from './KotoButton.vue'

const props = withDefaults(
  defineProps<{
    cancelLabel?: string
    submitLabel?: string
    submitIcon?: Component
    loading?: boolean
    disabled?: boolean
    danger?: boolean
    size?: 'xs' | 'sm' | 'md'
    submitType?: 'button' | 'submit'
    hideCancel?: boolean
    /** 提交中是否仍允许点击取消；默认 false 自动锁定防竞态误关 */
    allowCancelWhileLoading?: boolean
    /** 表单是否有未保存更改，开启后展示柔和状态点 */
    dirty?: boolean
    dirtyText?: string
    /** 自定义状态说明文案 */
    hint?: string
    hintTone?: 'muted' | 'warning' | 'success' | 'accent'
    /** 快捷键轻量徽标（如 Ctrl+↵），仅在宽屏显示 */
    shortcutHint?: string
    /** 长表单吸底模式 */
    sticky?: boolean
    /** 移动端按钮平分整行宽度 */
    mobileFullWidth?: boolean
  }>(),
  {
    cancelLabel: '取消',
    submitLabel: '保存',
    submitIcon: undefined,
    loading: false,
    disabled: false,
    danger: false,
    size: 'sm',
    submitType: 'button',
    hideCancel: false,
    allowCancelWhileLoading: false,
    dirty: false,
    dirtyText: '有未保存的更改',
    hint: '',
    hintTone: undefined,
    shortcutHint: '',
    sticky: false,
    mobileFullWidth: false,
  },
)

const emit = defineEmits<{
  cancel: []
  submit: []
}>()

const slots = useSlots()

const resolvedHintText = computed(() => {
  if (props.hint) return props.hint
  if (props.dirty) return props.dirtyText
  return ''
})

const resolvedHintTone = computed(() => {
  if (props.hintTone) return props.hintTone
  if (props.loading) return 'accent'
  if (props.dirty) return 'warning'
  return 'muted'
})

const hasLeftArea = computed(() => Boolean(slots.extra) || Boolean(resolvedHintText.value))
const cancelDisabled = computed(() => props.loading && !props.allowCancelWhileLoading)
</script>

<template>
  <div
    :class="[
      'koto-form-actions',
      {
        'has-left': hasLeftArea,
        'is-sticky': sticky,
        'is-mobile-full': mobileFullWidth,
      },
    ]"
  >
    <div v-if="hasLeftArea" class="koto-form-actions-left">
      <slot name="extra">
        <span :class="['koto-form-actions-dot', `is-${resolvedHintTone}`]" />
        <span class="koto-form-actions-hint" :title="resolvedHintText">{{ resolvedHintText }}</span>
      </slot>
    </div>
    <div class="koto-form-actions-btns">
      <KotoButton
        v-if="!hideCancel"
        :size="size"
        variant="secondary"
        :disabled="cancelDisabled"
        @click="emit('cancel')"
      >
        {{ cancelLabel }}
      </KotoButton>
      <KotoButton
        :type="submitType"
        :size="size"
        :variant="danger ? 'danger' : 'primary'"
        :loading="loading"
        :disabled="disabled"
        @click="emit('submit')"
      >
        <slot v-if="!loading" name="submit-icon">
          <component :is="submitIcon" v-if="submitIcon" class="koto-icon-sm" />
        </slot>
        <span>{{ submitLabel }}</span>
        <kbd v-if="shortcutHint && !loading" class="koto-form-actions-kbd">{{ shortcutHint }}</kbd>
      </KotoButton>
    </div>
  </div>
</template>
