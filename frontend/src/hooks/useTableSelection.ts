import { useState, useCallback, useMemo } from 'react'

export function useTableSelection<T extends { id: string }>(items: T[]) {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const isSelected = useCallback(
    (id: string) => selectedIds.has(id),
    [selectedIds]
  )

  const toggleSelect = useCallback((id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation()
    }
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }, [])

  const selectAll = useCallback(() => {
    setSelectedIds(new Set(items.map((item) => item.id)))
  }, [items])

  const clearSelection = useCallback(() => {
    setSelectedIds(new Set())
  }, [])

  const toggleSelectAll = useCallback(() => {
    if (items.length === 0) return
    if (selectedIds.size === items.length) {
      clearSelection()
    } else {
      selectAll()
    }
  }, [items, selectedIds, clearSelection, selectAll])

  const isAllSelected = useMemo(() => {
    return items.length > 0 && selectedIds.size === items.length
  }, [items.length, selectedIds.size])

  const isIndeterminate = useMemo(() => {
    return selectedIds.size > 0 && selectedIds.size < items.length
  }, [items.length, selectedIds.size])

  const selectedCount = selectedIds.size
  const selectedIdList = useMemo(() => Array.from(selectedIds), [selectedIds])

  return {
    selectedIds,
    selectedIdList,
    selectedCount,
    isSelected,
    toggleSelect,
    selectAll,
    clearSelection,
    toggleSelectAll,
    isAllSelected,
    isIndeterminate,
  }
}
