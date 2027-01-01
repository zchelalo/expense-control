// Expense Control CI on the dedicated Jenkins Linux agent (same agent label
// as TaxiMich). Validates pull requests and main.

pipeline {
  agent { label 'linux-agent-v2' }

  options {
    timeout(time: 60, unit: 'MINUTES')
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    CI = 'true'
    NX_DAEMON = 'false'
    ASTRO_TELEMETRY_DISABLED = '1'
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh 'git rev-parse HEAD'
      }
    }

    stage('Install dependencies') {
      steps {
        sh 'pnpm install --frozen-lockfile'
      }
    }

    stage('Landing Astro') {
      steps {
        sh 'bash scripts/ci/landing.sh'
      }
    }

    stage('Workspace validation') {
      steps {
        sh '''
          set -eu
          pnpm check:sqlc
          bash scripts/ci/workspace-affected.sh
          pnpm nx run-many -t lint,typecheck,test --projects=mobile
          pnpm nx run infra:terraform-validate
        '''
      }
    }

    stage('API integration') {
      steps {
        sh 'bash scripts/ci/api-integration.sh'
      }
    }

    stage('Web E2E') {
      steps {
        sh '''
          set -eu
          pnpm --dir apps/web-e2e exec playwright install chromium
          bash scripts/ci/web-e2e.sh
        '''
      }
    }
  }
}
