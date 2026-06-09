import type { Workflow } from '../types'
import { ResizeHandle } from './ResizeHandle'
import { InputList, KeyValTable, OutputList, Section } from './Sections'

interface Props {
  workflow: Workflow
  width: number
  onWidthChange: (width: number) => void
  onClose: () => void
}

export function WorkflowDetailPanel({ workflow, width, onWidthChange, onClose }: Props) {
  const empty =
    workflow.inputs.length === 0 &&
    workflow.outputs.length === 0 &&
    workflow.env.length === 0

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-border-subtle bg-surface"
    >
      <ResizeHandle onWidthChange={onWidthChange} />

      <header className="flex items-start gap-2 border-b border-border-subtle px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-fg" title={workflow.name}>
            {workflow.name}
          </h2>
          <p className="mt-0.5 truncate font-mono text-[11px] text-fg-muted">
            {workflow.fileName}
          </p>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-fg-muted hover:bg-surface-muted hover:text-fg"
          aria-label="Close panel"
        >
          <svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor">
            <path d="M3.7 3.7a1 1 0 0 1 1.4 0L8 6.6l2.9-2.9a1 1 0 1 1 1.4 1.4L9.4 8l2.9 2.9a1 1 0 0 1-1.4 1.4L8 9.4l-2.9 2.9a1 1 0 0 1-1.4-1.4L6.6 8 3.7 5.1a1 1 0 0 1 0-1.4Z" />
          </svg>
        </button>
      </header>

      <Section title="Triggers" count={workflow.triggers.length}>
        <ul className="flex flex-col gap-1">
          {workflow.triggers.map((t) => (
            <li key={t.event} className="text-[11px]">
              <code className="font-mono font-medium text-done">{t.event}</code>
              {t.detail && <span className="ml-1 text-fg-muted">· {t.detail}</span>}
            </li>
          ))}
          {workflow.triggers.length === 0 && (
            <li className="text-[11px] text-fg-muted">No triggers declared.</li>
          )}
        </ul>
      </Section>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {workflow.inputs.length > 0 && (
          <Section title="Inputs" count={workflow.inputs.length}>
            <InputList items={workflow.inputs} />
          </Section>
        )}

        {workflow.outputs.length > 0 && (
          <Section title="Outputs" count={workflow.outputs.length}>
            <OutputList items={workflow.outputs} />
          </Section>
        )}

        {workflow.env.length > 0 && (
          <Section title="Environment" count={workflow.env.length}>
            <KeyValTable items={workflow.env} />
          </Section>
        )}

        {empty && (
          <p className="px-4 py-3 text-[12px] text-fg-muted">
            This workflow declares no inputs, outputs, or env variables.
          </p>
        )}
      </div>
    </aside>
  )
}
