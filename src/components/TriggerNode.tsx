import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { Node } from '@xyflow/react'
import type { TriggerNodeData } from '../lib/layout'
import { NODE_W } from '../lib/layout'

type TriggerNode = Node<TriggerNodeData, 'trigger'>

function EventIcon() {
  return (
    <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true" fill="#fff">
      <path d="M9 1 2 9h4l-1 6 7-8H8l1-6Z" />
    </svg>
  )
}

export function TriggerNode({ data, selected }: NodeProps<TriggerNode>) {
  const { triggers, inputs, outputs, env } = data.workflow
  const simulated = data.simulatedEvent ?? null

  return (
    <div
      style={{ width: NODE_W }}
      className={`cursor-pointer rounded-md border bg-surface px-3 py-2.5 shadow-sm transition-shadow ${
        selected
          ? 'border-done ring-2 ring-done/30'
          : 'border-done/40 hover:border-done hover:shadow-md'
      }`}
    >
      <Handle type="source" position={Position.Right} />

      <div className="flex items-center gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-done">
          <EventIcon />
        </span>
        <span className="text-[13px] font-semibold text-fg">Triggers</span>
      </div>

      <div className="mt-2 flex flex-col gap-1">
        {triggers.map((t) => {
          const dimmed = simulated != null && t.event !== simulated
          return (
            <div key={t.event} className={`text-[11px] ${dimmed ? 'opacity-40' : ''}`}>
              <span className="font-mono font-medium text-done">{t.event}</span>
              {t.event === simulated && (
                <span className="ml-1.5 rounded bg-done/10 px-1 py-px text-[9px] font-semibold uppercase text-done">
                  simulating
                </span>
              )}
              {t.detail && (
                <span className="ml-1 text-fg-muted" title={t.detail}>
                  · {t.detail}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {(inputs.length > 0 || outputs.length > 0 || env.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1 border-t border-border-subtle pt-2 text-[10px] text-fg-muted">
          {inputs.length > 0 && (
            <span className="rounded bg-surface-muted px-1.5 py-0.5">
              {inputs.length} input{inputs.length > 1 ? 's' : ''}
            </span>
          )}
          {outputs.length > 0 && (
            <span className="rounded bg-surface-muted px-1.5 py-0.5">
              {outputs.length} output{outputs.length > 1 ? 's' : ''}
            </span>
          )}
          {env.length > 0 && (
            <span className="rounded bg-surface-muted px-1.5 py-0.5">
              {env.length} env
            </span>
          )}
        </div>
      )}
    </div>
  )
}
