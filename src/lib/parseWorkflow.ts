import yaml from 'js-yaml'
import type {
  InputDef,
  KeyVal,
  MatrixSpec,
  OutputDef,
  TriggerEvent,
  Workflow,
  WorkflowJob,
  WorkflowStep,
} from '../types'

function toArray(value: unknown): string[] {
  if (value == null) return []
  if (Array.isArray(value)) return value.map(String)
  return [String(value)]
}

/** Normalise a YAML mapping into key/value pairs (values stringified). */
function toKeyVals(value: unknown): KeyVal[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>).map(([key, v]) => ({
    key,
    value: stringifyValue(v),
  }))
}

function stringifyValue(v: unknown): string {
  if (v == null) return ''
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  // multiline / nested values -> compact YAML
  return yaml.dump(v).trim()
}

function summariseEventDetail(event: string, config: unknown): string | undefined {
  if (config == null || typeof config !== 'object') return undefined
  const cfg = config as Record<string, unknown>
  const parts: string[] = []
  if (cfg.branches) parts.push(`branches: ${toArray(cfg.branches).join(', ')}`)
  if (cfg.tags) parts.push(`tags: ${toArray(cfg.tags).join(', ')}`)
  if (cfg.paths) parts.push(`paths: ${toArray(cfg.paths).join(', ')}`)
  if (cfg.types) parts.push(`types: ${toArray(cfg.types).join(', ')}`)
  if (event === 'schedule' && Array.isArray(cfg.cron)) {
    parts.push(toArray(cfg.cron).join(', '))
  } else if (Array.isArray(config)) {
    const crons = config
      .map((c) => (c && typeof c === 'object' ? (c as Record<string, unknown>).cron : undefined))
      .filter(Boolean)
    if (crons.length) parts.push(crons.join(', '))
  }
  return parts.length ? parts.join(' · ') : undefined
}

function parseTriggers(on: unknown): TriggerEvent[] {
  if (on == null) return []
  if (typeof on === 'string') return [{ event: on }]
  if (Array.isArray(on)) return on.map((e) => ({ event: String(e) }))
  if (typeof on === 'object') {
    return Object.entries(on as Record<string, unknown>).map(([event, config]) => {
      const trigger: TriggerEvent = {
        event,
        detail: summariseEventDetail(event, config),
      }
      if (event === 'workflow_run' && config && typeof config === 'object') {
        const list = toArray((config as Record<string, unknown>).workflows)
        if (list.length) trigger.workflows = list
      }
      return trigger
    })
  }
  return []
}

function parseInputs(on: unknown): InputDef[] {
  if (!on || typeof on !== 'object' || Array.isArray(on)) return []
  const result: InputDef[] = []
  for (const source of ['workflow_call', 'workflow_dispatch']) {
    const cfg = (on as Record<string, unknown>)[source]
    const inputs =
      cfg && typeof cfg === 'object'
        ? (cfg as Record<string, unknown>).inputs
        : undefined
    if (!inputs || typeof inputs !== 'object') continue
    for (const [name, raw] of Object.entries(inputs as Record<string, unknown>)) {
      const def = (raw ?? {}) as Record<string, unknown>
      result.push({
        name,
        source,
        description: def.description ? String(def.description) : undefined,
        required: typeof def.required === 'boolean' ? def.required : undefined,
        default: def.default != null ? stringifyValue(def.default) : undefined,
        type: def.type ? String(def.type) : undefined,
      })
    }
  }
  return result
}

function parseWorkflowOutputs(on: unknown): OutputDef[] {
  if (!on || typeof on !== 'object' || Array.isArray(on)) return []
  const wc = (on as Record<string, unknown>).workflow_call
  const outputs =
    wc && typeof wc === 'object' ? (wc as Record<string, unknown>).outputs : undefined
  if (!outputs || typeof outputs !== 'object') return []
  return Object.entries(outputs as Record<string, unknown>).map(([name, raw]) => {
    const def = (raw ?? {}) as Record<string, unknown>
    return {
      name,
      description: def.description ? String(def.description) : undefined,
      value: def.value != null ? stringifyValue(def.value) : undefined,
    }
  })
}

/** Job-level `outputs:` is a flat name -> expression map. */
function parseJobOutputs(value: unknown): OutputDef[] {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return []
  return Object.entries(value as Record<string, unknown>).map(([name, v]) => ({
    name,
    value: stringifyValue(v),
  }))
}

function parseStep(raw: unknown): WorkflowStep {
  if (raw == null || typeof raw !== 'object') {
    return { name: String(raw ?? 'step'), with: [], env: [] }
  }
  const s = raw as Record<string, unknown>
  const uses = s.uses ? String(s.uses) : undefined
  const run = s.run ? String(s.run) : undefined
  let name = s.name ? String(s.name) : undefined
  if (!name) {
    if (uses) name = uses
    else if (run) name = `Run: ${run.split('\n')[0].slice(0, 48)}`
    else name = 'step'
  }
  return {
    name,
    id: s.id ? String(s.id) : undefined,
    uses,
    run,
    shell: s.shell ? String(s.shell) : undefined,
    if: s.if ? String(s.if) : undefined,
    with: toKeyVals(s.with),
    env: toKeyVals(s.env),
  }
}

