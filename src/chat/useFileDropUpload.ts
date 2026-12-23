import { ref } from 'vue'

export interface UseFileDropUploadOptions {
  /** 是否允许接收拖拽文件 */
  enabled?: () => boolean
  /** 执行单文件上传；返回 `{ conflict: true, filename }` 或抛出冲突时触发 `confirmOverwrite` */
  uploadFile: (file: File, opts: { overwrite: boolean }) => Promise<void>
  /** 检测到同名冲突时的确认回调（返回 true 表示覆盖，false 跳过） */
  confirmOverwrite?: (filename: string, file: File) => Promise<boolean>
  /** 判断异常是否为同名文件冲突 */
  isConflictError?: (err: unknown) => boolean
  /** 全部处理完毕回调 */
  onComplete?: (summary: { uploaded: number; skipped: number; failed: number }) => void
  /** 单文件错误回调 */
  onError?: (err: unknown, file: File) => void
}

/**
 * Vue 3 Composable：整页/聊天区拖拽文件上传（带深度计数防子元素抖动 + 同名文件覆盖确认流）。
 */
export function useFileDropUpload(opts: UseFileDropUploadOptions) {
  const dragOver = ref(false)
  const uploading = ref(false)
  let dragDepth = 0

  function hasFiles(ev: DragEvent): boolean {
    const types = ev.dataTransfer?.types
    return Boolean(types && Array.from(types).includes('Files'))
  }

  function onDragEnter(ev: DragEvent) {
    if (opts.enabled && !opts.enabled()) return
    if (!hasFiles(ev)) return
    ev.preventDefault()
    dragDepth += 1
    dragOver.value = true
  }

  function onDragOver(ev: DragEvent) {
    if (opts.enabled && !opts.enabled()) return
    if (!hasFiles(ev)) return
    ev.preventDefault()
    if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'copy'
    dragOver.value = true
  }

  function onDragLeave(ev: DragEvent) {
    if (!dragOver.value) return
    ev.preventDefault()
    dragDepth = Math.max(0, dragDepth - 1)
    if (dragDepth === 0) dragOver.value = false
  }

  async function processFiles(files: File[]) {
    if (!files.length) return
    uploading.value = true
    let uploaded = 0
    let skipped = 0
    let failed = 0
    try {
      for (const file of files) {
        try {
          await opts.uploadFile(file, { overwrite: false })
          uploaded += 1
        } catch (err) {
          const conflict = opts.isConflictError
            ? opts.isConflictError(err)
            : Boolean(
                err
                  && typeof err === 'object'
                  && ((err as { status?: number }).status === 409 || (err as { code?: string }).code === 'FILE_EXISTS'),
              )
          if (conflict && opts.confirmOverwrite) {
            const ok = await opts.confirmOverwrite(file.name, file)
            if (ok) {
              try {
                await opts.uploadFile(file, { overwrite: true })
                uploaded += 1
              } catch (err2) {
                failed += 1
                opts.onError?.(err2, file)
              }
            } else {
              skipped += 1
            }
          } else {
            failed += 1
            opts.onError?.(err, file)
          }
        }
      }
      opts.onComplete?.({ uploaded, skipped, failed })
    } finally {
      uploading.value = false
    }
  }

  async function onDrop(ev: DragEvent) {
    dragDepth = 0
    dragOver.value = false
    if (opts.enabled && !opts.enabled()) return
    if (!hasFiles(ev)) return
    ev.preventDefault()
    const files = Array.from(ev.dataTransfer?.files || [])
    await processFiles(files)
  }

  return {
    dragOver,
    uploading,
    onDragEnter,
    onDragOver,
    onDragLeave,
    onDrop,
    processFiles,
  }
}
