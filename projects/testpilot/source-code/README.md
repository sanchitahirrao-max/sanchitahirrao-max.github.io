# Playwright Test Automation Cockpit — Browser Test Cockpit · Portfolio Edition

A generic browser-test workbench with test generation, a test library, Playwright execution, streamed results, and optional AI-assisted failure analysis. The frontend is a standalone HTML application and the local backend uses Python's standard library.

## Run

Requirements: Python 3.9+, Node.js 18+, and Playwright.

    cd testpilot-runner
    npm install
    npx playwright install chromium
    cd ..
    python3 testpilot_proxy.py

Open http://127.0.0.1:8088/TestPilot_Dashboard.html. The bundled **Create a support ticket** test targets http://127.0.0.1:8088/demo-app.html. It needs no account, API key, or login. Select **Run** to execute it through the dashboard.

To run the same test from a terminal while the Python server is running:

    cd testpilot-runner
    npm test

**Generate Test Script** supports recordings and natural-language input. AI generation, repair, and classification require your own provider key. The visible quality score is a local heuristic, not a verified measure of application quality.

## Optional integrations

Configure your own test environments in Settings. Optional issue/repository connections use your own credentials and these server environment variables:

- TESTPILOT_JIRA_HOST — issue-tracker host.
- TESTPILOT_GITHUB_API_URL — API root; defaults to https://api.github.com.
- TESTPILOT_GITHUB_REPO — repository, in owner/name format.
- TESTPILOT_PORT — local server port; defaults to 8088.

Browser storage keys are isolated for this edition. Runner files, history, and screenshots stay inside this project. The bundled browser recorder can be downloaded from Setup Instructions; standard Chrome DevTools recordings can also be uploaded.

The Python backend is a local development service. For a public portfolio, serve the frontend as a demo or deploy the backend separately with appropriate application hosting configuration.
