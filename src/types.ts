/** key/value pair (used for `with`, `env`, `secrets`) */
export interface KeyVal {
  key: string
  value: string
}

/** a declared input (`workflow_call`/`workflow_dispatch` inputs) */
export interface InputDef {
  name: string
  description?: string
  required?: boolean
  default?: string
  type?: string
  /** where the input was declared, e.g. "workflow_call" / "workflow_dispatch" */
  source?: string
}

/** a declared output (workflow or job `outputs`) */
export interface OutputDef {
  name: string
  description?: string
  /** value expression, e.g. ${{ steps.x.outputs.y }} */
  value?: string
}

export interface WorkflowStep {
  name: string
  id?: string
  uses?: string
  run?: string
  shell?: string
  if?: string
  /** inputs passed to the action / script (`with:`) */
  with: KeyVal[]
  /** step-scoped environment variables */
  env: KeyVal[]
}

/** a `strategy.matrix` declaration, with the fan-out pre-computed */
export interface MatrixSpec {
  /** dimension names, e.g. ["os", "node"] */
  keys: string[]
  /** expanded job combinations after include/exclude */
  combinations: Array<Record<string, string>>
}

export interface WorkflowJob {
  /** the key used in the `jobs:` map — referenced by `needs` */
  id: string
  /** display name (`name:` field, falls back to id) */
  name: string
  needs: string[]
  runsOn?: string
  environment?: string
  if?: string
  steps: WorkflowStep[]
  /** matrix dimensions + expanded combinations, if a strategy.matrix is declared */
  matrix?: MatrixSpec
  /** reusable workflow reference (`uses:` at job level) */
  uses?: string
  /** inputs passed to a reusable workflow (`with:`) */
  with: KeyVal[]
  /** secrets passed to a reusable workflow, or "inherit" */
  secrets: KeyVal[] | 'inherit' | null
  /** job-scoped environment variables */
  env: KeyVal[]
  /** declared job outputs (name -> value expression) */
  outputs: OutputDef[]
}

export type TriggerEvent = {
  event: string
  /** e.g. branches, types, paths summarised for display */
  detail?: string
  /** for `workflow_run`: the upstream workflow names that trigger this one */
  workflows?: string[]
}

export interface Workflow {
  /** stable identifier (derived from file name) */
  id: string
  fileName: string
  /** `name:` field, falls back to file name */
  name: string
  triggers: TriggerEvent[]
  jobs: WorkflowJob[]
  /** inputs the workflow declares (workflow_call + workflow_dispatch) */
  inputs: InputDef[]
  /** outputs the workflow exposes (workflow_call.outputs) */
  outputs: OutputDef[]
  /** workflow-scoped environment variables */
  env: KeyVal[]
  /** parse error message, if the file could not be read */
  error?: string
  /** raw YAML source */
  raw: string
}
