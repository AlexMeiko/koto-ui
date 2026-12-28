import './ui.css'
import type { App, Plugin } from 'vue'
import { KOTO_CONFIG_KEY, withInstall, type KotoUiConfig } from './install'
import { setKotoOverlayBaseZIndex } from './composables/useOverlayStack'

import _KotoAlertBanner from './components/KotoAlertBanner.vue'
import _KotoAppShell from './components/KotoAppShell.vue'
import _KotoBadge from './components/KotoBadge.vue'
import _KotoButton from './components/KotoButton.vue'
import _KotoConfirmDialog from './components/KotoConfirmDialog.vue'
import _KotoCopyCodeBox from './components/KotoCopyCodeBox.vue'
import _KotoDataTable from './components/KotoDataTable.vue'
import _KotoDescriptionGrid from './components/KotoDescriptionGrid.vue'
import _KotoDescriptionItem from './components/KotoDescriptionItem.vue'
import _KotoDetailState from './components/KotoDetailState.vue'
import _KotoDrawer from './components/KotoDrawer.vue'
import _KotoEmptyState from './components/KotoEmptyState.vue'
import _KotoFilterBar from './components/KotoFilterBar.vue'
import _KotoFormActions from './components/KotoFormActions.vue'
import _KotoFormField from './components/KotoFormField.vue'
import _KotoImageLightbox from './components/KotoImageLightbox.vue'
import _KotoInput from './components/KotoInput.vue'
import _KotoLoadingOverlay from './components/KotoLoadingOverlay.vue'
import _KotoModal from './components/KotoModal.vue'
import _KotoPageHeader from './components/KotoPageHeader.vue'
import _KotoPagination from './components/KotoPagination.vue'
import _KotoPopover from './components/KotoPopover.vue'
import _KotoProgressBar from './components/KotoProgressBar.vue'
import _KotoSearchInput from './components/KotoSearchInput.vue'
import _KotoSegmentedTabs from './components/KotoSegmentedTabs.vue'
import _KotoSelect from './components/KotoSelect.vue'
import _KotoSwitch from './components/KotoSwitch.vue'
import _KotoSwitchField from './components/KotoSwitchField.vue'
import _KotoTagMultiSelect from './components/KotoTagMultiSelect.vue'
import _KotoTextarea from './components/KotoTextarea.vue'
import _KotoToastContainer from './components/KotoToastContainer.vue'

export const KotoAlertBanner = withInstall(_KotoAlertBanner, 'KotoAlertBanner')
export const KotoAppShell = withInstall(_KotoAppShell, 'KotoAppShell')
export const KotoBadge = withInstall(_KotoBadge, 'KotoBadge')
export const KotoButton = withInstall(_KotoButton, 'KotoButton')
export const KotoConfirmDialog = withInstall(_KotoConfirmDialog, 'KotoConfirmDialog')
export const KotoCopyCodeBox = withInstall(_KotoCopyCodeBox, 'KotoCopyCodeBox')
export const KotoDataTable = withInstall(_KotoDataTable, 'KotoDataTable')
export const KotoDescriptionGrid = withInstall(_KotoDescriptionGrid, 'KotoDescriptionGrid')
export const KotoDescriptionItem = withInstall(_KotoDescriptionItem, 'KotoDescriptionItem')
export const KotoDetailState = withInstall(_KotoDetailState, 'KotoDetailState')
export const KotoDrawer = withInstall(_KotoDrawer, 'KotoDrawer')
export const KotoEmptyState = withInstall(_KotoEmptyState, 'KotoEmptyState')
export const KotoFilterBar = withInstall(_KotoFilterBar, 'KotoFilterBar')
export const KotoFormActions = withInstall(_KotoFormActions, 'KotoFormActions')
export const KotoFormField = withInstall(_KotoFormField, 'KotoFormField')
export const KotoImageLightbox = withInstall(_KotoImageLightbox, 'KotoImageLightbox')
export const KotoInput = withInstall(_KotoInput, 'KotoInput')
export const KotoLoadingOverlay = withInstall(_KotoLoadingOverlay, 'KotoLoadingOverlay')
export const KotoModal = withInstall(_KotoModal, 'KotoModal')
export const KotoPageHeader = withInstall(_KotoPageHeader, 'KotoPageHeader')
export const KotoPagination = withInstall(_KotoPagination, 'KotoPagination')
export const KotoPopover = withInstall(_KotoPopover, 'KotoPopover')
export const KotoProgressBar = withInstall(_KotoProgressBar, 'KotoProgressBar')
export const KotoSearchInput = withInstall(_KotoSearchInput, 'KotoSearchInput')
export const KotoSegmentedTabs = withInstall(_KotoSegmentedTabs, 'KotoSegmentedTabs')
export const KotoSelect = withInstall(_KotoSelect, 'KotoSelect')
export const KotoSwitch = withInstall(_KotoSwitch, 'KotoSwitch')
export const KotoSwitchField = withInstall(_KotoSwitchField, 'KotoSwitchField')
export const KotoTagMultiSelect = withInstall(_KotoTagMultiSelect, 'KotoTagMultiSelect')
export const KotoTextarea = withInstall(_KotoTextarea, 'KotoTextarea')
export const KotoToastContainer = withInstall(_KotoToastContainer, 'KotoToastContainer')

