import type { Workflow, WorkflowJob } from '../types'

/* Critical path ----------------------------------------------------------- */

export interface CriticalPath {
  /** job ids on the longest `needs` chain, in execution order */
  jobIds: string[]
  /** edge ids (`dep->job`) along that chain */
  edgeIds: Set<string>
  /** largest number of jobs sharing a dependency layer */
  maxParallelism: number
}

/**
 * Longest chain through the `needs` DAG — with no duration data every job
 * counts as one stage, so this is the minimum number of sequential stages.
 */
export function computeCriticalPath(jobs: WorkflowJob[]): CriticalPath {
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const depth = new Map<string, number>()
  const prev = new Map<string, string | null>()
  const visiting = new Set<string>()

  const depthOf = (id: string): number => {
    if (depth.has(id)) return depth.get(id)!
    if (visiting.has(id)) return 0 // defensive: cycles
    visiting.add(id)
    const deps = (byId.get(id)?.needs ?? []).filter((n) => byId.has(n))
    let best = 0
    let bestDep: string | null = null
    for (const dep of deps) {
      const d = depthOf(dep) + 1
      if (d > best) {
        best = d
        bestDep = dep
      }
    }
    visiting.delete(id)
    depth.set(id, best)
    prev.set(id, bestDep)
    return best
  }

  let endId: string | null = null
  let maxDepth = -1
  for (const job of jobs) {
    const d = depthOf(job.id)
    if (d > maxDepth) {
      maxDepth = d
      endId = job.id
    }
  }

  const jobIds: string[] = []
  for (let id = endId; id != null; id = prev.get(id) ?? null) jobIds.unshift(id)

  const edgeIds = new Set<string>()
  for (let i = 1; i < jobIds.length; i++) {
    edgeIds.add(`${jobIds[i - 1]}->${jobIds[i]}`)
  }

  const perLayer = new Map<number, number>()
  for (const job of jobs) {
    const d = depth.get(job.id) ?? 0
    perLayer.set(d, (perLayer.get(d) ?? 0) + 1)
  }
  const maxParallelism = Math.max(1, ...perLayer.values())

  return { jobIds, edgeIds, maxParallelism }
}

/* `if:` simulation --------------------------------------------------------- */

export type RunState = 'run' | 'skip' | 'unknown'

type Tri = boolean | 'unknown'

const not = (v: Tri): Tri => (v === 'unknown' ? 'unknown' : !v)
const and = (a: Tri, b: Tri): Tri =>
  a === false || b === false ? false : a === true && b === true ? true : 'unknown'
const or = (a: Tri, b: Tri): Tri =>
  a === true || b === true ? true : a === false && b === false ? false : 'unknown'

/** Split an expression on `&&`, `||`, `!`, `(`, `)` — quotes respected. */
function tokenize(expr: string): string[] {
  const tokens: string[] = []
  let buf = ''
  let quote: string | null = null
  const flush = () => {
    const t = buf.trim()
    if (t) tokens.push(t)
    buf = ''
  }
  for (let i = 0; i < expr.length; i++) {
    const ch = expr[i]
    if (quote) {
      buf += ch
      if (ch === quote) quote = null
      continue
    }
    if (ch === "'" || ch === '"') {
      quote = ch
      buf += ch
    } else if (ch === '&' && expr[i + 1] === '&') {
      flush()
      tokens.push('&&')
      i++
    } else if (ch === '|' && expr[i + 1] === '|') {
      flush()
      tokens.push('||')
      i++
    } else if (ch === '(' || ch === ')') {
      // `!` and `(`/`)` are operators only when they delimit sub-expressions;
      // a `(` directly after an identifier is a function call — keep it in the atom
      if (ch === '(' && /[\w.-]$/.test(buf)) {
        // consume the whole call as part of the atom
        let depth2 = 1
        buf += ch
        while (i + 1 < expr.length && depth2 > 0) {
          i++
          const c = expr[i]
          buf += c
          if (c === '(') depth2++
          else if (c === ')') depth2--
        }
      } else {
        flush()
        tokens.push(ch)
      }
    } else if (ch === '!' && expr[i + 1] !== '=') {
      flush()
      tokens.push('!')
    } else {
      buf += ch
    }
  }
  flush()
  return tokens
}

/** Evaluate a single comparison/atom against the simulated event name. */
function evalAtom(atom: string, event: string): Tri {
  const a = atom.trim()
  if (a === 'always()') return true
  if (a === 'cancelled()' || a === 'failure()') return false
  if (a === 'success()') return true
  const cmp = a.match(
    /^github\.event_name\s*(==|!=)\s*['"]([^'"]+)['"]$/,
  ) ?? a.match(/^['"]([^'"]+)['"]\s*(==|!=)\s*github\.event_name$/)
  if (cmp) {
    const [op, value] =
      cmp.length === 3 && (cmp[1] === '==' || cmp[1] === '!=')
        ? [cmp[1], cmp[2]]
        : [cmp[2], cmp[1]]
    return op === '==' ? event === value : event !== value
  }
  if (a === 'github.event_name') return 'unknown'
  return 'unknown'
}

