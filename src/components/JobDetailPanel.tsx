import type { WorkflowJob, WorkflowStep } from '../types'
import { CodeBlock } from './CodeBlock'
import { ResizeHandle } from './ResizeHandle'
import { KeyValTable, OutputList, Section } from './Sections'

interface Props {
  job: WorkflowJob
  width: number
  onWidthChange: (width: number) => void
  onClose: () => void
}

function StepIcon({ uses }: { uses: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      {uses ? (
        <path
          d="M8 1.5 14 5v6l-6 3.5L2 11V5l6-3.5Z"
          fill="none"
          stroke="var(--color-accent)"
          strokeWidth="1.3"
        />
      ) : (
        <>
          <rect
            x="1.5"
            y="2.5"
            width="13"
            height="11"
            rx="2"
            fill="none"
            stroke="var(--color-fg-muted)"
            strokeWidth="1.2"
          />
          <path
            d="M4 6l2 2-2 2M8 10h4"
            fill="none"
            stroke="var(--color-fg-muted)"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  )
}

function StepCard({ step, index }: { step: WorkflowStep; index: number }) {
  return (
    <li className="rounded-md border border-border-subtle px-2.5 py-2">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 shrink-0">
          <StepIcon uses={Boolean(step.uses)} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="break-words text-[12px] text-fg">
            <span className="mr-1.5 font-mono text-[10px] text-fg-muted/70">{index + 1}.</span>
            {step.name}
          </p>
          {step.id && (
            <p className="mt-0.5 font-mono text-[10px] text-fg-muted">
              id: <span className="text-done">{step.id}</span>
            </p>
          )}
          {step.uses && (
            <p className="mt-0.5 break-all font-mono text-[10px] text-accent">{step.uses}</p>
          )}
          {step.if && (
            <p className="mt-0.5 break-words font-mono text-[10px] text-attention">
              if: {step.if}
            </p>
          )}
        </div>
      </div>

      {step.with.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 text-[10px] font-medium text-fg-muted">inputs (with)</p>
          <KeyValTable items={step.with} />
        </div>
      )}

      {step.env.length > 0 && (
        <div className="mt-2">
          <p className="mb-1 text-[10px] font-medium text-fg-muted">env</p>
          <KeyValTable items={step.env} />
        </div>
      )}

      {step.run && (
        <div className="mt-2">
          {step.shell && (
            <p className="mb-1 font-mono text-[10px] text-fg-muted">shell: {step.shell}</p>
          )}
          <CodeBlock code={step.run.trim()} shell={step.shell} />
        </div>
      )}
    </li>
  )
}

export function JobDetailPanel({ job, width, onWidthChange, onClose }: Props) {
  const hasOutputs = job.outputs.length > 0
  const hasInputs = job.with.length > 0
  const hasSecrets = job.secrets != null

  return (
    <aside
      style={{ width }}
      className="relative flex h-full shrink-0 flex-col border-l border-border-subtle bg-surface"
    >
      <ResizeHandle onWidthChange={onWidthChange} />

      <header className="flex items-start gap-2 border-b border-border-subtle px-4 py-3">
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-semibold text-fg" title={job.name}>
            {job.name}
          </h2>
          <p className="mt-0.5 truncate font-mono text-[11px] text-fg-muted">{job.id}</p>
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

      <div className="flex flex-wrap gap-1.5 border-b border-border-subtle px-4 py-3 text-[11px]">
        {job.runsOn && (
          <span className="rounded bg-surface-muted px-2 py-0.5 font-mono text-fg-muted">
            runs-on: {job.runsOn}
          </span>
        )}
        {job.environment && (
          <span className="rounded bg-accent/10 px-2 py-0.5 font-medium text-accent">
            env: {job.environment}
          </span>
        )}
        {job.needs.length > 0 && (
          <span className="rounded bg-surface-muted px-2 py-0.5 text-fg-muted">
            needs: {job.needs.join(', ')}
          </span>
        )}
        {job.matrix && job.matrix.keys.length > 0 && (
          <span className="rounded bg-done/10 px-2 py-0.5 font-medium text-done">
            matrix: {job.matrix.keys.join(' × ')}
          </span>
        )}
      </div>

      {job.if && (
        <Section title="Condition">
          <code className="block break-words rounded bg-surface-muted px-2 py-1 font-mono text-[11px] text-fg">
            {job.if}
          </code>
        </Section>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">
        {job.matrix && job.matrix.combinations.length > 0 && (
          <Section title="Matrix combinations" count={job.matrix.combinations.length}>
            <ul className="flex flex-col gap-1">
              {job.matrix.combinations.map((combo, i) => (
                <li
                  key={i}
                  className="rounded border border-border-subtle bg-surface-muted px-2 py-1 font-mono text-[11px] text-fg"
                >
                  {Object.entries(combo)
                    .map(([k, v]) => `${k}: ${v}`)
                    .join(' · ')}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {job.env.length > 0 && (
          <Section title="Environment" count={job.env.length}>
            <KeyValTable items={job.env} />
          </Section>
        )}

        {job.uses ? (
          <>
            <Section title="Reusable workflow">
              <code className="block break-words rounded bg-surface-muted px-2 py-1 font-mono text-[11px] text-fg">
                {job.uses}
              </code>
            </Section>
            {hasInputs && (
              <Section title="Inputs (with)" count={job.with.length}>
                <KeyValTable items={job.with} />
              </Section>
            )}
            {hasSecrets && (
              <Section title="Secrets">
                {job.secrets === 'inherit' ? (
                  <code className="font-mono text-[11px] text-fg">inherit</code>
                ) : (
                  <KeyValTable items={job.secrets ?? []} />
                )}
              </Section>
            )}
          </>
        ) : (
          <Section title="Steps" count={job.steps.length}>
            <ol className="flex flex-col gap-2">
              {job.steps.map((step, i) => (
                <StepCard key={i} step={step} index={i} />
              ))}
              {job.steps.length === 0 && (
                <li className="text-[12px] text-fg-muted">No steps defined.</li>
              )}
            </ol>
          </Section>
        )}

        {hasOutputs && (
          <Section title="Outputs" count={job.outputs.length}>
            <OutputList items={job.outputs} />
          </Section>
        )}
      </div>
    </aside>
  )
}
