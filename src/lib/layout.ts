import type { Edge, Node } from '@xyflow/react'
import type { Workflow, WorkflowJob } from '../types'
import {
  computeCriticalPath,
  computeRunStates,
  findCrossWorkflowLinks,
  resolveReusableTarget,
  type RunState,
} from './analysis'

export const NODE_W = 280
export const NODE_H = 78
const GAP_X = 120
const GAP_Y = 26

/* matrix fan-out sizing (must match JobNode rendering) */
export const MATRIX_MAX_ROWS = 8
const MATRIX_ROW_H = 20
const MATRIX_HEADER_H = 17
const MATRIX_MORE_H = 18

/* embedded sub-workflow sizing */
const SUB_W = 220
const SUB_H = 64
const SUB_GAP_X = 56
const SUB_GAP_Y = 14
const SUBFLOW_PAD_X = 14
const SUBFLOW_HEADER_H = 44
const SUBFLOW_PAD_B = 14

/* cross-workflow reference nodes */
const XWF_W = 240
const XWF_H = 64

export type JobNodeData = {
  job: WorkflowJob
  workflowId: string
  missingNeeds: string[]
  /** render at sub-workflow size inside an expanded subflow */
  compact?: boolean
  runState?: RunState
  onCriticalPath?: boolean
  /** 'matrix' when the node can fan out, set when a toggle should be shown */
  expandable?: 'matrix' | 'reusable'
  expanded?: boolean
  onToggleExpand?: (jobId: string) => void
}

export type TriggerNodeData = {
  workflow: Workflow
  simulatedEvent?: string | null
}

export type SubflowNodeData = {
  job: WorkflowJob
  target: Workflow
  workflowId: string
  width: number
  height: number
  runState?: RunState
  onCriticalPath?: boolean
  onToggleExpand?: (jobId: string) => void
  onOpenWorkflow?: (workflowId: string) => void
}

export type XwfNodeData = {
  workflow: Workflow
  direction: 'upstream' | 'downstream'
  onOpenWorkflow?: (workflowId: string) => void
}

export type FlowNode =
  | Node<JobNodeData, 'job'>
  | Node<TriggerNodeData, 'trigger'>
  | Node<SubflowNodeData, 'subflow'>
  | Node<XwfNodeData, 'xwf'>

export interface GraphContext {
  /** all loaded workflows, for reusable-workflow + workflow_run resolution */
  workflows: Workflow[]
  /** ids of jobs whose matrix / sub-workflow is expanded */
  expanded: Set<string>
  showCriticalPath: boolean
  /** trigger event to simulate, greying out skipped jobs */
  simulatedEvent: string | null
  onToggleExpand?: (jobId: string) => void
  onOpenWorkflow?: (workflowId: string) => void
}

export interface GraphStats {
  /** number of sequential stages on the longest `needs` chain */
  criticalLength: number
  maxParallelism: number
}

/**
 * Assign each job a layer using longest-path layering over the `needs` DAG,
 * which reproduces GitHub's left-to-right dependency columns.
 */
function computeLayers(jobs: WorkflowJob[]): Map<string, number> {
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const memo = new Map<string, number>()
  const visiting = new Set<string>()

  const layerOf = (id: string): number => {
    if (memo.has(id)) return memo.get(id)!
    if (visiting.has(id)) return 0 // break dependency cycles defensively
    visiting.add(id)
    const job = byId.get(id)
    const deps = (job?.needs ?? []).filter((n) => byId.has(n))
    const layer = deps.length ? Math.max(...deps.map(layerOf)) + 1 : 0
    visiting.delete(id)
    memo.set(id, layer)
    return layer
  }

  jobs.forEach((j) => layerOf(j.id))
  return memo
}

function matrixExtraHeight(job: WorkflowJob): number {
  const combos = job.matrix?.combinations.length ?? 0
  if (combos === 0) return 0
  const rows = Math.min(combos, MATRIX_MAX_ROWS)
  const more = combos > MATRIX_MAX_ROWS ? MATRIX_MORE_H : 0
  return MATRIX_HEADER_H + rows * MATRIX_ROW_H + more
}

interface SubflowLayout {
  width: number
  height: number
  nodes: FlowNode[]
  edges: Edge[]
}

