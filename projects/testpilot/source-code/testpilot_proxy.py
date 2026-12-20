#!/usr/bin/env python3
"""
Playwright Test Automation Cockpit local proxy — run this, then open http://localhost:8080/TestPilot_Dashboard.html
Proxies /jira-proxy/* → https://jira.example.com/* and adds CORS headers.
Provides POST /api/generate → Anthropic Messages API.
Provides /api/github/* → github.com API proxy for script sync.
"""
import json, os, re, ssl, subprocess, tempfile, shutil, threading, uuid, urllib.request, urllib.error, base64
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

# application IDP is a 2-step login: email → click Next → password appears.
# This template mirrors Utils.login() in utils.ts exactly.
# NOTE: vlab / Pre-Prod tenants serve a login that behaves differently under HEADLESS
# Chromium (automation detection) — so we launch with anti-detection args + a real UA +
# the same viewport the tests use, and treat the app shell appearing as success even if
# the URL check is ambiguous. If this pre-auth still fails, the in-test Utils.login()
# recovers, so it is a best-effort optimization, never a hard requirement.
_APP_LOGIN_JS = "const { chromium } = require('playwright');\n(async()=>{const [user,password,url,storage]=process.argv.slice(2);const browser=await chromium.launch({headless:true});const page=await browser.newPage();await page.goto(url,{waitUntil:'domcontentloaded'});if(user&&password){await page.getByLabel(/username|email/i).first().fill(user);await page.getByLabel(/password/i).fill(password);await page.getByRole('button',{name:/sign in|log in/i}).click();}if(storage)await page.context().storageState({path:storage});await browser.close();})().catch(e=>{console.error(e.message);process.exit(1)});"

_codegen_sessions = {}  # { sessionId: { state, code, error, proc, output_path } }
_run_history_lock = threading.Lock()

JIRA_HOST = os.environ.get('TESTPILOT_JIRA_HOST', 'jira.example.com')
GITHUB_HOST = os.environ.get('TESTPILOT_GITHUB_HOST', 'api.github.com')
GITHUB_REPO = os.environ.get('TESTPILOT_GITHUB_REPO', 'example/test-suite')
GITHUB_SCRIPTS_PATH = 'scripts'
LOCAL_SCRIPTS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'testpilot-runner', 'scripts')
LOCAL_INTERACTIONS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'testpilot-runner', 'scripts')
PORT = int(os.environ.get('TESTPILOT_PORT', '8088'))

CLAUDE_SYSTEM = 'You are a Playwright TypeScript test engineer for generic web applications.\nTranslate the supplied recording and issue into an executable test. Use accessible roles and labels, explicit assertions, unique test data, and element-based waits. Use frameLocator for iframes. Do not assume a vendor framework or application-specific selectors. Return only TypeScript code. Use @playwright/test. The local demo application offers Subject, Description, Priority, and Create Ticket controls with a status confirmation. Keep application defects separate from test defects.'

RUNNER_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'testpilot-runner')

RUNNER_PACKAGE_JSON = '{"name":"testpilot-portfolio-runner","private":true,"scripts":{"test":"playwright test"},"devDependencies":{"@playwright/test":"^1.61.1"}}\n'

RUNNER_PLAYWRIGHT_CONFIG = "import { defineConfig } from '@playwright/test';\nexport default defineConfig({ testDir: './scripts', timeout: 30000, use: { headless: true, screenshot: 'only-on-failure' }, reporter: [['line']] });\n"

RUNNER_UTILS_TS = "import { Browser, Page } from '@playwright/test';\nexport class Utils {\n  static async newPage(browser: Browser): Promise<Page> { return browser.newPage(); }\n  static async login(page: Page): Promise<void> {\n    await page.goto(process.env.TP_BASE_URL || 'http://127.0.0.1:8088/demo-app.html');\n    if (!process.env.TP_USERNAME || !process.env.TP_PASSWORD) return;\n    await page.getByLabel(/username|email/i).first().fill(process.env.TP_USERNAME);\n    await page.getByLabel(/password/i).fill(process.env.TP_PASSWORD);\n    await page.getByRole('button', { name: /sign in|log in/i }).click();\n  }\n  static async fillAppInput(page: Page, label: string, value: string) { await page.getByLabel(label, { exact: true }).fill(value); }\n  static async clickAppButton(page: Page, label: string) { await page.getByRole('button', { name: label, exact: true }).click(); }\n  static async selectAppOption(page: Page, label: string, value: string) { await page.getByLabel(label, { exact: true }).selectOption({ label: value }); }\n  static async clickAppTab(page: Page, label: string) { await page.getByRole('tab', { name: label, exact: true }).click(); }\n  static async checkAppCheckbox(page: Page, label: string, value = true) { await page.getByLabel(label, { exact: true }).setChecked(value); }\n  static async handleUnactivatedModal(page: Page) { /* Optional app-specific onboarding can be supplied by the tester. */ }\n}\n"

