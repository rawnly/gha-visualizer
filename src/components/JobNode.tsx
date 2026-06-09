import { Handle, Position, type NodeProps } from '@xyflow/react'
import type { Node } from '@xyflow/react'
import type { JobNodeData } from '../lib/layout'
import { MATRIX_MAX_ROWS, NODE_W } from '../lib/layout'

type JobNode = Node<JobNodeData, 'job'>

const COMPACT_W = 220

function CheckIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="var(--color-success)" />
      <path
        d="M11.5 5.5 7 10 4.5 7.6"
        fill="none"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function WarnIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="var(--color-attention)" />
      <rect x="7.1" y="3.5" width="1.8" height="5" rx="0.9" fill="#fff" />
      <circle cx="8" cy="11.4" r="1" fill="#fff" />
    </svg>
  )
}

function SkipIcon() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <circle cx="8" cy="8" r="8" fill="var(--color-fg-muted)" />
      <path
        d="M4.5 8h7"
        stroke="#fff"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function Chevron({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 16 16"
      width="12"
      height="12"
      fill="currentColor"
      aria-hidden="true"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
    >
      <path d="M3.7 5.7a1 1 0 0 1 1.4 0L8 8.6l2.9-2.9a1 1 0 1 1 1.4 1.4l-3.6 3.6a1 1 0 0 1-1.4 0L3.7 7.1a1 1 0 0 1 0-1.4Z" />
    </svg>
  )
}

function formatCombo(combo: Record<string, string>): string {
  return Object.entries(combo)
    .map(([k, v]) => `${k}: ${v}`)
    .join(' · ')
}

export function JobNode({ data, selected }: NodeProps<JobNode>) {
  const {
    job,
    missingNeeds,
    compact,
    runState,
    onCriticalPath,
    expandable,
    expanded,
    onToggleExpand,
  } = data
  const hasIssue = missingNeeds.length > 0
  const isReusable = Boolean(job.uses)
  const skipped = runState === 'skip'
  const combos = job.matrix?.combinations ?? []
  const isMatrix = combos.length > 0
  const visibleCombos = combos.slice(0, MATRIX_MAX_ROWS)

  const borderClass = selected
    ? 'border-accent ring-2 ring-accent/30'
    : onCriticalPath
      ? 'border-attention ring-2 ring-attention/25'
      : skipped
        ? 'border-border-subtle border-dashed'
        : 'border-border-subtle hover:border-border-strong hover:shadow-md'

  // pseudo-stack to hint at the matrix fan-out
  const stackShadow =
    isMatrix && !expanded
      ? '3px 3px 0 -1px var(--color-surface), 3px 3px 0 0 var(--color-border-subtle), 6px 6px 0 -1px var(--color-surface), 6px 6px 0 0 var(--color-border-subtle)'
      : undefined

  return (
    <div
      style={{ width: compact ? COMPACT_W : NODE_W, boxShadow: stackShadow }}
      className={`group rounded-md border bg-surface px-3 shadow-sm transition-shadow ${
        compact ? 'py-2' : 'py-2.5'
      } ${borderClass} ${skipped ? 'opacity-45' : ''}`}
    >
      <Handle type="target" position={Position.Left} />
      <Handle type="source" position={Position.Right} />

      <div className="flex items-center gap-2">
        <span className="shrink-0">
          {skipped ? <SkipIcon /> : hasIssue ? <WarnIcon /> : <CheckIcon />}
        </span>
        <span
          className={`truncate font-semibold text-fg ${compact ? 'text-[12px]' : 'text-[13px]'}`}
          title={job.name}
        >
          {job.name}
        </span>
        {isMatrix && (
          <span
            className="ml-auto shrink-0 rounded-full bg-done/10 px-1.5 py-0.5 text-[10px] font-medium text-done"
            title={`matrix: ${job.matrix!.keys.join(', ')}`}
          >
            ×{combos.length}
          </span>
        )}
        {expandable && onToggleExpand && (
          <button
            onClick={(e) => {
              e.stopPropagation()
              onToggleExpand(job.id)
            }}
            className={`shrink-0 rounded p-0.5 text-fg-muted hover:bg-surface-muted hover:text-fg ${
              isMatrix ? '' : 'ml-auto'
            }`}
            title={
              expandable === 'matrix'
                ? expanded
                  ? 'Collapse matrix'
                  : 'Expand matrix combinations'
                : 'Expand reusable workflow'
            }
            aria-label="Toggle expansion"
          >
            <Chevron open={Boolean(expanded)} />
          </button>
        )}
      </div>

      <div
        className={`mt-1.5 flex flex-wrap items-center gap-1.5 text-fg-muted ${
          compact ? 'text-[10px]' : 'text-[11px]'
        }`}
      >
        {isReusable ? (
          <span className="truncate" title={job.uses}>
            ↪ {job.uses}
          </span>
        ) : (
          <>
            {job.runsOn && (
              <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px]">
                {job.runsOn}
              </span>
            )}
            <span>
              {job.steps.length} {job.steps.length === 1 ? 'step' : 'steps'}
            </span>
          </>
        )}
        {job.if && (
          <span
            className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-medium ${
              skipped
                ? 'bg-surface-muted text-fg-muted'
                : runState === 'unknown'
                  ? 'bg-attention/10 text-attention'
                  : 'bg-attention/10 text-attention'
            }`}
            title={job.if}
          >
            {skipped ? 'skipped' : runState === 'unknown' ? 'if?' : 'if'}
          </span>
        )}
        {job.environment && (
          <span className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] font-medium text-accent">
            {job.environment}
          </span>
        )}
        {!compact && job.with.length > 0 && (
          <span
            className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px]"
            title={`${job.with.length} input(s)`}
          >
            {job.with.length} in
          </span>
        )}
        {!compact && job.outputs.length > 0 && (
          <span
            className="rounded bg-done/10 px-1.5 py-0.5 text-[10px] font-medium text-done"
            title={job.outputs.map((o) => o.name).join(', ')}
          >
            {job.outputs.length} out
          </span>
        )}
      </div>

      {hasIssue && (
        <div className="mt-1 truncate text-[10px] text-attention" title={missingNeeds.join(', ')}>
          missing needs: {missingNeeds.join(', ')}
        </div>
      )}

      {expanded && expandable === 'matrix' && (
        <div className="mt-2 border-t border-border-subtle pt-1.5">
          {visibleCombos.map((combo, i) => (
            <div
              key={i}
              className="flex h-5 items-center gap-1.5 truncate font-mono text-[10px] text-fg-muted"
              title={formatCombo(combo)}
            >
              <span className="h-1 w-1 shrink-0 rounded-full bg-done" />
              <span className="truncate">{formatCombo(combo)}</span>
            </div>
          ))}
          {combos.length > MATRIX_MAX_ROWS && (
            <div className="flex h-[18px] items-center text-[10px] text-fg-muted">
              +{combos.length - MATRIX_MAX_ROWS} more
            </div>
          )}
        </div>
      )}
    </div>
  )
}
