import { useCallback, useEffect, useRef } from 'react'

const MIN_WIDTH = 288
const MAX_FRACTION = 0.7
const DEFAULT_FRACTION = 0.3

/** Left-edge drag handle that resizes a right-docked panel. */
export function ResizeHandle({
  onWidthChange,
}: {
  onWidthChange: (width: number) => void
}) {
  const dragging = useRef(false)

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      if (!dragging.current) return
      const next = window.innerWidth - e.clientX
      const max = window.innerWidth * MAX_FRACTION
      onWidthChange(Math.min(Math.max(next, MIN_WIDTH), max))
    },
    [onWidthChange],
  )

  const stopDragging = useCallback(() => {
    dragging.current = false
    document.body.style.cursor = ''
    document.body.style.userSelect = ''
  }, [])

  useEffect(() => {
    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', stopDragging)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', stopDragging)
    }
  }, [onPointerMove, stopDragging])

  return (
    <div
      onPointerDown={() => {
        dragging.current = true
        document.body.style.cursor = 'col-resize'
        document.body.style.userSelect = 'none'
      }}
      onDoubleClick={() => onWidthChange(window.innerWidth * DEFAULT_FRACTION)}
      title="Drag to resize · double-click to reset"
      className="group absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize"
    >
      <div className="mx-auto h-full w-px bg-transparent transition-colors group-hover:bg-accent" />
    </div>
  )
}