/**
 * Tri-state evaluation of an `if:` expression for a simulated trigger event.
 * Only `github.event_name` comparisons and status functions are decidable;
 * anything else (refs, inputs, outputs…) evaluates to `unknown`.
 */
export function evalIfExpression(rawExpr: string, event: string): Tri {
  const expr = rawExpr.replace(/\$\{\{/g, '').replace(/\}\}/g, '').trim()
  const tokens = tokenize(expr)
  let pos = 0

  const parseOr = (): Tri => {
    let left = parseAnd()
    while (tokens[pos] === '||') {
      pos++
      left = or(left, parseAnd())
    }
    return left
  }
  const parseAnd = (): Tri => {
    let left = parseUnary()
    while (tokens[pos] === '&&') {
      pos++
      left = and(left, parseUnary())
    }
    return left
  }
  const parseUnary = (): Tri => {
    if (tokens[pos] === '!') {
      pos++
      return not(parseUnary())
    }
    if (tokens[pos] === '(') {
      pos++
      const v = parseOr()
      if (tokens[pos] === ')') pos++
      return v
    }
    const atom = tokens[pos]
    pos++
    if (atom == null) return 'unknown'
    return evalAtom(atom, event)
  }

  try {
    const result = parseOr()
    return pos === tokens.length ? result : 'unknown'
  } catch {
    return 'unknown'
  }
}

/**
 * Decide, per job, whether it would run for the simulated event. A job skips
 * when its own `if:` is false for the event, or transitively when any of its
 * dependencies skip (unless it uses `always()`).
 */
export function computeRunStates(
  jobs: WorkflowJob[],
  event: string | null,
): Map<string, RunState> {
  const states = new Map<string, RunState>()
  if (!event) return states
  const byId = new Map(jobs.map((j) => [j.id, j]))
  const visiting = new Set<string>()

  const stateOf = (id: string): RunState => {
    if (states.has(id)) return states.get(id)!
    if (visiting.has(id)) return 'unknown'
    visiting.add(id)
    const job = byId.get(id)
    let state: RunState = 'run'
    if (job?.if) {
      const own = evalIfExpression(job.if, event)
      state = own === true ? 'run' : own === false ? 'skip' : 'unknown'
    }
    const ignoresDeps = job?.if?.includes('always()') ?? false
    if (state !== 'skip' && !ignoresDeps) {
      for (const dep of (job?.needs ?? []).filter((n) => byId.has(n))) {
        const depState = stateOf(dep)
        if (depState === 'skip') {
          state = 'skip'
          break
        }
        if (depState === 'unknown' && state === 'run') state = 'unknown'
      }
    }
    visiting.delete(id)
    states.set(id, state)
    return state
  }

  jobs.forEach((j) => stateOf(j.id))
  return states
}

/* Cross-workflow links ----------------------------------------------------- */

/**
 * Resolve a job-level `uses:` reference to a loaded workflow file by matching
 * the file basename (`./.github/workflows/x.yml`, `owner/repo/.github/workflows/x.yml@ref`).
 */
export function resolveReusableTarget(
  uses: string | undefined,
  workflows: Workflow[],
  self: Workflow,
): Workflow | null {
  if (!uses) return null
  const path = uses.split('@')[0]
  const base = path.split('/').pop()
  if (!base || !/\.ya?ml$/i.test(base)) return null
  return (
    workflows.find((w) => w.id !== self.id && w.fileName === base) ?? null
  )
}

export interface CrossWorkflowLinks {
  /** loaded workflows whose completion triggers this one (`workflow_run`) */
  upstream: Workflow[]
  /** loaded workflows that this one triggers on completion */
  downstream: Workflow[]
}

export function findCrossWorkflowLinks(
  active: Workflow,
  workflows: Workflow[],
): CrossWorkflowLinks {
  const others = workflows.filter((w) => w.id !== active.id && !w.error)
  const upstreamNames = new Set(
    active.triggers.flatMap((t) => (t.event === 'workflow_run' ? (t.workflows ?? []) : [])),
  )
  const upstream = others.filter((w) => upstreamNames.has(w.name))
  const downstream = others.filter((w) =>
    w.triggers.some(
      (t) => t.event === 'workflow_run' && (t.workflows ?? []).includes(active.name),
    ),
  )
  return { upstream, downstream }
}
