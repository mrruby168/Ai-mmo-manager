import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useToast } from './ToastContext'

interface FullEditValue {
  enabled: boolean
  setEnabled: (next: boolean) => Promise<void>
  /** Form đang có thay đổi chưa lưu thì đăng ký để được hỏi trước khi tắt chế độ. */
  setDirty: (key: string, dirty: boolean) => void
}

const FullEditContext = createContext<FullEditValue>({
  enabled: false,
  setEnabled: async () => {},
  setDirty: () => {}
})

export function FullEditProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const { pushToast } = useToast()
  const [enabled, setState] = useState(false)
  const dirtyRef = useRef(new Set<string>())

  useEffect(() => {
    void window.api.fullEdit.get().then((result) => {
      if (result.ok) {
        setState(result.data.enabled)
      }
    })
    return window.api.events.onFullEditChanged((payload) => setState(payload.enabled))
  }, [])

  const setDirty = useCallback((key: string, dirty: boolean) => {
    if (dirty) {
      dirtyRef.current.add(key)
    } else {
      dirtyRef.current.delete(key)
    }
  }, [])

  const setEnabled = useCallback(
    async (next: boolean) => {
      if (!next && dirtyRef.current.size > 0 && !window.confirm('Còn thay đổi chưa lưu. Tắt chế độ sẽ bỏ các thay đổi này?')) {
        return
      }
      const result = await window.api.fullEdit.set(next)
      if (!result.ok) {
        pushToast(result.error.message, 'error')
        return
      }
      setState(result.data.enabled)
      pushToast(
        next ? `Đã bật toàn quyền. Bản sao lưu: ${result.data.backupPath ?? 'không có'}` : 'Đã tắt toàn quyền sửa dữ liệu',
        'success'
      )
    },
    [pushToast]
  )

  const value = useMemo(() => ({ enabled, setEnabled, setDirty }), [enabled, setEnabled, setDirty])
  return <FullEditContext.Provider value={value}>{children}</FullEditContext.Provider>
}

export function useFullEdit(): FullEditValue {
  return useContext(FullEditContext)
}
