pipeline {
  agent { label 'fa23-bse-059-linux' }

  options {
    timestamps()
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '10'))
  }

  environment {
    APP_NAME             = 'fa23-bse-059-portal'
    COMPOSE_PROJECT_NAME = 'lab_mid_devops'
    IMAGE_TAG            = "fa23-bse-059-portal:${env.BUILD_NUMBER}"
    PORTAL_IMAGE         = "fa23-bse-059-portal:${env.BUILD_NUMBER}"
    PORTAL_LATEST        = 'fa23-bse-059-portal:latest'
  }

  stages {
    stage('Version Check') {
      steps {
        sh '''
          set -e
          rm -f junit.xml
          docker version --format 'Docker Client: {{.Client.Version}} | Server: {{.Server.Version}}'
          docker compose version
          node -v
          npm -v
        '''
      }
    }

    stage('Build Image') {
      steps {
        sh '''
          set -e
          docker build -t "${IMAGE_TAG}" -t "${PORTAL_LATEST}" .
          docker images "${APP_NAME}"
        '''
      }
    }

    stage('Test with Docker') {
      steps {
        sh '''
          set +e
          rm -f junit.xml
          CTN="fa23-bse-059-docker-test-${BUILD_NUMBER}"
          docker rm -f "$CTN" >/dev/null 2>&1 || true
          docker run --name "$CTN" -e DATA_DIR=/tmp/test-data "${IMAGE_TAG}" \
            sh -c 'npm test; rc=$?; node scripts/json-to-junit.js || true; exit $rc'
          RC=$?
          docker cp "$CTN:/app/junit.xml" junit.xml >/dev/null 2>&1 || true
          docker rm -f "$CTN" >/dev/null 2>&1 || true
          exit $RC
        '''
      }
    }

    stage('Test with Compose') {
      steps {
        sh '''
          set +e
          rm -f junit.xml
          CTN="fa23-bse-059-compose-test-${BUILD_NUMBER}"
          docker rm -f "$CTN" >/dev/null 2>&1 || true
          docker compose run --name "$CTN" test
          RC=$?
          docker cp "$CTN:/app/junit.xml" junit.xml >/dev/null 2>&1 || true
          docker rm -f "$CTN" >/dev/null 2>&1 || true
          exit $RC
        '''
      }
    }

    stage('Push to Docker Hub') {
      steps {
        withCredentials([usernamePassword(
          credentialsId: 'dockerhub-creds',
          usernameVariable: 'DOCKER_USER',
          passwordVariable: 'DOCKER_PASS'
        )]) {
          sh '''
            set -e
            trap 'docker logout >/dev/null 2>&1 || true' EXIT
            REMOTE_TAG="${DOCKER_USER}/${APP_NAME}:${BUILD_NUMBER}"
            REMOTE_LATEST="${DOCKER_USER}/${APP_NAME}:latest"

            docker tag "${IMAGE_TAG}" "${REMOTE_TAG}"
            docker tag "${PORTAL_LATEST}" "${REMOTE_LATEST}"

            printf '%s\\n' "$DOCKER_PASS" | docker login -u "$DOCKER_USER" --password-stdin
            docker push "${REMOTE_TAG}"
            docker push "${REMOTE_LATEST}"
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        sh '''
          set -e
          docker compose up -d --no-build --force-recreate portal

          echo "Waiting for portal healthcheck..."
          HEALTH="starting"
          for i in $(seq 1 18); do
            HEALTH=$(docker inspect --format '{{.State.Health.Status}}' fa23-bse-059-portal 2>/dev/null || echo "missing")
            echo "Attempt $i: $HEALTH"
            if [ "$HEALTH" = "healthy" ]; then
              break
            fi
            sleep 3
          done

          if [ "$HEALTH" != "healthy" ]; then
            docker logs --tail 30 fa23-bse-059-portal || true
            exit 1
          fi

          docker compose ps
          curl -fsS http://host.docker.internal:3000/health
          echo ""
        '''
      }
    }
  }

  post {
    always {
      junit allowEmptyResults: true, testResults: 'junit.xml'
    }
    success {
      echo "Build #${env.BUILD_NUMBER} succeeded - pushed and deployed ${IMAGE_TAG} (volume fa23-bse-059-portal-data preserved)."
    }
    failure {
      echo "Build #${env.BUILD_NUMBER} failed - check Test Result or Console Output."
    }
  }
}