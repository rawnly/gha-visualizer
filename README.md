# GitHub Actions Visualizer

Drag & drop one or more GitHub Actions workflow files and preview them as an
interactive dependency graph — the same left-to-right layout GitHub uses on the
Actions tab.

![Triggers → Lint/Test → Build → Deploy graph](public/favicon.svg)

## Features

- **Drag & drop** `.yml` / `.yaml` workflow files anywhere on the window (or use
  the **Add workflow files** button / click the empty-state drop zone).
- **GitHub-style graph** built with [React Flow](https://reactflow.dev)
  (`@xyflow/react`): jobs are laid out in dependency columns using longest-path
  layering over the `needs` DAG, with an event **Triggers** node feeding the
  root jobs.
- **Job details panel** — click any job to inspect its `runs-on`, `environment`,
  `needs`, `if` condition, matrix dimensions, and the full list of steps
  (distinguishing `uses:` actions from `run:` scripts).
- **Multiple workflows** — load several files and switch between them from the
  sidebar. Reusable workflow jobs (`uses:` at job level) and parse errors are
  surfaced inline.
- **Reusable workflow expansion** — when the referenced file is also loaded,
  expand a `uses:` job in place into an embedded sub-graph of its jobs.
- **Matrix fan-out** — matrix jobs render as a stacked card with a `×N` badge;
  expand them to list the actual combinations (`include`/`exclude` applied).
- **Critical path & parallelism** — toggle highlighting of the longest `needs`
  chain; the toolbar shows the number of sequential stages and the maximum
  number of jobs that can run in parallel.
- **Event simulation** — pick one of the workflow's trigger events and jobs
  whose `if:` rules them out (e.g. `github.event_name != 'pull_request'`) are
  greyed out as skipped, including transitively skipped dependents. Conditional
  edges are dashed.
- **Cross-workflow links** — `workflow_run` relationships between loaded files
  appear as "Triggered by" / "Triggers on completion" nodes; click to navigate.
- Styled with **Tailwind CSS v4** using a GitHub-inspired palette.

## Getting started

```bash
bun install
bun run dev      # start the dev server
bun run build    # type-check + production build
```

A sample CI/CD pipeline is loaded automatically on first launch so the canvas is
never empty.

## How it works

| File | Responsibility |
| --- | --- |
| `src/lib/parseWorkflow.ts` | Parse workflow YAML (via `js-yaml`) into a typed model — triggers, jobs, `needs`, steps, matrix combinations. Handles YAML's `on` → `true` key quirk. |
| `src/lib/analysis.ts` | Critical path / parallelism over the `needs` DAG, tri-state `if:` evaluation for event simulation, reusable-workflow and `workflow_run` link resolution. |
| `src/lib/layout.ts` | Longest-path layering of the `needs` DAG into React Flow nodes/edges, with variable node sizes (matrix fan-out, embedded sub-workflows) and cross-workflow columns. |
| `src/components/WorkflowCanvas.tsx` | React Flow canvas with custom node types and the critical-path / simulate-event toolbar. |
| `src/components/JobNode.tsx` / `TriggerNode.tsx` / `SubflowNode.tsx` / `XwfNode.tsx` | Custom graph nodes. |
| `src/components/JobDetailPanel.tsx` | Side panel showing the selected job's steps. |
| `src/App.tsx` | Drag & drop handling, sidebar, header, state. |