/** Convert an include/exclude entry into a stringified key/value record. */
function toCombo(entry: unknown): Record<string, string> | null {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null
  const combo: Record<string, string> = {}
  for (const [k, v] of Object.entries(entry as Record<string, unknown>)) {
    combo[k] = stringifyValue(v)
  }
  return combo
}

/**
 * Expand a `strategy.matrix` into its job combinations: cartesian product of
 * the dimensions, minus matching `exclude` entries, with `include` entries
 * either merged into matching combinations or appended as extra jobs
 * (an approximation of GitHub's semantics — expressions like
 * `${{ fromJSON(...) }}` cannot be expanded statically).
 */
function parseMatrix(strategy: unknown): MatrixSpec | undefined {
  if (!strategy || typeof strategy !== 'object') return undefined
  const matrix = (strategy as Record<string, unknown>).matrix
  if (!matrix || typeof matrix !== 'object' || Array.isArray(matrix)) return undefined
  const m = matrix as Record<string, unknown>
  const keys = Object.keys(m).filter((k) => k !== 'include' && k !== 'exclude')

  let combos: Array<Record<string, string>> = [{}]
  for (const key of keys) {
    const values = toArray(m[key])
    if (values.length === 0) continue
    combos = combos.flatMap((c) => values.map((v) => ({ ...c, [key]: v })))
  }
  if (combos.length === 1 && Object.keys(combos[0]).length === 0) combos = []

  const matches = (combo: Record<string, string>, entry: Record<string, string>) =>
    Object.entries(entry).every(([k, v]) => !(k in combo) || combo[k] === v)

  const excludes = (Array.isArray(m.exclude) ? m.exclude : [])
    .map(toCombo)
    .filter((e): e is Record<string, string> => e !== null)
  combos = combos.filter((c) => !excludes.some((e) => matches(c, e)))

  for (const rawInclude of Array.isArray(m.include) ? m.include : []) {
    const inc = toCombo(rawInclude)
    if (!inc) continue
    const shared = Object.keys(inc).filter((k) => keys.includes(k))
    const targets = combos.filter((c) => shared.every((k) => c[k] === inc[k]))
    if (shared.length > 0 && targets.length > 0) {
      targets.forEach((c) => Object.assign(c, inc))
    } else {
      combos.push(inc)
    }
  }

  if (keys.length === 0 && combos.length === 0) return undefined
  return { keys, combinations: combos }
}

function parseSecrets(value: unknown): KeyVal[] | 'inherit' | null {
  if (value == null) return null
  if (value === 'inherit') return 'inherit'
  return toKeyVals(value)
}

function parseJobs(jobs: unknown): WorkflowJob[] {
  if (!jobs || typeof jobs !== 'object') return []
  return Object.entries(jobs as Record<string, unknown>).map(([id, rawJob]) => {
    const job = (rawJob ?? {}) as Record<string, unknown>
    const runsOnValue = job['runs-on']
    return {
      id,
      name: job.name ? String(job.name) : id,
      needs: toArray(job.needs),
      runsOn: runsOnValue ? toArray(runsOnValue).join(', ') : undefined,
      environment:
        job.environment && typeof job.environment === 'object'
          ? String((job.environment as Record<string, unknown>).name ?? '')
          : job.environment
            ? String(job.environment)
            : undefined,
      if: job.if ? String(job.if) : undefined,
      uses: job.uses ? String(job.uses) : undefined,
      matrix: parseMatrix(job.strategy),
      with: toKeyVals(job.with),
      secrets: parseSecrets(job.secrets),
      env: toKeyVals(job.env),
      outputs: parseJobOutputs(job.outputs),
      steps: Array.isArray(job.steps) ? job.steps.map(parseStep) : [],
    }
  })
}

/** Parse a single workflow YAML file into our model. */
export function parseWorkflow(fileName: string, raw: string): Workflow {
  const id = fileName
  try {
    const doc = yaml.load(raw) as Record<string, unknown> | null
    if (!doc || typeof doc !== 'object') {
      throw new Error('File is empty or not a valid YAML mapping')
    }
    // YAML parses the bare key `on` as boolean true, so check both.
    const on = doc.on ?? (doc as Record<string, unknown>).true
    return {
      id,
      fileName,
      name: doc.name ? String(doc.name) : fileName,
      triggers: parseTriggers(on),
      jobs: parseJobs(doc.jobs),
      inputs: parseInputs(on),
      outputs: parseWorkflowOutputs(on),
      env: toKeyVals(doc.env),
      raw,
    }
  } catch (err) {
    return {
      id,
      fileName,
      name: fileName,
      triggers: [],
      jobs: [],
      inputs: [],
      outputs: [],
      env: [],
      raw,
      error: err instanceof Error ? err.message : String(err),
    }
  }
}
