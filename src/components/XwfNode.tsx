import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { Node } from '@xyflow/react'
import type { XwfNodeData } from '../lib/layout'

type XwfNode = Node<XwfNodeData, 'xwf'>

/**
 * Cross-workflow reference: another loaded workflow connected to this one via
 * a `workflow_run` trigger. Clicking it navigates to that workflow.
 */
export function XwfNode({ data, selected }: NodeProps<XwfNode>) {
  const { workflow, direction } = data

  return (
    <div
      style={{ width: 240 }}
      className={`cursor-pointer rounded-md border border-dashed bg-surface px-3 py-2.5 shadow-sm transition-shadow ${
        selected ? 'border-accent ring-2 ring-accent/30' : 'border-border-strong hover:border-accent'
      }`}
      title={`Open ${workflow.fileName}`}
    >
      {direction === 'upstream' ? (
        <Handle type="source" position={Position.Right} />
      ) : (
        <Handle type="target" position={Position.Left} />
      )}

      <p className="text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
        {direction === 'upstream' ? 'Triggered by' : 'Triggers on completion'}
      </p>
      <div className="mt-1 flex items-center gap-1.5">
        <svg viewBox="0 0 16 16" width="13" height="13" fill="var(--color-accent)" aria-hidden="true">
          <path d="M1.5 8a6.5 6.5 0 1 1 13 0 6.5 6.5 0 0 1-13 0ZM8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0Zm.5 4.75a.75.75 0 0 0-1.5 0v3.5c0 .27.14.52.37.65l2.5 1.5a.75.75 0 1 0 .76-1.3L8.5 7.83V4.75Z" />
        </svg>
        <span className="truncate text-[12px] font-medium text-accent" title={workflow.name}>
          {workflow.name}
        </span>
      </div>
      <p className="mt-0.5 truncate font-mono text-[10px] text-fg-muted">
        {workflow.fileName} · workflow_run
      </p>
    </div>
  )
}