/** Lay out a reusable workflow's jobs as children of an expanded subflow node. */
function buildSubflow(parentJob: WorkflowJob, target: Workflow): SubflowLayout {
  const jobs = target.jobs
  const layers = computeLayers(jobs)
  const byId = new Map(jobs.map((j) => [j.id, j]))

  const columns = new Map<number, WorkflowJob[]>()
  jobs.forEach((job) => {
    const l = layers.get(job.id) ?? 0
    if (!columns.has(l)) columns.set(l, [])
    columns.get(l)!.push(job)
  })

  const maxLayer = Math.max(0, ...columns.keys())
  const tallest = Math.max(1, ...[...columns.values()].map((c) => c.length))
  const innerHeight = tallest * (SUB_H + SUB_GAP_Y) - SUB_GAP_Y
  const width = SUBFLOW_PAD_X * 2 + (maxLayer + 1) * SUB_W + maxLayer * SUB_GAP_X
  const height = SUBFLOW_HEADER_H + innerHeight + SUBFLOW_PAD_B

  const nodes: FlowNode[] = []
  const edges: Edge[] = []
  const childId = (id: string) => `${parentJob.id}::${id}`

  for (let layer = 0; layer <= maxLayer; layer++) {
    const col = columns.get(layer) ?? []
    const colHeight = col.length * (SUB_H + SUB_GAP_Y) - SUB_GAP_Y
    const offsetY = SUBFLOW_HEADER_H + (innerHeight - colHeight) / 2
    col.forEach((job, i) => {
      nodes.push({
        id: childId(job.id),
        type: 'job',
        parentId: parentJob.id,
        extent: 'parent',
        draggable: false,
        position: {
          x: SUBFLOW_PAD_X + layer * (SUB_W + SUB_GAP_X),
          y: offsetY + i * (SUB_H + SUB_GAP_Y),
        },
        data: {
          job,
          workflowId: target.id,
          missingNeeds: job.needs.filter((n) => !byId.has(n)),
          compact: true,
        },
      })
      job.needs
        .filter((n) => byId.has(n))
        .forEach((dep) => {
          edges.push({
            id: `${childId(dep)}->${childId(job.id)}`,
            source: childId(dep),
            target: childId(job.id),
            type: 'smoothstep',
            zIndex: 1,
          })
        })
    })
  }

  return { width, height, nodes, edges }
}

/** one positioned item in a layout column */
interface ColumnItem {
  node: FlowNode
  width: number
  height: number
}

