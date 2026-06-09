import type { ReactNode } from 'react'
import type { InputDef, KeyVal, OutputDef } from '../types'

export function Section({
  title,
  count,
  children,
}: {
  title: string
  count?: number
  children: ReactNode
}) {
  return (
    <section className="border-b border-border-subtle px-4 py-3">
      <p className="mb-2 text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
        {title}
        {count != null && <span className="ml-1 text-fg-muted/70">({count})</span>}
      </p>
      {children}
    </section>
  )
}

/** code-styled inline value, with empty-string fallback */
function Value({ children }: { children: string }) {
  if (children === '') {
    return <span className="text-fg-muted/60 italic">(empty)</span>
  }
  return (
    <code className="break-all font-mono text-[11px] text-fg">{children}</code>
  )
}

export function KeyValTable({ items }: { items: KeyVal[] }) {
  return (
    <dl className="flex flex-col gap-1.5">
      {items.map((kv) => (
        <div key={kv.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
          <dt className="truncate font-mono text-[11px] font-medium text-accent" title={kv.key}>
            {kv.key}
          </dt>
          <dd className="min-w-0">
            <Value>{kv.value}</Value>
          </dd>
        </div>
      ))}
    </dl>
  )
}

export function InputList({ items }: { items: InputDef[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((inp) => (
        <li key={`${inp.source}:${inp.name}`} className="rounded-md border border-border-subtle px-2.5 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <code className="font-mono text-[11px] font-medium text-accent">{inp.name}</code>
            {inp.type && (
              <span className="rounded bg-surface-muted px-1.5 py-0.5 font-mono text-[10px] text-fg-muted">
                {inp.type}
              </span>
            )}
            {inp.required && (
              <span className="rounded bg-attention/10 px-1.5 py-0.5 text-[10px] font-medium text-attention">
                required
              </span>
            )}
            {inp.source && (
              <span className="ml-auto font-mono text-[10px] text-fg-muted/70">{inp.source}</span>
            )}
          </div>
          {inp.description && (
            <p className="mt-1 text-[11px] text-fg-muted">{inp.description}</p>
          )}
          {inp.default != null && (
            <p className="mt-1 text-[11px] text-fg-muted">
              default: <code className="font-mono text-fg">{inp.default || '(empty)'}</code>
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}

export function OutputList({ items }: { items: OutputDef[] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((out) => (
        <li key={out.name} className="rounded-md border border-border-subtle px-2.5 py-2">
          <code className="font-mono text-[11px] font-medium text-done">{out.name}</code>
          {out.description && (
            <p className="mt-1 text-[11px] text-fg-muted">{out.description}</p>
          )}
          {out.value != null && (
            <p className="mt-1 break-all">
              <span className="text-[11px] text-fg-muted">value: </span>
              <code className="font-mono text-[11px] text-fg">{out.value}</code>
            </p>
          )}
        </li>
      ))}
    </ul>
  )
}
