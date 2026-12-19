pipeline {
    agent {
        label 'fa23-bse-059-linux'
    }

    triggers {
        pollSCM('H/2 * * * *')
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Environment Check') {
            steps {
                sh '''
                    echo "Job Name: ${JOB_NAME}"
                    echo "Build Number: ${BUILD_NUMBER}"
                    echo "Agent Name: ${NODE_NAME}"
                    node -v
                    npm -v
                '''
            }
        }

        stage('Install Dependencies') {
            steps {
                sh 'npm ci'
            }
        }

        stage('Test') {
            steps {
                catchError(buildResult: 'FAILURE', stageResult: 'FAILURE') {
                    sh '''
                        rm -f test-results.json test-report.json
                        npm test
                    '''
                }
            }
        }

        stage('Generate Report') {
            steps {
                sh 'node scripts/process-and-send-report.js'
            }
        }

        stage('Archive Artifacts') {
            steps {
                archiveArtifacts artifacts: 'test-report.json, test-results.json', allowEmptyArchive: true, fingerprint: true
            }
        }

        stage('Send Report') {
            steps {
                sh '''
                    curl -sS -f -X POST http://host.docker.internal:5000/report \
                        -H "Content-Type: application/json" \
                        --data-binary @test-report.json
                '''
            }
        }
    }
}