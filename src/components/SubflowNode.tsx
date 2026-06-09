import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { Node } from '@xyflow/react'
import type { SubflowNodeData } from '../lib/layout'

type SubflowNode = Node<SubflowNodeData, 'subflow'>

/**
 * Container for an expanded reusable workflow: the referenced workflow's jobs
 * are rendered inside as child nodes (positioned by the layout).
 */
export function SubflowNode({ data, selected }: NodeProps<SubflowNode>) {
  const { job, target, width, height, runState, onCriticalPath, onToggleExpand, onOpenWorkflow } =
    data
  const skipped = runState === 'skip'

  const borderClass = selected
    ? 'border-accent ring-2 ring-accent/30'
    : onCriticalPath
      ? 'border-attention ring-2 ring-attention/25'
      : 'border-accent/40 hover:border-accent'

  return (
    <div
      style={{ width, height }}
      className={`rounded-lg border-2 border-dashed bg-accent/[0.03] ${borderClass} ${
        skipped ? 'opacity-45' : ''
      }`}
    >
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="flex items-center gap-2 px-3 pt-2">
        <svg viewBox="0 0 16 16" width="13" height="13" fill="var(--color-accent)" aria-hidden="true">
          <path d="M8 1.5 14 5v6l-6 3.5L2 11V5l6-3.5Zm0 1.7L3.5 5.9v4.2L8 12.7l4.5-2.6V5.9L8 3.2Z" />
        </svg>
        <span className="truncate text-[12px] font-semibold text-fg" title={job.name}>
          {job.name}
        </span>
        <span className="truncate font-mono text-[10px] text-fg-muted" title={job.uses}>
          ↪ {target.fileName}
        </span>
        <span className="ml-auto flex shrink-0 items-center gap-1">
          {onOpenWorkflow && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onOpenWorkflow(target.id)
              }}
              className="rounded p-0.5 text-fg-muted hover:bg-surface-muted hover:text-accent"
              title={`Open ${target.fileName}`}
              aria-label={`Open ${target.fileName}`}
            >
              <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor">
                <path d="M6 2h8v8h-1.5V4.56L5.06 12 4 10.94 11.44 3.5H6V2Z" />
                <path d="M3.5 4H2v10h10v-1.5H3.5V4Z" />
              </svg>
            </button>
          )}
          {onToggleExpand && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onToggleExpand(job.id)
              }}
              className="rounded p-0.5 text-fg-muted hover:bg-surface-muted hover:text-fg"
              title="Collapse"
              aria-label="Collapse reusable workflow"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" fill="currentColor" className="rotate-180">
                <path d="M3.7 5.7a1 1 0 0 1 1.4 0L8 8.6l2.9-2.9a1 1 0 1 1 1.4 1.4l-3.6 3.6a1 1 0 0 1-1.4 0L3.7 7.1a1 1 0 0 1 0-1.4Z" />
              </svg>
            </button>
          )}
        </span>
      </div>
    </div>
  )
}