class Handler(SimpleHTTPRequestHandler):

    def do_OPTIONS(self):
        self.send_response(200)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path.startswith('/jira-proxy/'):
            self._proxy()
        elif self.path.startswith('/api/github/list'):
            self._github_list()
        elif self.path.startswith('/api/github/read'):
            self._github_read()
        elif self.path.startswith('/api/codegen/status'):
            self._codegen_status()
        elif self.path.startswith('/api/codegen/screenshot'):
            self._codegen_screenshot()
        elif self.path.startswith('/api/test-screenshots'):
            self._test_screenshots()
        elif self.path.startswith('/api/run-history'):
            self._run_history_get()
        elif self.path == '/api/download/chrome-extension':
            self._download_chrome_extension()
        else:
            super().do_GET()

    def do_POST(self):
        if self.path.startswith('/jira-proxy/'):
            self._proxy_post()
        elif self.path == '/api/generate':
            self._generate()
        elif self.path == '/api/run-test':
            self._run_test()
        elif self.path == '/api/run-test-stream':
            self._run_test_stream()
        elif self.path == '/api/codegen/start':
            self._codegen_start()
        elif self.path == '/api/codegen/cancel':
            self._codegen_cancel()
        elif self.path == '/api/github/write':
            self._github_write()
        elif self.path == '/api/run-history/save':
            self._run_history_save()
        elif self.path == '/api/save-file':
            self._save_file()
        elif self.path == '/api/self-heal/prep':
            self._self_heal_prep()
        elif self.path == '/api/fix-test':
            self._fix_test()
        elif self.path == '/api/classify-failure':
            self._classify_failure()
        elif self.path == '/api/generate-jira':
            self._generate_jira()
        elif self.path == '/api/generate-script-meta':
            self._generate_script_meta()
        elif self.path == '/api/refine-flow':
            self._refine_flow()
        elif self.path.startswith('/api/last-run-screenshots'):
            self._last_run_screenshots()
        else:
            self.send_response(404)
            self._cors()
            self.end_headers()

    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Authorization, Accept, Content-Type')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')

    def _proxy(self):
        jira_path = self.path[len('/jira-proxy'):]
        auth      = self.headers.get('Authorization', '')
        target    = f'https://{JIRA_HOST}{jira_path}'
        ctx = ssl.create_default_context()
        req = urllib.request.Request(
            target,
            headers={'Authorization': auth, 'Accept': 'application/json', 'User-Agent': 'Playwright Test Automation Cockpit/1.0'}
        )
        try:
            with urllib.request.urlopen(req, context=ctx) as r:
                data = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json'))
                self._cors()
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as e:
            body = e.read()
            self.send_response(e.code)
            self.send_header('Content-Type', 'application/json')
            self._cors()
            self.end_headers()
            self.wfile.write(body)
        except Exception as e:
            self.send_response(502)
            self._cors()
            self.end_headers()
            self.wfile.write(str(e).encode())

    def _proxy_post(self):
        jira_path = self.path[len('/jira-proxy'):]
        auth      = self.headers.get('Authorization', '')
        target    = f'https://{JIRA_HOST}{jira_path}'
        length    = int(self.headers.get('Content-Length', 0))
        body      = self.rfile.read(length) if length else b''
        ctx = ssl.create_default_context()
        req = urllib.request.Request(
            target, data=body, method='POST',
            headers={
                'Authorization': auth,
                'Accept': 'application/json',
                'Content-Type': self.headers.get('Content-Type', 'application/json'),
                # Jira Data Center requires this on state-changing (POST/PUT/DELETE) calls to
                # bypass XSRF protection — without it the gateway/WAF can reject writes with an
                # empty-body 404 even though GET (read) calls authenticate fine.
                'X-Atlassian-Token': 'no-check',
                # A browser-like UA avoids WAFs that 404 non-browser agents on write endpoints.
                'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            }
        )
        # Do NOT auto-retry a 429 here: application's Jira gateway uses a multi-second/minute window, and
        # firing more requests into a throttled bucket can extend the block. Honor Retry-After by
        # surfacing the exact wait to the user instead.
        try:
            with urllib.request.urlopen(req, context=ctx) as r:
                data = r.read()
                self.send_response(r.status)
                self.send_header('Content-Type', r.headers.get('Content-Type', 'application/json'))
                self._cors()
                self.end_headers()
                self.wfile.write(data)
        except urllib.error.HTTPError as e:
            body = e.read()
            if e.code == 429:
                try: retry_after = int(float(e.headers.get('Retry-After', '0')))
                except (TypeError, ValueError): retry_after = 0
                wait_txt = f'Wait {retry_after}s' if retry_after > 0 else 'Wait ~60s'
                msg = (f'Rate limit exceeded — Jira is throttling this token/IP. {wait_txt} before trying again. '
                       f'If it persists after waiting, your Jira PAT is likely expired or invalid — '
                       f'regenerate it in Jira and update Settings → Jira API Token.')
                body = json.dumps({'errorMessages': [msg], 'errors': {}, 'retryAfter': retry_after}).encode()
            elif not body:
                # Jira returned no body (typical of a gateway/WAF 404 or an auth rejection) —
                # synthesize a useful message so the UI shows something actionable.
                body = json.dumps({'errorMessages': [
                    f'{e.code} {e.reason} from {target} — empty response body. '
                    f'Likely causes: invalid/expired Jira PAT, no create-issue permission in this '
                    f'project, or a gateway/WAF block on write requests.'
                ], 'errors': {}}).encode()
            self.send_response(e.code)
            self.send_header('Content-Type', 'application/json')
            self._cors()
            self.end_headers()
            self.wfile.write(body)
        except Exception as e:
            self.send_response(502)
            self._cors()
            self.end_headers()
            self.wfile.write(str(e).encode())

    def _github_request(self, method, api_path, pat, body=None):
        """Make a request to the GitHub Enterprise API and return (status, bytes)."""
        url = os.environ.get('TESTPILOT_GITHUB_API_URL', 'https://api.github.com').rstrip('/') + api_path
        ctx = ssl.create_default_context()
        headers = {
            'Authorization': f'token {pat}',
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'Playwright Test Automation Cockpit/1.0',
        }
        if body is not None:
            headers['Content-Type'] = 'application/json'
        data = json.dumps(body).encode() if body is not None else None
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, context=ctx) as r:
                return r.status, r.read()
        except urllib.error.HTTPError as e:
            return e.code, e.read()

    def _github_list(self):
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(self.path).query)
        source = qs.get('source', ['agentdesk'])[0]
        base_dir = LOCAL_INTERACTIONS_DIR if source == 'interactions' else LOCAL_SCRIPTS_DIR
        if not os.path.isdir(base_dir):
            self._json_error(404, f'Local scripts directory not found: {base_dir}')
            return
        files = []
        for root, dirs, fnames in os.walk(base_dir):
            dirs.sort()
            for fname in sorted(fnames):
                if fname.endswith('.spec.ts'):
                    fpath = os.path.join(root, fname)
                    files.append({'name': fname, 'path': fpath, 'type': 'file', 'sha': fname})
        self._json_resp(200, files)

    def _github_read(self):
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(self.path).query)
        file_path = (qs.get('path', [''])[0]).strip()
        if not file_path:
            self._json_error(400, 'path query param required')
            return
        # Accept either full local path or just a filename
        if os.path.isabs(file_path):
            full_path = file_path
        else:
            full_path = os.path.join(LOCAL_SCRIPTS_DIR, os.path.basename(file_path))
        if not os.path.isfile(full_path):
            self._json_error(404, f'File not found: {full_path}')
            return
        try:
            with open(full_path, 'r', encoding='utf-8') as f:
                content = f.read()
            self._json_resp(200, {'name': os.path.basename(full_path), 'path': full_path, 'sha': None, 'content': content})
        except Exception as e:
            self._json_error(500, str(e))

    def _github_write(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return
        filename = body.get('filename', '').strip()
        content  = body.get('content', '')
        source   = body.get('source', 'agentdesk')
        if not filename or not content:
            self._json_error(400, 'filename and content are required')
            return
        if not filename.endswith('.spec.ts'):
            filename = filename + '.spec.ts'
        base_dir = LOCAL_INTERACTIONS_DIR if source == 'interactions' else LOCAL_SCRIPTS_DIR
        os.makedirs(base_dir, exist_ok=True)
        full_path = os.path.join(base_dir, filename)
        try:
            with open(full_path, 'w', encoding='utf-8') as f:
                f.write(content)
            self._json_resp(200, {'content': {'name': filename, 'path': full_path}})
        except Exception as e:
            self._json_error(500, str(e))

    def _opus_call(self, api_key, prompt, system='', max_tokens=32000, thinking_budget=16000):
        """Call claude-opus-5 with extended thinking via streaming. Returns the text content string.
        Falls back to `claude -p` CLI (OAuth-authenticated) when no api_key is provided."""
        if not api_key:
            import subprocess, shutil
            cli = shutil.which('claude')
            if not cli:
                raise RuntimeError('No API key provided and claude CLI not found in PATH')
            full_prompt = (f'{system}\n\n{prompt}' if system else prompt)
            result = subprocess.run(
                [cli, '-p', full_prompt],
                capture_output=True, text=True, timeout=600
            )
            if result.returncode != 0:
                raise RuntimeError(result.stderr.strip() or 'claude CLI returned non-zero exit code')
            return result.stdout.strip()

        import anthropic
        client = anthropic.Anthropic(api_key=api_key)
        kwargs = dict(
            model='claude-opus-5',
            max_tokens=max_tokens,
            thinking={'type': 'enabled', 'budget_tokens': thinking_budget},
            messages=[{'role': 'user', 'content': prompt}],
        )
        if system:
            kwargs['system'] = system
        try:
            with client.messages.stream(**kwargs) as stream:
                msg = stream.get_final_message()
            text_block = next((b for b in msg.content if b.type == 'text'), None)
            return text_block.text.strip() if text_block else ''
        except anthropic.AuthenticationError:
            pass  # fall through to CLI fallback

        # API key is invalid — fall back to claude CLI
        import subprocess, shutil
        cli = shutil.which('claude')
        if not cli:
            raise RuntimeError('API key is invalid and claude CLI not found in PATH')
        full_prompt = (f'{system}\n\n{prompt}' if system else prompt)
        result = subprocess.run(
            [cli, '-p', full_prompt],
            capture_output=True, text=True, timeout=600
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr.strip() or 'claude CLI returned non-zero exit code')
        return result.stdout.strip()

    def _generate(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return

        api_key = body.get('apiKey', '').strip()
        prompt  = body.get('prompt', '').strip()

        if not prompt:
            self._json_error(400, 'prompt is required')
            return

        try:
            text = self._opus_call(api_key, prompt, system=CLAUDE_SYSTEM,
                                   max_tokens=32000, thinking_budget=16000)
            out  = json.dumps({'text': text}).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(out)))
            self._cors()
            self.end_headers()
            self.wfile.write(out)
        except Exception as e:
            self._json_error(502, str(e))

    def _fix_test(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return

        api_key           = body.get('apiKey', '').strip()
        code              = body.get('code', '').strip()
        error             = body.get('error', '').strip()
        error_ctx_paths   = body.get('errorContextPaths', [])

        if not code:
            self._json_error(400, 'code is required')
            return
        def _read(path, max_chars=8000):
            try:
                with open(path, 'r', encoding='utf-8') as f:
                    return f.read()[:max_chars]
            except Exception:
                return ''

        utils_ts   = _read(os.path.join(RUNNER_DIR, 'utils', 'utils.ts'))
        claude_md  = _read(os.path.join(RUNNER_DIR, 'CLAUDE.md'))

        aria_sections = []
        for rel_path in error_ctx_paths:
            full = os.path.join(RUNNER_DIR, rel_path)
            content = _read(full, max_chars=12000)
            if content:
                aria_sections.append(f'=== ARIA SNAPSHOT + ERROR CONTEXT ({rel_path}) ===\n{content}')
        aria_block = '\n\n'.join(aria_sections)

        # ── Build prompt ─────────────────────────────────────────
        parts = [
            "You are an expert web applications Playwright TypeScript test engineer.",
            "The test below is FAILING. Your job is to produce a fully corrected, production-ready spec.",
            "",
        ]

        if claude_md:
            parts += [
                "## PROJECT GUIDELINES (CLAUDE.md — follow exactly):",
                claude_md,
                "",
            ]

        if utils_ts:
            parts += [
                "## UTILS HELPERS (utils/utils.ts — use these, never raw getByRole/click on application components):",
                "```typescript",
                utils_ts,
                "```",
                "",
            ]

        parts += [
            "## FAILING TEST CODE:",
            "```typescript",
            code,
            "```",
            "",
            "## PLAYWRIGHT ERROR OUTPUT:",
            "```",
            error or "(no error text captured)",
            "```",
            "",
        ]

        if aria_block:
            parts += [
                "## LIVE ARIA SNAPSHOT AT POINT OF FAILURE (the actual DOM state when the test crashed):",
                "Use this to identify the correct selectors and understand the UI structure.",
                aria_block,
                "",
            ]

        parts += [
            "## INSTRUCTIONS:",
            "1. Read the ARIA snapshot carefully — it shows exactly what was on screen when the test failed.",
            "2. Identify the root cause: wrong selector, premature assertion, shadow DOM issue, wrong timing, incorrect test flow.",
            "3. Apply every rule from CLAUDE.md — especially:",
            "   - Use Utils.clickAppButton / fillAppInput / selectAppOption etc. for ALL Web component components",
            "   - NEVER use getByRole('button').click() on button or button",
            "   - NEVER assert an element that only appears after a subsequent action",
            "   - Use getByTestId > getByRole > getByText > CSS selector priority",
            "   - Prefer element-based waits; use waitForLoadState('domcontentloaded') only after a URL-changing navigation. NEVER networkidle after an in-page action (fill/save/tab/panel/picker/search/Accept) — it never settles on application and times out.",
            "   - Use { timeout: 15000 } on post-action assertions",
            "   - Replace any dynamic IDs (like [id='__flex-XYZ']) with stable text/role/testid selectors derived from the ARIA snapshot",
            "4. Return the COMPLETE corrected TypeScript file — not a patch, the full file.",
            "5. Do NOT change test names, describe.serial structure, or Utils.login/handleUnactivatedModal calls.",
            "",
            "Reply in EXACTLY this format — no other text before or after:",
            "",
            "EXPLANATION:",
            "<2-5 sentences: root cause + every change made and why>",
            "",
            "FIXED_CODE:",
            "```typescript",
            "<complete corrected TypeScript file>",
            "```",
        ]

        fix_prompt = '\n'.join(parts)

        try:
            text = self._opus_call(api_key, fix_prompt, system=CLAUDE_SYSTEM,
                                   max_tokens=24000, thinking_budget=12000)

            expl_match = re.search(r'EXPLANATION:\s*(.*?)\s*FIXED_CODE:', text, re.DOTALL)
            code_match  = re.search(r'FIXED_CODE:\s*```(?:typescript)?\s*(.*?)\s*```', text, re.DOTALL)
            explanation = expl_match.group(1).strip() if expl_match else ''
            fixed_code  = code_match.group(1).strip()  if code_match  else text

            result = {'fixedCode': fixed_code, 'explanation': explanation}
            out = json.dumps(result).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(out)))
            self._cors()
            self.end_headers()
            self.wfile.write(out)
        except Exception as e:
            self._json_error(502, str(e))

    def _classify_failure(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid body'); return

        api_key = body.get('apiKey', '').strip()
        code    = body.get('code', '').strip()
        error   = body.get('error', '').strip()

        if not api_key:
            self._json_error(400, 'apiKey required'); return

        prompt = (
            "You are a QA analyst. Analyze this failing Playwright test and classify the root cause.\n\n"
            f"FAILING TEST CODE:\n```typescript\n{code[:4000]}\n```\n\n"
            f"FAILURE OUTPUT:\n```\n{error[:2000]}\n```\n\n"
            "Decide whether this is a 'script' issue (wrong locator, bad timing, incorrect assertion in the test code) "
            "or an 'app' issue (the test script is correct but the application feature did not behave as expected).\n\n"
            "Key signals:\n"
            "- 'script': element not found (selector broken), timeout before expected UI appears due to selector mismatch, "
            "test never reached the verify step, wrong assertion logic\n"
            "- 'app': element WAS found but had wrong value, feature produced incorrect output, "
            "action completed but result was wrong, error in 'Verify' step after all steps passed\n\n"
            "Return ONLY a raw JSON object (no markdown):\n"
            '{"type":"script"|"app"|"unknown","reason":"one clear sentence why","evidence":["point1","point2"]}'
        )

        req_body = json.dumps({
            'model': 'claude-haiku-4-5-20251001',
            'max_tokens': 512,
            'messages': [{'role': 'user', 'content': prompt}],
        }).encode('utf-8')

        req = urllib.request.Request(
            'https://api.anthropic.com/v1/messages', data=req_body,
            headers={'x-api-key': api_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json'},
            method='POST'
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                data    = json.loads(r.read())
                text    = next((b['text'] for b in data.get('content', []) if b.get('type') == 'text'), '{}')
                text    = re.sub(r'^```(?:json)?\s*', '', text.strip())
                text    = re.sub(r'\s*```$', '', text)
                result  = json.loads(text)
                out = json.dumps(result).encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(out))); self._cors(); self.end_headers()
                self.wfile.write(out)
        except Exception as e:
            self._json_error(502, str(e))

    def _generate_jira(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid body'); return

        api_key  = body.get('apiKey', '').strip()
        test_name = body.get('testName', 'Unknown Test')
        error    = body.get('error', '').strip()
        code     = body.get('code', '').strip()

        if not api_key:
            self._json_error(400, 'apiKey required'); return

        prompt = (
            f"Generate a Jira bug ticket for this failing automated test.\n\n"
            f"Test name: {test_name}\n"
            f"Error:\n{error[:2000]}\n\n"
            f"Test code (for context):\n```typescript\n{code[:2000]}\n```\n\n"
            "Return ONLY a raw JSON object (no markdown fences):\n"
            '{"summary":"short bug title","severity":"Critical|High|Medium|Low",'
            '"description":"2-3 sentences describing the bug",'
            '"stepsToReproduce":"numbered steps from the test flow",'
            '"expectedResult":"what should happen",'
            '"actualResult":"what actually happened based on the error"}'
        )

        req_body = json.dumps({
            'model': 'claude-haiku-4-5-20251001',
            'max_tokens': 800,
            'messages': [{'role': 'user', 'content': prompt}],
        }).encode('utf-8')

        req = urllib.request.Request(
            'https://api.anthropic.com/v1/messages', data=req_body,
            headers={'x-api-key': api_key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json'},
            method='POST'
        )
        try:
            with urllib.request.urlopen(req, timeout=20) as r:
                data   = json.loads(r.read())
                text   = next((b['text'] for b in data.get('content', []) if b.get('type') == 'text'), '{}')
                text   = re.sub(r'^```(?:json)?\s*', '', text.strip())
                text   = re.sub(r'\s*```$', '', text)
                result = json.loads(text)
                out    = json.dumps(result).encode('utf-8')
                self.send_response(200); self.send_header('Content-Type', 'application/json')
                self.send_header('Content-Length', str(len(out))); self._cors(); self.end_headers()
                self.wfile.write(out)
        except Exception as e:
            self._json_error(502, str(e))

    def _last_run_screenshots(self):
        results_dir = os.path.join(RUNNER_DIR, 'test-results')
        screenshots = []
        if os.path.isdir(results_dir):
            cutoff = __import__('time').time() - 600  # last 10 minutes
            for root, dirs, files in os.walk(results_dir):
                for fname in files:
                    if fname.lower().endswith('.png'):
                        fpath = os.path.join(root, fname)
                        if os.path.getmtime(fpath) >= cutoff:
                            rel = os.path.relpath(fpath, os.path.expanduser('~'))
                            screenshots.append('/' + rel.replace(os.sep, '/'))
            screenshots.sort(key=lambda p: os.path.getmtime(os.path.join(os.path.expanduser('~'), p.lstrip('/'))))
        out = json.dumps({'screenshots': screenshots}).encode('utf-8')
        self.send_response(200); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out))); self._cors(); self.end_headers()
        self.wfile.write(out)

    def _generate_script_meta(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request'); return
        api_key = body.get('apiKey', '').strip()
        flow    = body.get('flow', [])       # list of human-readable step strings
        ticket  = body.get('ticket', {})     # {id, summary, description}
        if not api_key:
            self._json_error(400, 'Missing API key'); return

        context = ''
        if ticket and ticket.get('id'):
            context += f"Jira ticket: {ticket['id']} — {ticket.get('summary','')}\n"
            if ticket.get('description'):
                context += f"Ticket description: {str(ticket['description'])[:300]}\n"
        if flow:
            context += 'Test steps:\n' + '\n'.join(f'  - {s}' for s in flow[:25])

        prompt = (
            'You are naming a Playwright test for an web applications (Customer Experience Management) application.\n\n'
            'Based on the test flow below, generate:\n'
            '1. A concise snake_case script name (max 50 chars) that captures the FEATURE and ACTION — '
            'NOT generic words like login/navigate/setup. Focus on the BUSINESS action: '
            'agent_desktop_accept_customer, case_create_phone_interaction, interaction_log_save_subject.\n'
            '2. 2–3 sentences of Acceptance Criteria: what must be true AFTER each key action succeeds. '
            'Format as bullet points starting with "AC:". Example: '
            '"AC: After accepting customer, Agent Desktop search field remains visible. '
            'AC: After saving, the subject appears in the interaction timeline."\n\n'
            f'{context}\n\n'
            'Reply in EXACTLY this format — nothing else:\n'
            'NAME: <snake_case_name>\n'
            'DESCRIPTION: <acceptance criteria bullet points>'
        )
        try:
            import anthropic
            client = anthropic.Anthropic(api_key=api_key)
            msg = client.messages.create(
                model='claude-haiku-4-5-20251001',
                max_tokens=256,
                messages=[{'role': 'user', 'content': prompt}]
            )
            text = msg.content[0].text.strip()
            name_m = re.search(r'NAME:\s*(.+)', text)
            desc_m = re.search(r'DESCRIPTION:\s*(.*)', text, re.DOTALL)
            raw_name = name_m.group(1).strip() if name_m else ''
            description = desc_m.group(1).strip() if desc_m else ''
            name = re.sub(r'[^a-z0-9]+', '_', raw_name.lower()).strip('_')[:60]
            result = {'name': name, 'description': description}
        except Exception as e:
            self._json_error(500, str(e)); return
        out = json.dumps(result).encode('utf-8')
        self.send_response(200); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out))); self._cors(); self.end_headers()
        self.wfile.write(out)

    def _refine_flow(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request'); return
        api_key = body.get('apiKey', '').strip()
        steps   = body.get('steps', [])
        ticket  = body.get('ticket', {})
        if not api_key:
            self._json_error(400, 'Missing API key'); return

        raw_steps = '\n'.join(f'  {i+1}. {s}' for i, s in enumerate(steps))
        ticket_ctx = ''
        if ticket and ticket.get('id'):
            ticket_ctx = f"Jira ticket: {ticket['id']} — {ticket.get('summary','')}\n"

        prompt = (
            'You are a QA engineer writing a concise test flow for an web applications Playwright test.\n\n'
            'The raw steps below were auto-extracted from a browser recording — they are overly literal and full of UI mechanics.\n'
            'Rewrite them as a SHORT list of meaningful BUSINESS steps that describe WHAT is being tested.\n\n'
            'CRITICAL COLLAPSING RULES (always apply):\n'
            '- ALL login/authentication steps → single step: "Login to Staging"\n'
            '- Opening navigation menu + searching for module + clicking it + waiting → single step: "Navigate to [Module Name]"\n'
            '  Example: open nav menu, type "Agent", click "Agent Desktop", wait → "Navigate to Agent Desktop"\n'
            '- Typing into a search box + pressing Enter + waiting for results → single step: "Search for [what was searched]"\n'
            '- Multiple clicks to expand/reveal a section → single step: "Open [section name]"\n'
            '- Clicking Accept/Confirm/Save button + waiting → single step: "Accept [item]" or "Save [item]"\n\n'
            'BUSINESS STEP RULES:\n'
            '- Use verb + business object: "Navigate to Agent Desktop", "Search for customer", "Accept customer", "Fill Subject field", "Save interaction"\n'
            '- Skip all setup/boilerplate (setViewport, scroll, dismiss modal, wait for networkidle)\n'
            '- Skip intermediate verification steps like "verify field is visible before clicking"\n'
            '- ONLY keep verifications that are explicit acceptance criteria (e.g., "Verify interaction is saved")\n'
            '- Output 4–8 steps maximum — ruthlessly collapse\n\n'
            f'{ticket_ctx}'
            f'Raw steps:\n{raw_steps}\n\n'
            'Reply with ONLY a JSON array of strings — no markdown, no explanation:\n'
            '["Step 1", "Step 2", ...]'
        )
        try:
            text = self._opus_call(api_key, prompt, max_tokens=4000, thinking_budget=2000)
            arr_match = re.search(r'\[.*\]', text, re.DOTALL)
            refined = json.loads(arr_match.group(0)) if arr_match else steps
            result = {'steps': refined}
        except Exception as e:
            self._json_error(500, str(e)); return
        out = json.dumps(result).encode('utf-8')
        self.send_response(200); self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out))); self._cors(); self.end_headers()
        self.wfile.write(out)

    def _run_test(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return

        code      = body.get('code', '').strip()
        ticket_id = body.get('ticketId', 'generated_test').strip()
        tp_user   = body.get('username', '').strip()
        tp_pass   = body.get('password', '').strip()
        tp_url    = body.get('baseUrl', 'http://127.0.0.1:8088/demo-app.html').strip()

        if not code:
            self._json_error(400, 'code is required')
            return

        # ── 1. Bootstrap runner project ─────────────────────────
        npx_path = '/opt/homebrew/bin/npx'
        if not os.path.exists(npx_path):
            npx_path = shutil.which('npx') or 'npx'

        scripts_dir = os.path.join(RUNNER_DIR, 'scripts')
        utils_dir   = os.path.join(scripts_dir, 'utils')
        os.makedirs(utils_dir, exist_ok=True)
        # Also write utils one level up so '../utils/utils' imports resolve
        top_utils_dir = os.path.join(RUNNER_DIR, 'utils')
        os.makedirs(top_utils_dir, exist_ok=True)

        pkg_path = os.path.join(RUNNER_DIR, 'package.json')
        if not os.path.exists(pkg_path):
            with open(pkg_path, 'w') as f: f.write(RUNNER_PACKAGE_JSON)

        cfg_path = os.path.join(RUNNER_DIR, 'playwright.config.ts')
        with open(cfg_path, 'w') as f: f.write(RUNNER_PLAYWRIGHT_CONFIG)

        for utils_path in [os.path.join(utils_dir, 'utils.ts'),
                           os.path.join(top_utils_dir, 'utils.ts')]:
            with open(utils_path, 'w') as f: f.write(RUNNER_UTILS_TS)

        # ── 2. npm install (once) ────────────────────────────────
        node_modules = os.path.join(RUNNER_DIR, 'node_modules', '.bin', 'playwright')
        install_log = ''
        if not os.path.exists(node_modules):
            try:
                r = subprocess.run(
                    [npx_path.replace('npx', 'npm'), 'install'],
                    capture_output=True, text=True, timeout=120, cwd=RUNNER_DIR,
                    env={**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'}
                )
                install_log = '  npm install: ' + ('✓ done' if r.returncode == 0 else '⚠ ' + r.stderr.strip()[:80])
            except Exception as e:
                self._json_error(502, f'npm install failed: {e}')
                return

        # ── 3. Write spec file ───────────────────────────────────
        safe_id   = __import__('re').sub(r'[^a-z0-9_]+', '_', ticket_id.lower())
        spec_name = f'{safe_id}.spec.ts'
        spec_path = os.path.join(scripts_dir, spec_name)
        if not os.path.exists(spec_path):
            with open(spec_path, 'w') as f: f.write(code)
        # If spec already exists on disk, preserve it — manual edits take precedence

        # ── 4. Run playwright ────────────────────────────────────
        env = {
            **os.environ,
            'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
            'TP_BASE_URL':  tp_url,
            'TP_USERNAME':  tp_user,
            'TP_PASSWORD':  tp_pass,
        }
        try:
            result = subprocess.run(
                [npx_path, 'playwright', 'test', spec_path, '--reporter=line'],
                capture_output=True, text=True, timeout=180, cwd=RUNNER_DIR, env=env
            )
            raw = (result.stdout + result.stderr).strip()
            exit_code = result.returncode
        except subprocess.TimeoutExpired:
            raw = '⚠ Test timed out after 3 minutes.'
            exit_code = -1
        except Exception as e:
            raw = f'⚠ Error launching Playwright: {e}'
            exit_code = -1

        lines = []
        if install_log: lines.append(install_log)
        lines.append(f'▶ npx playwright test {spec_name}')
        if tp_user:
            lines.append(f'✓ Credentials: {tp_user} → {tp_url}')
        else:
            lines.append(f'⚠ No credentials received — tests requiring login will fail. Save credentials in Settings first.')
        lines.append('')
        lines.append(raw)

        out = json.dumps({'output': '\n'.join(lines), 'exitCode': exit_code}).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _run_test_stream(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return

        code      = body.get('code', '').strip()
        ticket_id = body.get('ticketId', 'generated_test').strip()
        tp_user   = body.get('username', '').strip()
        tp_pass   = body.get('password', '').strip()
        tp_url    = body.get('baseUrl', 'http://127.0.0.1:8088/demo-app.html').strip()

        if not code:
            self._json_error(400, 'code is required')
            return

        self.send_response(200)
        self.send_header('Content-Type', 'text/plain; charset=utf-8')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Cache-Control', 'no-cache')
        self._cors()
        self.end_headers()

        def emit(text):
            try:
                self.wfile.write((text + '\n').encode('utf-8'))
                self.wfile.flush()
            except (BrokenPipeError, ConnectionResetError):
                pass

        npx_path = '/opt/homebrew/bin/npx'
        if not os.path.exists(npx_path):
            npx_path = shutil.which('npx') or 'npx'

        scripts_dir = os.path.join(RUNNER_DIR, 'scripts')
        utils_dir   = os.path.join(scripts_dir, 'utils')
        os.makedirs(utils_dir, exist_ok=True)
        top_utils_dir = os.path.join(RUNNER_DIR, 'utils')
        os.makedirs(top_utils_dir, exist_ok=True)

        for path, content in [
            (os.path.join(RUNNER_DIR, 'package.json'),        RUNNER_PACKAGE_JSON),
            (os.path.join(RUNNER_DIR, 'playwright.config.ts'), RUNNER_PLAYWRIGHT_CONFIG),
            (os.path.join(utils_dir,  'utils.ts'),             RUNNER_UTILS_TS),
            (os.path.join(top_utils_dir, 'utils.ts'),          RUNNER_UTILS_TS),
        ]:
            if not os.path.exists(path):
                with open(path, 'w') as f: f.write(content)

        node_modules = os.path.join(RUNNER_DIR, 'node_modules', '.bin', 'playwright')
        if not os.path.exists(node_modules):
            emit('⏳ npm install…')
            r = subprocess.run(
                [npx_path.replace('npx', 'npm'), 'install'],
                capture_output=True, text=True, timeout=120, cwd=RUNNER_DIR,
                env={**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'}
            )
            emit('  ' + ('✓ done' if r.returncode == 0 else '⚠ ' + r.stderr.strip()[:120]))

        safe_id   = __import__('re').sub(r'[^a-z0-9_]+', '_', ticket_id.lower())
        spec_name = f'{safe_id}.spec.ts'
        spec_path = os.path.join(scripts_dir, spec_name)
        # Only write if no spec exists on disk — manual edits take precedence
        if not os.path.exists(spec_path):
            with open(spec_path, 'w') as f: f.write(code)

        now = __import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M:%S')
        emit(f'── Playwright Test Automation Cockpit · {spec_name} · {now} ──')

        # ── Auto-login: run a headless login to capture session cookies ──
        storage_file = None
        if tp_user and tp_pass:
            _run_id    = uuid.uuid4().hex[:8]
            node_path  = shutil.which('node') or '/opt/homebrew/bin/node'
            storage_file = os.path.join(RUNNER_DIR, f'_test_storage_{_run_id}.json')
            login_path   = os.path.join(RUNNER_DIR, f'_test_login_{_run_id}.cjs')
            login_js = _APP_LOGIN_JS
            with open(login_path, 'w') as f: f.write(login_js)
            emit(f'⏳ Auto-login: {tp_user} → {tp_url}')
            _login_err = ''
            try:
                _login_result = subprocess.run(
                    [node_path, login_path, tp_user, tp_pass, tp_url, storage_file],
                    timeout=90, cwd=RUNNER_DIR,
                    env={**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'},
                    capture_output=True, text=True
                )
                _login_err = (_login_result.stderr or '').strip()
            except subprocess.TimeoutExpired:
                _login_err = 'login script timed out after 90s'
            except Exception as _e:
                _login_err = str(_e)
            finally:
                try: os.unlink(login_path)
                except Exception: pass
            _login_stdout = (getattr(_login_result, 'stdout', '') or '').strip() if '_login_result' in dir() else ''
            if os.path.exists(storage_file):
                emit(f'✓ Session captured — browser will start pre-authenticated')
            else:
                storage_file = None
                emit(f'⚠ Auto-login failed — falling back to in-test login')
                if _login_stdout:
                    for _line in _login_stdout.splitlines():
                        emit(f'  · {_line}')
                if _login_err:
                    emit(f'  ↳ {_login_err[:300]}')
        else:
            emit('Demo application: no sign-in required.' if '/demo-app.html' in tp_url else 'No login credentials supplied; continuing without authentication.')

        env = {
            **os.environ,
            'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin',
            'TP_BASE_URL':  tp_url,
            'TP_USERNAME':  tp_user,
            'TP_PASSWORD':  tp_pass,
        }
        if storage_file:
            env['TP_STORAGE_PATH'] = storage_file
        try:
            proc = subprocess.Popen(
                [npx_path, 'playwright', 'test', spec_path, '--reporter=line'],
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT,
                text=True, cwd=RUNNER_DIR, env=env
            )
            for line in proc.stdout:
                emit(line.rstrip('\n'))
            proc.wait()
            exit_code = proc.returncode
        except Exception as e:
            emit(f'⚠ Error: {e}')
            exit_code = -1
        finally:
            if storage_file:
                try: os.unlink(storage_file)
                except Exception: pass

        emit(f'── Complete ──')
        emit(f'[EXIT:{exit_code}]')

    def _codegen_start(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return

        url      = body.get('url',      '').strip() or 'http://127.0.0.1:8088/demo-app.html'
        username = body.get('username', '').strip()
        password = body.get('password', '').strip()
        session_id  = str(uuid.uuid4())
        output_path = os.path.join(tempfile.gettempdir(), f'codegen_{session_id}.spec.ts')

        _codegen_sessions[session_id] = {
            'state': 'running', 'code': None, 'error': None,
            'proc': None, 'output_path': output_path,
        }

        t = threading.Thread(target=self._run_codegen_thread,
                             args=(session_id, url, output_path, username, password), daemon=True)
        t.start()

        out = json.dumps({'sessionId': session_id}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _run_codegen_thread(self, session_id, url, output_path, username='', password=''):
        npx_path  = shutil.which('npx')  or '/opt/homebrew/bin/npx'
        node_path = shutil.which('node') or '/opt/homebrew/bin/node'
        env = {**os.environ, 'PATH': '/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin'}

        storage_file = None

        # ── Auto-login: run a headless login to capture session cookies ──
        if username and password:
            storage_file = output_path.replace('.spec.ts', '_storage.json')
            login_path   = output_path.replace('.spec.ts', '_login.cjs')
            login_js = _APP_LOGIN_JS
            with open(login_path, 'w') as f: f.write(login_js)
            try:
                subprocess.run(
                    [node_path, login_path, username, password, url, storage_file],
                    timeout=90, cwd=RUNNER_DIR, env=env,
                    capture_output=True, text=True
                )
            except Exception:
                pass
            finally:
                try: os.unlink(login_path)
                except Exception: pass
            if not os.path.exists(storage_file):
                storage_file = None

        try:
            cmd = [npx_path, 'playwright', 'codegen', url, '--output', output_path]
            if storage_file:
                cmd.extend(['--load-storage', storage_file])
            proc = subprocess.Popen(
                cmd, cwd=RUNNER_DIR, env=env,
                stdout=subprocess.PIPE, stderr=subprocess.STDOUT
            )
            _codegen_sessions[session_id]['proc'] = proc
            out, _ = proc.communicate()
            stderr_text = (out or b'').decode('utf-8', errors='replace').strip()

            code = ''
            if os.path.exists(output_path):
                with open(output_path) as f:
                    code = f.read()
                os.unlink(output_path)

            if proc.returncode not in (0, -15, 15) and not code:
                _codegen_sessions[session_id].update({
                    'state': 'error',
                    'error': stderr_text or f'codegen exited with code {proc.returncode}',
                })
            else:
                _codegen_sessions[session_id].update({'state': 'done', 'code': code})
        except Exception as e:
            _codegen_sessions[session_id].update({'state': 'error', 'error': str(e)})
        finally:
            if storage_file:
                try: os.unlink(storage_file)
                except Exception: pass

    def _codegen_status(self):
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(self.path).query)
        session_id = (qs.get('sessionId') or [''])[0]
        session = _codegen_sessions.get(session_id)
        if not session:
            self._json_error(404, 'Session not found')
            return
        out = json.dumps({
            'state': session['state'],
            'code':  session.get('code'),
            'error': session.get('error'),
        }).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _codegen_screenshot(self):
        import base64, os, subprocess as sp
        tmp = '/tmp/tp_screen.png'
        try:
            # -x suppresses shutter sound; omit check=True so permission errors
            # don't throw — we verify the file was written with real content instead
            sp.run(['screencapture', '-x', tmp], timeout=5)
            size = os.path.getsize(tmp) if os.path.exists(tmp) else 0
            if size < 2048:           # blank/empty capture (< 2 KB)
                self._json_error(503, 'Screenshot empty — grant Screen Recording permission to Terminal in System Settings › Privacy & Security')
                return
            with open(tmp, 'rb') as f:
                data = base64.b64encode(f.read()).decode('utf-8')
            out = json.dumps({'image': data}).encode('utf-8')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length', str(len(out)))
            self._cors()
            self.end_headers()
            self.wfile.write(out)
        except Exception as e:
            self._json_error(500, str(e))

    def _codegen_cancel(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body   = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return
        session_id = body.get('sessionId', '')
        session = _codegen_sessions.get(session_id)
        if session and session.get('proc'):
            try:
                session['proc'].terminate()
            except Exception:
                pass
        out = json.dumps({'ok': True}).encode()
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _test_screenshots(self):
        import base64
        from urllib.parse import urlparse, parse_qs
        query = parse_qs(urlparse(self.path).query)
        since = float(query.get('since', ['0'])[0])

        results_dir = os.path.join(RUNNER_DIR, 'test-results')
        screenshots = []
        if os.path.exists(results_dir):
            for root, dirs, files in os.walk(results_dir):
                for fname in files:
                    if fname.endswith('.png'):
                        path = os.path.join(root, fname)
                        try:
                            mtime = os.path.getmtime(path)
                            if mtime >= since:
                                with open(path, 'rb') as fh:
                                    data = base64.b64encode(fh.read()).decode()
                                screenshots.append({
                                    'name': fname,
                                    'dir': os.path.basename(root),
                                    'data': data,
                                    'mtime': mtime,
                                })
                        except Exception:
                            pass

        screenshots.sort(key=lambda x: x['mtime'], reverse=True)
        out = json.dumps({'screenshots': screenshots[:10]}).encode('utf-8')
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _json_error(self, code, msg):
        out = json.dumps({'error': msg}).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _json_resp(self, code, obj):
        out = json.dumps(obj).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(out)))
        self._cors()
        self.end_headers()
        self.wfile.write(out)

    def _download_chrome_extension(self):
        import os, mimetypes
        zip_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'recorder-extension.zip')
        if not os.path.exists(zip_path):
            self.send_response(404)
            self.end_headers()
            self.wfile.write(b'Extension zip not found')
            return
        size = os.path.getsize(zip_path)
        self.send_response(200)
        self.send_header('Content-Type', 'application/zip')
        self.send_header('Content-Disposition', 'attachment; filename="chrome-recorder-extension.zip"')
        self.send_header('Content-Length', str(size))
        self.end_headers()
        with open(zip_path, 'rb') as f:
            self.wfile.write(f.read())

    def _run_history_get(self):
        from urllib.parse import urlparse, parse_qs
        qs = parse_qs(urlparse(self.path).query)
        entry_id = (qs.get('entryId') or [''])[0].strip()
        if not entry_id:
            self._json_error(400, 'entryId required')
            return
        history_path = os.path.join(RUNNER_DIR, 'run-history.json')
        if not os.path.exists(history_path):
            self._json_resp(200, [])
            return
        try:
            with open(history_path, 'r', encoding='utf-8') as f:
                records = json.load(f)
            self._json_resp(200, [r for r in records if r.get('entryId') == entry_id])
        except Exception as e:
            self._json_error(500, str(e))

    def _run_history_save(self):
        try:
            length = int(self.headers.get('Content-Length', 0))
            body = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return
        entry_id = body.get('entryId', '').strip()
        if not entry_id:
            self._json_error(400, 'entryId required')
            return
        record = {
            'entryId':    entry_id,
            'ts':         body.get('ts', 0),
            'status':     body.get('status', 'unknown'),
            'exitCode':   body.get('exitCode', -1),
            'durationMs': body.get('durationMs', 0),
            'log':        body.get('log', '')[:20000],
        }
        history_path = os.path.join(RUNNER_DIR, 'run-history.json')
        os.makedirs(RUNNER_DIR, exist_ok=True)
        try:
            with _run_history_lock:
                records = []
                if os.path.exists(history_path):
                    with open(history_path, 'r', encoding='utf-8') as f:
                        records = json.load(f)
                records.append(record)
                with open(history_path, 'w', encoding='utf-8') as f:
                    json.dump(records, f, indent=2)
            self._json_resp(200, {'ok': True})
        except Exception as e:
            self._json_error(500, str(e))

    def _save_file(self):
        import re as _re
        try:
            length = int(self.headers.get('Content-Length', 0))
            body = json.loads(self.rfile.read(length))
        except Exception:
            self._json_error(400, 'Invalid request body')
            return
        name = body.get('name', '').strip()
        code = body.get('code', '')
        if not name or not code:
            self._json_error(400, 'name and code are required')
            return
        safe_name = _re.sub(r'[^a-zA-Z0-9_.\-]', '_', name)
        if not safe_name.endswith('.spec.ts'):
            safe_name = safe_name.rstrip('.') + '.spec.ts'
        scripts_dir = os.path.join(RUNNER_DIR, 'scripts')
        os.makedirs(scripts_dir, exist_ok=True)
        full_path = os.path.join(scripts_dir, safe_name)
        try:
            with open(full_path, 'w', encoding='utf-8') as f:
                f.write(code)
            self._json_resp(200, {'path': full_path, 'name': safe_name})
        except Exception as e:
            self._json_error(500, str(e))

    def _self_heal_prep(self):
        """Copy SKILL 5.md to .claude/skills/ro-fix-playwright.md in the runner dir."""
        skill_src  = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'self-heal.md')
        skills_dir = os.path.join(RUNNER_DIR, '.claude', 'skills')
        skill_dst  = os.path.join(skills_dir, 'ro-fix-playwright.md')
        if not os.path.exists(skill_src):
            self._json_error(404, 'The bundled self-heal instructions were not found.')
            return
        try:
            os.makedirs(skills_dir, exist_ok=True)
            shutil.copy2(skill_src, skill_dst)
            self._json_resp(200, {
                'message': f'✓ Skill file installed to {skill_dst}',
                'path': skill_dst,
            })
        except Exception as e:
            self._json_error(500, str(e))

    def log_message(self, fmt, *args):
        print(f'  {fmt % args}')

if __name__ == '__main__':
    os.chdir(os.path.dirname(os.path.abspath(__file__)))
    httpd = ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    print(f'\n  ✓ Playwright Test Automation Cockpit proxy running')
    print(f'  Open → http://localhost:{PORT}/TestPilot_Dashboard.html\n')
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print('\n  Stopped.')
