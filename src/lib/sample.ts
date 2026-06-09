export const SAMPLE_WORKFLOW = `name: CI / CD Pipeline
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  workflow_dispatch:
    inputs:
      environment:
        description: Target environment
        type: choice
        required: true
        default: staging
      dry_run:
        description: Skip the actual deploy
        type: boolean
        default: false

env:
  NODE_ENV: production
  REGISTRY: ghcr.io

jobs:
  lint:
    name: Lint
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - name: Install dependencies
        run: npm ci
      - name: Run ESLint
        run: |
          echo "Linting source files..."
          npm run lint -- --max-warnings 0

  test:
    name: Test
    runs-on: ubuntu-latest
    strategy:
      matrix:
        os: [ubuntu-latest, macos-latest]
        node: [18, 20, 22]
        exclude:
          - os: macos-latest
            node: 18
        include:
          - os: windows-latest
            node: 22
    outputs:
      coverage: \${{ steps.cov.outputs.pct }}
    steps:
      - uses: actions/checkout@v4
      - name: Install dependencies
        run: npm ci
      - name: Run tests
        id: cov
        env:
          CI: 'true'
        run: |
          npm test -- --coverage
          pct=$(node -p "require('./coverage/summary.json').total.lines.pct")
          echo "pct=$pct" >> "$GITHUB_OUTPUT"

  build:
    name: Build
    runs-on: ubuntu-latest
    needs: [lint, test]
    outputs:
      image: \${{ steps.meta.outputs.tag }}
    steps:
      - uses: actions/checkout@v4
      - name: Compute image tag
        id: meta
        run: echo "tag=$REGISTRY/app:$GITHUB_SHA" >> "$GITHUB_OUTPUT"
      - name: Build app
        run: npm run build
      - name: Upload artifact
        uses: actions/upload-artifact@v4
        with:
          name: dist
          path: dist/
          retention-days: 7

  deploy-staging:
    name: Deploy to Staging
    runs-on: ubuntu-latest
    needs: build
    if: github.event_name != 'pull_request'
    environment: staging
    steps:
      - name: Deploy
        env:
          IMAGE: \${{ needs.build.outputs.image }}
        run: ./deploy.sh staging "$IMAGE"

  deploy-prod:
    name: Deploy to Production
    needs: [build, deploy-staging]
    if: github.ref == 'refs/heads/main'
    uses: ./.github/workflows/reusable-deploy.yml
    with:
      target: production
      image: \${{ needs.build.outputs.image }}
    secrets: inherit
`

export const SAMPLE_REUSABLE_DEPLOY = `name: Reusable Deploy
on:
  workflow_call:
    inputs:
      target:
        description: Deployment target
        type: string
        required: true
      image:
        description: Container image to deploy
        type: string
        required: true
    outputs:
      url:
        description: Deployed environment URL
        value: \${{ jobs.deploy.outputs.url }}

jobs:
  preflight:
    name: Preflight checks
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Validate target
        run: ./scripts/validate-target.sh "\${{ inputs.target }}"

  deploy:
    name: Deploy \${{ inputs.target }}
    runs-on: ubuntu-latest
    needs: preflight
    environment: \${{ inputs.target }}
    outputs:
      url: \${{ steps.out.outputs.url }}
    steps:
      - name: Deploy image
        run: ./deploy.sh "\${{ inputs.target }}" "\${{ inputs.image }}"
      - name: Expose URL
        id: out
        run: echo "url=https://\${{ inputs.target }}.example.com" >> "$GITHUB_OUTPUT"

  smoke-test:
    name: Smoke test
    runs-on: ubuntu-latest
    needs: deploy
    steps:
      - name: Hit health endpoint
        run: curl --fail "\${{ needs.deploy.outputs.url }}/health"
`

export const SAMPLE_NOTIFY = `name: Notify on Pipeline Completion
on:
  workflow_run:
    workflows: ["CI / CD Pipeline"]
    types: [completed]

jobs:
  notify:
    name: Notify team
    runs-on: ubuntu-latest
    steps:
      - name: Post to Slack
        if: github.event.workflow_run.conclusion == 'failure'
        run: ./scripts/notify-slack.sh "Pipeline failed"
      - name: Record metrics
        run: ./scripts/record-metrics.sh
`
