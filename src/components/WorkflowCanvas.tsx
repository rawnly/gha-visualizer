import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  Panel,
  ReactFlow,
  useEdgesState,
  useNodesInitialized,
  useNodesState,
  useReactFlow,
  type Node,
} from '@xyflow/react'
import type { Workflow } from '../types'
import { buildGraph, type FlowNode } from '../lib/layout'
import { JobNode } from './JobNode'
import { TriggerNode } from './TriggerNode'
import { SubflowNode } from './SubflowNode'
import { XwfNode } from './XwfNode'

const nodeTypes = { job: JobNode, trigger: TriggerNode, subflow: SubflowNode, xwf: XwfNode }

export type Selection =
  | { kind: 'job'; workflowId: string; jobId: string }
  | { kind: 'workflow' }
  | null

interface Props {
  workflow: Workflow
  workflows: Workflow[]
  onSelect: (selection: Selection) => void
  onOpenWorkflow: (workflowId: string) => void
}

export function WorkflowCanvas({ workflow, workflows, onSelect, onOpenWorkflow }: Props) {
  const [expanded, setExpanded] = useState<Set<string>>(new Set())
  const [showCriticalPath, setShowCriticalPath] = useState(false)
  const [simulatedEvent, setSimulatedEvent] = useState<string | null>(null)
  const { fitView } = useReactFlow()

  const toggleExpand = useCallback((jobId: string) => {
    setExpanded((prev) => {
      const next = new Set(prev)
      if (next.has(jobId)) next.delete(jobId)
      else next.add(jobId)
      return next
    })
  }, [])

  const graph = useMemo(
    () =>
      buildGraph(workflow, {
        workflows,
        expanded,
        showCriticalPath,
        simulatedEvent,
        onToggleExpand: toggleExpand,
        onOpenWorkflow,
      }),
    [workflow, workflows, expanded, showCriticalPath, simulatedEvent, toggleExpand, onOpenWorkflow],
  )

  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNode>(graph.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(graph.edges)

  // re-seed the canvas whenever the graph is rebuilt
  useEffect(() => {
    setNodes(graph.nodes)
    setEdges(graph.edges)
  }, [graph, setNodes, setEdges])

  // refit once all nodes are measured — covers both the initial render and
  // expand/collapse, which changes the graph footprint
  const nodesInitialized = useNodesInitialized()
  const mounted = useRef(false)
  useEffect(() => {
    if (!nodesInitialized) return
    const duration = mounted.current ? 200 : 0
    mounted.current = true
    fitView({ padding: 0.2, maxZoom: 1, duration })
  }, [nodesInitialized, expanded, fitView])

  const handleNodeClick = (_: unknown, node: Node) => {
    if (node.type === 'job') {
      // child nodes inside a subflow carry their own workflow id
      const data = node.data as { workflowId: string; job: { id: string } }
      onSelect({ kind: 'job', workflowId: data.workflowId, jobId: data.job.id })
    } else if (node.type === 'subflow') {
      const data = node.data as { workflowId: string; job: { id: string } }
      onSelect({ kind: 'job', workflowId: data.workflowId, jobId: data.job.id })
    } else if (node.type === 'trigger') {
      onSelect({ kind: 'workflow' })
    } else if (node.type === 'xwf') {
      const data = node.data as { workflow: Workflow }
      onOpenWorkflow(data.workflow.id)
    } else {
      onSelect(null)
    }
  }

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={nodeTypes}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      onNodeClick={handleNodeClick}
      onPaneClick={() => onSelect(null)}
      fitView
      fitViewOptions={{ padding: 0.2, maxZoom: 1 }}
      minZoom={0.2}
      maxZoom={2}
      proOptions={{ hideAttribution: true }}
    >
      <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#d8dee4" />
      <Controls showInteractive={false} />

      <Panel position="top-left">
        <div className="flex items-center gap-2 rounded-md border border-border-subtle bg-surface px-2 py-1.5 shadow-sm">
          <button
            onClick={() => setShowCriticalPath((v) => !v)}
            className={`rounded px-2 py-1 text-[11px] font-medium ${
              showCriticalPath
                ? 'bg-attention/15 text-attention'
                : 'text-fg-muted hover:bg-surface-muted hover:text-fg'
            }`}
            title="Highlight the longest dependency chain"
          >
            Critical path
          </button>

          {workflow.triggers.length > 0 && (
            <>
              <span className="h-4 w-px bg-border-subtle" />
              <label className="flex items-center gap-1.5 text-[11px] text-fg-muted">
                Simulate
                <select
                  value={simulatedEvent ?? ''}
                  onChange={(e) => setSimulatedEvent(e.target.value || null)}
                  className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 font-mono text-[11px] text-fg"
                >
                  <option value="">— event —</option>
                  {workflow.triggers.map((t) => (
                    <option key={t.event} value={t.event}>
                      {t.event}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          <span className="h-4 w-px bg-border-subtle" />
          <span className="text-[11px] text-fg-muted" title="Minimum sequential stages · jobs that can run at the same time">
            {graph.stats.criticalLength} stage{graph.stats.criticalLength === 1 ? '' : 's'} · max{' '}
            {graph.stats.maxParallelism} parallel
          </span>
        </div>
      </Panel>
    </ReactFlow>
  )
}