export function buildGraph(
  workflow: Workflow,
  ctx: GraphContext,
): { nodes: FlowNode[]; edges: Edge[]; stats: GraphStats } {
  const jobs = workflow.jobs
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const layers = computeLayers(jobs)
  const critical = computeCriticalPath(jobs)
  const criticalJobs = new Set(critical.jobIds)
  const runStates = computeRunStates(jobs, ctx.simulatedEvent)
  const links = findCrossWorkflowLinks(workflow, ctx.workflows)

  const subEdges: Edge[] = []
  const childNodes: FlowNode[] = []

  /* group jobs by layer, preserving declaration order within a layer */
  const jobColumns = new Map<number, WorkflowJob[]>()
  jobs.forEach((job) => {
    const l = layers.get(job.id) ?? 0
    if (!jobColumns.has(l)) jobColumns.set(l, [])
    jobColumns.get(l)!.push(job)
  })
  const maxLayer = jobColumns.size ? Math.max(...jobColumns.keys()) : -1

  const makeJobItem = (job: WorkflowJob): ColumnItem => {
    const runState = runStates.get(job.id)
    const onCriticalPath = ctx.showCriticalPath && criticalJobs.has(job.id)
    const reusableTarget = resolveReusableTarget(job.uses, ctx.workflows, workflow)
    const expanded = ctx.expanded.has(job.id)

    if (reusableTarget && expanded) {
      const sub = buildSubflow(job, reusableTarget)
      childNodes.push(...sub.nodes)
      subEdges.push(...sub.edges)
      const node: FlowNode = {
        id: job.id,
        type: 'subflow',
        position: { x: 0, y: 0 },
        data: {
          job,
          target: reusableTarget,
          workflowId: workflow.id,
          width: sub.width,
          height: sub.height,
          runState,
          onCriticalPath,
          onToggleExpand: ctx.onToggleExpand,
          onOpenWorkflow: ctx.onOpenWorkflow,
        },
      }
      return { node, width: sub.width, height: sub.height }
    }

    const canFanOut = (job.matrix?.combinations.length ?? 0) > 0
    const matrixExpanded = canFanOut && expanded
    const height = NODE_H + (matrixExpanded ? matrixExtraHeight(job) : 0)
    const node: FlowNode = {
      id: job.id,
      type: 'job',
      position: { x: 0, y: 0 },
      data: {
        job,
        workflowId: workflow.id,
        missingNeeds: job.needs.filter((n) => !byId.has(n)),
        runState,
        onCriticalPath,
        expandable: reusableTarget ? 'reusable' : canFanOut ? 'matrix' : undefined,
        expanded: matrixExpanded,
        onToggleExpand: ctx.onToggleExpand,
      },
    }
    return { node, width: NODE_W, height }
  }

  /* assemble columns: [upstream] [trigger] [job layers…] [downstream] */
  const columns: ColumnItem[][] = []

  if (links.upstream.length > 0) {
    columns.push(
      links.upstream.map((w) => ({
        node: {
          id: `__xwf_up_${w.id}`,
          type: 'xwf',
          position: { x: 0, y: 0 },
          data: { workflow: w, direction: 'upstream', onOpenWorkflow: ctx.onOpenWorkflow },
        },
        width: XWF_W,
        height: XWF_H,
      })),
    )
  }

  const hasTrigger = workflow.triggers.length > 0
  if (hasTrigger) {
    columns.push([
      {
        node: {
          id: '__trigger__',
          type: 'trigger',
          position: { x: 0, y: 0 },
          data: { workflow, simulatedEvent: ctx.simulatedEvent },
          draggable: true,
        },
        width: NODE_W,
        height: NODE_H,
      },
    ])
  }

  for (let layer = 0; layer <= maxLayer; layer++) {
    const col = jobColumns.get(layer) ?? []
    if (col.length) columns.push(col.map(makeJobItem))
  }

  if (links.downstream.length > 0) {
    columns.push(
      links.downstream.map((w) => ({
        node: {
          id: `__xwf_down_${w.id}`,
          type: 'xwf',
          position: { x: 0, y: 0 },
          data: { workflow: w, direction: 'downstream', onOpenWorkflow: ctx.onOpenWorkflow },
        },
        width: XWF_W,
        height: XWF_H,
      })),
    )
  }

  /* position: cumulative x by column max width, items centred vertically */
  const stackHeight = (col: ColumnItem[]) =>
    col.reduce((sum, item) => sum + item.height, 0) + (col.length - 1) * GAP_Y
  const canvasHeight = Math.max(NODE_H, ...columns.map(stackHeight))

  let x = 0
  for (const col of columns) {
    let y = (canvasHeight - stackHeight(col)) / 2
    for (const item of col) {
      item.node.position = { x, y }
      // known dimensions let React Flow fit the view before measuring the DOM
      item.node.initialWidth = item.width
      item.node.initialHeight = item.height
      y += item.height + GAP_Y
    }
    x += Math.max(...col.map((i) => i.width)) + GAP_X
  }

  /* edges -------------------------------------------------------------- */
  const edges: Edge[] = []
  const edgeClass = (targetJob: WorkflowJob, edgeId: string): string => {
    const classes: string[] = []
    if (targetJob.if) classes.push('conditional')
    if (ctx.showCriticalPath && critical.edgeIds.has(edgeId)) classes.push('critical')
    if (runStates.get(targetJob.id) === 'skip') classes.push('skipped')
    return classes.join(' ')
  }

  for (const job of jobs) {
    job.needs
      .filter((n) => byId.has(n))
      .forEach((dep) => {
        const id = `${dep}->${job.id}`
        edges.push({
          id,
          source: dep,
          target: job.id,
          type: 'smoothstep',
          className: edgeClass(job, id) || undefined,
        })
      })
    if (hasTrigger && (layers.get(job.id) ?? 0) === 0) {
      const id = `__trigger__->${job.id}`
      edges.push({
        id,
        source: '__trigger__',
        target: job.id,
        type: 'smoothstep',
        animated: true,
        className: edgeClass(job, id) || undefined,
      })
    }
  }

  for (const w of links.upstream) {
    edges.push({
      id: `__xwf_up_${w.id}->__trigger__`,
      source: `__xwf_up_${w.id}`,
      target: '__trigger__',
      type: 'smoothstep',
      animated: true,
      className: 'cross-workflow',
    })
  }
  if (links.downstream.length > 0) {
    const needed = new Set(jobs.flatMap((j) => j.needs))
    const terminals = jobs.filter((j) => !needed.has(j.id))
    for (const w of links.downstream) {
      for (const t of terminals) {
        edges.push({
          id: `${t.id}->__xwf_down_${w.id}`,
          source: t.id,
          target: `__xwf_down_${w.id}`,
          type: 'smoothstep',
          animated: true,
          className: 'cross-workflow',
        })
      }
    }
  }

  const nodes = [...columns.flat().map((i) => i.node), ...childNodes]
  return {
    nodes,
    edges: [...edges, ...subEdges],
    stats: {
      criticalLength: critical.jobIds.length,
      maxParallelism: critical.maxParallelism,
    },
  }
}