const UI_COMPONENTS = {
  AlertBanner: KotoAlertBanner,
  AppShell: KotoAppShell,
  Badge: KotoBadge,
  Button: KotoButton,
  ConfirmDialog: KotoConfirmDialog,
  CopyCodeBox: KotoCopyCodeBox,
  DataTable: KotoDataTable,
  DescriptionGrid: KotoDescriptionGrid,
  DescriptionItem: KotoDescriptionItem,
  DetailState: KotoDetailState,
  Drawer: KotoDrawer,
  EmptyState: KotoEmptyState,
  FilterBar: KotoFilterBar,
  FormActions: KotoFormActions,
  FormField: KotoFormField,
  ImageLightbox: KotoImageLightbox,
  Input: KotoInput,
  LoadingOverlay: KotoLoadingOverlay,
  Modal: KotoModal,
  PageHeader: KotoPageHeader,
  Pagination: KotoPagination,
  Popover: KotoPopover,
  ProgressBar: KotoProgressBar,
  SearchInput: KotoSearchInput,
  SegmentedTabs: KotoSegmentedTabs,
  Select: KotoSelect,
  Switch: KotoSwitch,
  SwitchField: KotoSwitchField,
  TagMultiSelect: KotoTagMultiSelect,
  Textarea: KotoTextarea,
  ToastContainer: KotoToastContainer,
}

export function createKotoUI(options: KotoUiConfig = {}): Plugin {
  return {
    install(app: App) {
      const prefix = options.prefix ?? 'Koto'
      if (typeof options.baseZIndex === 'number') {
        setKotoOverlayBaseZIndex(options.baseZIndex)
      }
      app.provide(KOTO_CONFIG_KEY, options)
      for (const [shortName, comp] of Object.entries(UI_COMPONENTS)) {
        app.component(`${prefix}${shortName}`, comp)
      }
    },
  }
}

export const KotoUI: Plugin = createKotoUI()

export { KOTO_CONFIG_KEY, withInstall }
export type { KotoUiConfig, SFCWithInstall } from './install'
export { isImageAttachment } from './components/KotoImageLightbox.vue'
export type { LightboxImageItem } from './components/KotoImageLightbox.vue'
export type { KotoBadgeTone } from './components/KotoBadge.vue'
export type { KotoTabOption } from './components/KotoSegmentedTabs.vue'
export { KOTO_LOADING_OVERLAY_KEY } from './components/KotoLoadingOverlay.vue'
export type {
  KotoSelectActionsPlacement,
  KotoSelectChangeOption,
  KotoSelectCheckStyle,
  KotoSelectOption,
} from './components/KotoSelect.vue'
export type { KotoTextareaAutosizeConfig } from './components/KotoTextarea.vue'
export type {
  KotoSortOrder,
  KotoTableColumn,
  KotoTableSort,
  KotoTableSortChangePayload,
  KotoTableSortMode,
} from './components/KotoDataTable.vue'
export type { KotoDescriptionVariant } from './components/KotoDescriptionGrid.vue'
export type { KotoFilterMobileMode } from './components/KotoFilterBar.vue'
export type { KotoModalMobilePlacement } from './components/KotoModal.vue'
export type { KotoTagOption } from './components/KotoTagMultiSelect.vue'
export type { KotoNavItem } from './components/KotoAppShell.vue'

export * from './composables/useOverlayStack'
export * from './composables/useFloatingPosition'
export * from './composables/useImeComposition'
export * from './composables/useKotoForm'
export * from './composables/useKotoUi'
export * from './composables/usePagedTable'
export * from './composables/useSplitPane'
export * from './composables/useClipboard'
