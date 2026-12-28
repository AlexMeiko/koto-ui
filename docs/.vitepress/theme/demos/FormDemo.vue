<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { Lock, User } from 'lucide-vue-next'
import {
  KotoFormActions,
  KotoFormField,
  KotoInput,
  KotoTextarea,
  useKotoForm,
  useKotoUi,
} from '../../../../src/ui'
import { useDocsLang } from '../composables/useDocsLang'

const isZh = useDocsLang()
const ui = useKotoUi()

const defaultNote = (zh: boolean) =>
  zh
    ? '支持同步/异步校验、跨字段共享快照防竞态与原生 File 替换检测。'
    : 'Supports sync/async rules, O(n) shared snapshots, cross-field checks, and File detection.'

const formModel = reactive({
  account: 'alex',
  secret: 'koto-secret-2026',
  note: defaultNote(isZh.value),
})

const formRules = computed(() => ({
  account: [
    { required: true, message: isZh.value ? '请输入账号' : 'Account is required' },
    { min: 3, max: 20, message: isZh.value ? '账号长度需在 3-20 个字符之间' : 'Must be 3-20 characters' },
  ],
  secret: [
    { required: true, message: isZh.value ? '请输入访问密钥' : 'Access key is required' },
    { min: 6, message: isZh.value ? '密钥不少于 6 位' : 'At least 6 characters' },
  ],
  note: { max: 120, message: isZh.value ? '说明最多 120 字' : 'Max 120 characters' },
}))

const { errors, validating, validate, clearValidate } = useKotoForm(formModel, formRules)
const dirty = ref(false)
const saving = ref(false)
watch(isZh, (zh) => {
  if (!dirty.value) formModel.note = defaultNote(zh)
})

async function handleSave() {
  if (!(await validate())) {
    ui.toast.warning(isZh.value ? '请先修正标红的表单项' : 'Please fix the highlighted fields')
    return
  }
  saving.value = true
  setTimeout(() => {
    saving.value = false
    dirty.value = false
    ui.toast.success(isZh.value ? '校验通过，已保存' : 'Validation passed & saved')
  }, 750)
}
</script>

<template>
  <div class="vp-raw koto-demo-box">
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0.75rem;">
      <KotoFormField :label="isZh ? '账号' : 'Account'" required :error="errors.account">
        <KotoInput
          v-model.trim="formModel.account"
          size="sm"
          clearable
          :maxlength="20"
          show-count
          :invalid="Boolean(errors.account)"
          :placeholder="isZh ? '3-20 位字符' : '3-20 chars'"
          @update:model-value="dirty = true"
        >
          <template #prefix><User class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
      <KotoFormField :label="isZh ? '访问密钥' : 'Access Key'" required :error="errors.secret">
        <KotoInput
          v-model="formModel.secret"
          size="sm"
          show-password
          clearable
          :invalid="Boolean(errors.secret)"
          :placeholder="isZh ? '至少 6 位' : 'At least 6 chars'"
          @update:model-value="dirty = true"
        >
          <template #prefix><Lock class="koto-icon-xs" /></template>
        </KotoInput>
      </KotoFormField>
    </div>

    <KotoFormField :label="isZh ? '备注说明' : 'Notes'" :error="errors.note">
      <KotoTextarea
        v-model="formModel.note"
        :autosize="{ minRows: 2, maxRows: 5 }"
        :maxlength="120"
        show-count
        :invalid="Boolean(errors.note)"
        @update:model-value="dirty = true"
      />
    </KotoFormField>

    <KotoFormActions
      :loading="saving || validating"
      :dirty="dirty"
      :hint="
        saving
          ? (isZh ? '正在提交，取消按钮已自动锁定…' : 'Submitting — Cancel locked…')
          : dirty
            ? (isZh ? '有未保存的更改' : 'Unsaved changes')
            : (isZh ? '已与服务器同步' : 'Synced')
      "
      :hint-tone="saving ? 'accent' : dirty ? 'warning' : 'success'"
      :cancel-label="isZh ? '取消' : 'Cancel'"
      :submit-label="isZh ? '保存' : 'Save'"
      shortcut-hint="Ctrl+↵"
      @cancel="dirty = false; clearValidate(); ui.toast.info(isZh ? '已重置校验状态' : 'Validation cleared')"
      @submit="handleSave"
    />
  </div>
</template>
