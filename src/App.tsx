import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import type { Workflow } from './types'
import { parseWorkflow } from './lib/parseWorkflow'
import { SAMPLE_NOTIFY, SAMPLE_REUSABLE_DEPLOY, SAMPLE_WORKFLOW } from './lib/sample'
import { WorkflowCanvas, type Selection } from './components/WorkflowCanvas'
import { JobDetailPanel } from './components/JobDetailPanel'
import { WorkflowDetailPanel } from './components/WorkflowDetailPanel'

const YAML_RE = /\.ya?ml$/i

const sampleWorkflows = () => [
  parseWorkflow('ci-cd.yml', SAMPLE_WORKFLOW),
  parseWorkflow('reusable-deploy.yml', SAMPLE_REUSABLE_DEPLOY),
  parseWorkflow('notify.yml', SAMPLE_NOTIFY),
]

function App() {
  // seed with the samples so the canvas is never empty
  const [workflows, setWorkflows] = useState<Workflow[]>(sampleWorkflows)
  const [activeId, setActiveId] = useState<string | null>('ci-cd.yml')
  const [selection, setSelection] = useState<Selection>(null)
  const [panelWidth, setPanelWidth] = useState(() =>
    Math.round(window.innerWidth * 0.3),
  )
  const [dragging, setDragging] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)

  const addWorkflows = useCallback((incoming: Workflow[]) => {
    if (incoming.length === 0) return
    setWorkflows((prev) => {
      const map = new Map(prev.map((w) => [w.id, w]))
      incoming.forEach((w) => map.set(w.id, w))
      return [...map.values()]
    })
    setActiveId(incoming[0].id)
  }, [])

  const readFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = Array.from(files).filter((f) => YAML_RE.test(f.name))
      const parsed = await Promise.all(
        list.map(async (f) => parseWorkflow(f.name, await f.text())),
      )
      addWorkflows(parsed)
    },
    [addWorkflows],
  )

  const loadSample = useCallback(() => {
    addWorkflows(sampleWorkflows())
  }, [addWorkflows])

  // window-level drag & drop
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types.includes('Files')) return
      e.preventDefault()
      dragDepth.current += 1
      setDragging(true)
    }
    const onDragOver = (e: DragEvent) => {
      if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
    }
    const onDragLeave = (e: DragEvent) => {
      e.preventDefault()
      dragDepth.current -= 1
      if (dragDepth.current <= 0) setDragging(false)
    }
    const onDrop = (e: DragEvent) => {
      e.preventDefault()
      dragDepth.current = 0
      setDragging(false)
      if (e.dataTransfer?.files?.length) void readFiles(e.dataTransfer.files)
    }
    window.addEventListener('dragenter', onDragEnter)
    window.addEventListener('dragover', onDragOver)
    window.addEventListener('dragleave', onDragLeave)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragenter', onDragEnter)
      window.removeEventListener('dragover', onDragOver)
      window.removeEventListener('dragleave', onDragLeave)
      window.removeEventListener('drop', onDrop)
    }
  }, [readFiles])

  const activeWorkflow = useMemo(
    () => workflows.find((w) => w.id === activeId) ?? null,
    [workflows, activeId],
  )

  // the selected job may live in another loaded file (expanded reusable workflow)
  const selectedJob = useMemo(() => {
    if (selection?.kind !== 'job') return null
    const wf = workflows.find((w) => w.id === selection.workflowId)
    return wf?.jobs.find((j) => j.id === selection.jobId) ?? null
  }, [workflows, selection])

  const openWorkflow = useCallback((id: string) => {
    setActiveId(id)
    setSelection(null)
  }, [])

  const removeWorkflow = (id: string) => {
    setWorkflows((prev) => {
      const next = prev.filter((w) => w.id !== id)
      if (id === activeId) setActiveId(next[0]?.id ?? null)
      return next
    })
  }

  return (
    <div className="flex h-full flex-col bg-canvas text-fg">
      {/* Header */}
      <header className="z-10 flex items-center gap-3 border-b border-border-subtle bg-surface px-4 py-2.5">
        <div className="flex items-center gap-2">
          <svg viewBox="0 0 16 16" width="22" height="22" fill="var(--color-fg)" aria-hidden="true">
            <path d="M8 0a8 8 0 0 0-2.5 15.6c.4.07.55-.17.55-.38v-1.34c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.18-.89-1.18-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.23 1.87.87 2.33.67.07-.52.28-.87.5-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.83-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.03 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.52.56.83 1.28.83 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.45.55.38A8 8 0 0 0 8 0Z" />
          </svg>
          <h1 className="text-sm font-semibold">Actions Visualizer</h1>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={loadSample}
            className="rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-[12px] font-medium text-fg hover:bg-surface-muted"
          >
            Load sample
          </button>
          <button
            onClick={() => fileInputRef.current?.click()}
            className="rounded-md bg-success px-2.5 py-1.5 text-[12px] font-medium text-white hover:opacity-90"
          >
            Add workflow files
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".yml,.yaml"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void readFiles(e.target.files)
              e.target.value = ''
            }}
          />
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Sidebar */}
        <nav className="flex w-60 shrink-0 flex-col border-r border-border-subtle bg-surface">
          <p className="px-4 py-2.5 text-[10px] font-semibold uppercase tracking-wide text-fg-muted">
            Workflows ({workflows.length})
          </p>
          <ul className="min-h-0 flex-1 overflow-y-auto px-2 pb-2">
            {workflows.map((w) => {
              const active = w.id === activeId
              return (
                <li key={w.id}>
                  <button
                    onClick={() => {
                      setActiveId(w.id)
                      setSelection(null)
                    }}
                    className={`group flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left ${
                      active ? 'bg-accent/10' : 'hover:bg-surface-muted'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                        w.error ? 'bg-attention' : 'bg-success'
                      }`}
                    />
                    <span className="min-w-0 flex-1">
                      <span
                        className={`block truncate text-[12px] font-medium ${
                          active ? 'text-accent' : 'text-fg'
                        }`}
                        title={w.name}
                      >
                        {w.name}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-fg-muted">
                        {w.fileName} · {w.jobs.length} jobs
                      </span>
                    </span>
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation()
                        removeWorkflow(w.id)
                      }}
                      className="shrink-0 rounded p-0.5 text-fg-muted opacity-0 hover:bg-border-subtle group-hover:opacity-100"
                      aria-label={`Remove ${w.fileName}`}
                    >
                      <svg viewBox="0 0 16 16" width="13" height="13" fill="currentColor">
                        <path d="M3.7 3.7a1 1 0 0 1 1.4 0L8 6.6l2.9-2.9a1 1 0 1 1 1.4 1.4L9.4 8l2.9 2.9a1 1 0 0 1-1.4 1.4L8 9.4l-2.9 2.9a1 1 0 0 1-1.4-1.4L6.6 8 3.7 5.1a1 1 0 0 1 0-1.4Z" />
                      </svg>
                    </span>
                  </button>
                </li>
              )
            })}
            {workflows.length === 0 && (
              <li className="px-2.5 py-2 text-[12px] text-fg-muted">
                No workflows loaded.
              </li>
            )}
          </ul>
        </nav>

        {/* Canvas + detail */}
        <main className="relative flex min-w-0 flex-1">
          {activeWorkflow ? (
            activeWorkflow.error ? (
              <div className="flex flex-1 items-center justify-center p-8">
                <div className="max-w-md rounded-md border border-attention/40 bg-attention/5 p-5 text-center">
                  <p className="text-sm font-semibold text-attention">
                    Could not parse {activeWorkflow.fileName}
                  </p>
                  <p className="mt-2 font-mono text-[12px] text-fg-muted">
                    {activeWorkflow.error}
                  </p>
                </div>
              </div>
            ) : (
              <div className="min-w-0 flex-1">
                <ReactFlowProvider key={activeWorkflow.id}>
                  <WorkflowCanvas
                    workflow={activeWorkflow}
                    workflows={workflows}
                    onSelect={setSelection}
                    onOpenWorkflow={openWorkflow}
                  />
                </ReactFlowProvider>
              </div>
            )
          ) : (
            <EmptyState onBrowse={() => fileInputRef.current?.click()} onSample={loadSample} />
          )}

          {selectedJob && (
            <JobDetailPanel
              job={selectedJob}
              width={panelWidth}
              onWidthChange={setPanelWidth}
              onClose={() => setSelection(null)}
            />
          )}

          {selection?.kind === 'workflow' && activeWorkflow && !activeWorkflow.error && (
            <WorkflowDetailPanel
              workflow={activeWorkflow}
              width={panelWidth}
              onWidthChange={setPanelWidth}
              onClose={() => setSelection(null)}
            />
          )}
        </main>
      </div>

      {/* Global drop overlay */}
      {dragging && (
        <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center bg-accent/10 backdrop-blur-sm">
          <div className="rounded-xl border-2 border-dashed border-accent bg-surface/90 px-10 py-8 text-center shadow-lg">
            <p className="text-base font-semibold text-accent">Drop workflow files</p>
            <p className="mt-1 text-[12px] text-fg-muted">.yml / .yaml accepted</p>
          </div>
        </div>
      )}
    </div>
  )
}

function EmptyState({
  onBrowse,
  onSample,
}: {
  onBrowse: () => void
  onSample: () => void
}) {
  return (
    <div className="flex flex-1 items-center justify-center p-8">
      <div
        onClick={onBrowse}
        className="flex max-w-md cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-border-strong bg-surface px-10 py-12 text-center hover:border-accent"
      >
        <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="var(--color-fg-muted)" strokeWidth="1.5">
          <path d="M12 16V4m0 0L8 8m4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" strokeLinecap="round" />
        </svg>
        <p className="mt-3 text-sm font-semibold text-fg">
          Drag & drop GitHub Actions workflows
        </p>
        <p className="mt-1 text-[12px] text-fg-muted">
          or click to browse · .yml / .yaml
        </p>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onSample()
          }}
          className="mt-4 rounded-md border border-border-subtle px-3 py-1.5 text-[12px] font-medium text-accent hover:bg-surface-muted"
        >
          Load a sample workflow
        </button>
      </div>
    </div>
  )
}

export default App
