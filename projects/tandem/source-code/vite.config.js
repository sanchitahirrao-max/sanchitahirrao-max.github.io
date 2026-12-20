import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: './',
    plugins: [
      react(),
      {
        name: 'local-api',
        configureServer(server) {

          server.middlewares.use('/api/summarize', async (req, res) => {
            res.status = code => { res.statusCode = code; return res }
            res.json = data => { res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify(data)) }
            try {
              let body = ''; for await (const chunk of req) body += chunk
              req.body = body ? JSON.parse(body) : {}
              const { default: handler } = await import('./api/summarize.js')
              await handler(req, res)
            } catch { res.status(400).json({ error: 'Invalid summary request.' }) }
          })
          // ── POST /api/ask  (AI Agent Assist KB keyword search) ─────────────────
          server.middlewares.use('/api/ask', async (req, res) => {
            res.setHeader('Access-Control-Allow-Origin', '*')
            if (req.method === 'OPTIONS') { res.writeHead(204).end(); return }
            if (req.method !== 'POST') { res.writeHead(405).end(); return }

            try {
              const body = await new Promise((resolve, reject) => {
                let data = ''
                req.on('data', c => { data += c })
                req.on('end', () => { try { resolve(JSON.parse(data)) } catch (e) { reject(e) } })
                req.on('error', reject)
              })

              const { question = '' } = body
              if (!question.trim()) { res.writeHead(400).end(JSON.stringify({ error: 'question required' })); return }

              const { readKnowledgeBase } = await import('./scripts/kb-reader.mjs')
              const kb = await readKnowledgeBase()

              function parseSections(kb) {
                const lines = kb.split(/\n|(?<=\.)\s+/); const sections = []; let cur = null
                for (const line of lines) {
                  const t = line.trim(); if (!t) continue
                  if (/^\d+[\d.]*\s+[A-Z]/.test(t) && t.length < 80) { if (cur) sections.push(cur); cur = { heading: t, body: '' } }
                  else if (cur) cur.body += ' ' + t
                }
                if (cur) sections.push(cur); return sections
              }
              const stopWords = new Set(['what','how','when','where','why','does','the','a','an','is','are','not','it','to','of','and','in','on','with','for','can','do','have','has','be','was','this','that','my','your'])
              const keywords = [...new Set(question.toLowerCase().replace(/[^a-z0-9\s]/g,'').split(/\s+/).filter(w => w.length > 2 && !stopWords.has(w)))].slice(0,10)
              if (!keywords.length) { res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({ answer: "Please rephrase your question with more detail." })); return }

              const sections = parseSections(kb)
              const ranked = sections.map(s => ({ ...s, sc: keywords.reduce((n,kw) => n+((s.heading+' '+s.body).toLowerCase().includes(kw)?1:0),0) })).filter(s=>s.sc>0).sort((a,b)=>b.sc-a.sc).slice(0,2)
              if (!ranked.length) { res.writeHead(200,{'Content-Type':'application/json'}); res.end(JSON.stringify({ answer: "I couldn't find information about that in the knowledge base." })); return }

              const sentences = ranked[0].body.match(/[^.!?]+[.!?]/g) ?? []
              const answer = sentences.slice(0,3).join(' ').trim() || ranked[0].body.slice(0,300)
              const source = `Source: ${ranked.map(s=>s.heading).join(' · ')}`

              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ answer: `${answer}\n\n${source}` }))
            } catch (err) {
              console.error('[/api/ask]', err)
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: err.message }))
            }
          })

          // ── POST /api/translate ──────────────────────────────────────────
          server.middlewares.use('/api/translate', async (req, res) => {
            res.setHeader('Access-Control-Allow-Origin', '*')
            if (req.method === 'OPTIONS') { res.writeHead(204).end(); return }
            if (req.method !== 'POST') { res.writeHead(405).end(); return }

            try {
              const body = await new Promise((resolve, reject) => {
                let data = ''
                req.on('data', c => { data += c })
                req.on('end', () => { try { resolve(JSON.parse(data)) } catch (e) { reject(e) } })
                req.on('error', reject)
              })

              const { text = '', from = 'auto', to = 'en' } = body
              const trimmed = text.trim()
              if (!trimmed) { res.writeHead(400).end(JSON.stringify({ error: 'text required' })); return }
              if (from !== 'auto' && from === to) { res.writeHead(200).end(JSON.stringify({ translation: trimmed, skipped: true })); return }
              if (trimmed.split(/\s+/).length < 2) { res.writeHead(200).end(JSON.stringify({ translation: trimmed, skipped: true })); return }

              // Detect actual source language
              const t = trimmed.toLowerCase()
              let sourceLang = 'en'
              if (from !== 'auto') {
                sourceLang = from
              } else if (/\b(je|vous|nous|bonjour|merci|oui|non|est|sont|dans|pour|avec|notre|les|des|une|que|qui)\b/.test(t)) {
                sourceLang = 'fr'
              } else if (/\b(ich|sie|das|die|der|nicht|haben|wird|bitte|danke|und|oder|auch|sehr)\b/.test(t)) {
                sourceLang = 'de'
              }

              if (sourceLang === to) { res.writeHead(200).end(JSON.stringify({ translation: trimmed, skipped: true })); return }

              const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(trimmed)}&langpair=${sourceLang}|${to}`
              const response = await fetch(url)
              const data2    = await response.json()
              const translation = data2?.responseData?.translatedText?.trim()

              if (!translation ||
                  translation.toUpperCase().includes('MYMEMORY WARNING') ||
                  translation.toUpperCase().includes('QUERY LENGTH') ||
                  translation.toLowerCase() === trimmed.toLowerCase()) {
                res.writeHead(200).end(JSON.stringify({ translation: trimmed, skipped: true }))
                return
              }

              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ translation }))
            } catch (err) {
              console.error('[/api/translate]', err)
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: err.message }))
            }
          })

          // ── GET /api/token  (Deepgram key) ───────────────────────────────
          server.middlewares.use('/api/token', (req, res) => {
            const key = env.DEEPGRAM_API_KEY
            if (!key) {
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: 'DEEPGRAM_API_KEY is not set' }))
              return
            }
            res.writeHead(200, { 'Content-Type': 'application/json' })
            res.end(JSON.stringify({ key }))
          })

          // ── GET /api/kb  (rendered HTML of the .docx KB) ────────────────
          server.middlewares.use('/api/kb', async (req, res) => {
            if (req.method !== 'GET') { res.writeHead(405).end(); return }
            try {
              const { readKnowledgeBaseHtml } = await import('./scripts/kb-reader.mjs')
              const html = await readKnowledgeBaseHtml()
              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ html }))
            } catch (err) {
              console.error('[/api/kb]', err)
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: err.message }))
            }
          })

          // ── POST /api/suggest  (KB keyword-based smart replies) ─────────
          server.middlewares.use('/api/suggest', async (req, res) => {
            res.setHeader('Access-Control-Allow-Origin', '*')
            if (req.method === 'OPTIONS') { res.writeHead(204).end(); return }
            if (req.method !== 'POST') { res.writeHead(405).end(); return }

            try {
              const body = await new Promise((resolve, reject) => {
                let data = ''
                req.on('data', c => { data += c })
                req.on('end', () => { try { resolve(JSON.parse(data)) } catch (e) { reject(e) } })
                req.on('error', reject)
              })

              const { transcript = [] } = body
              const { readKnowledgeBase } = await import('./scripts/kb-reader.mjs')
              const kb = await readKnowledgeBase()

              function parseSections(kb) {
                const lines = kb.split(/\n|(?<=\.)\s+/); const sections = []; let cur = null
                for (const line of lines) {
                  const t = line.trim(); if (!t) continue
                  if (/^\d+[\d.]*\s+[A-Z]/.test(t) && t.length < 80) { if (cur) sections.push(cur); cur = { heading: t, body: '' } }
                  else if (cur) cur.body += ' ' + t
                }
                if (cur) sections.push(cur); return sections
              }

              // Use all speakers so agent statements ("damage claim", "wrong item") also trigger KB matches
              const stopWords = new Set(['i','my','the','a','an','is','are','not','it','to','of','and','in','on','with','for','can','do','have','has','be','was','this','that','will','just','very','also','about','would','could','should','they','them','their','there','here','said','like','from','your','you','its','been','then','than','when','what','well','some','into','more','were','over','even','such','most','after','before','sorry','hello','okay'])
              const recentText = transcript.slice(-6).map(m => m.text.toLowerCase()).join(' ')
              const keywords = [...new Set(recentText.replace(/[^a-z0-9\s]/g,'').split(/\s+/).filter(w => w.length > 3 && !stopWords.has(w)))].slice(0, 15)

              const allText = transcript.map(m => m.text).join(' ')
              const actions = []
              if (/escalat|supervisor|manager|complaint/i.test(allText))
                actions.push({ type: 'escalate', label: 'Escalate to Supervisor', description: 'Customer requested escalation' })
              if (/ticket|case|issue|problem|support|damage|claim|wrong item|missing|lost|broken/i.test(allText))
                actions.push({ type: 'create_case', label: 'Create Support Case', description: 'Log this interaction as a case' })
              if (/callback|call back|call me|ring me/i.test(allText))
                actions.push({ type: 'schedule_callback', label: 'Schedule Callback', description: 'Customer requested a callback' })
              if (/email|send|confirmation/i.test(allText))
                actions.push({ type: 'send_email', label: 'Send Confirmation Email', description: 'Send follow-up email to customer' })
              if (/transfer|different department|wrong department/i.test(allText))
                actions.push({ type: 'transfer', label: 'Transfer Call', description: 'Transfer to appropriate team' })

              if (!keywords.length) {
                res.writeHead(200, {'Content-Type':'application/json'})
                res.end(JSON.stringify({ replies: [], actions: actions.slice(0,3), suggestions: [] }))
                return
              }

              const sections = parseSections(kb)
              const ranked = sections.map(s => ({ ...s, sc: keywords.reduce((n,kw) => n + ((s.heading+' '+s.body).toLowerCase().includes(kw)?2:0) + (s.heading.toLowerCase().includes(kw)?3:0), 0) })).filter(s => s.sc > 0).sort((a,b) => b.sc-a.sc).slice(0,3)
              const replies = ranked.map(s => {
                const sentences = s.body.match(/[^.!?]+[.!?]/g) ?? []
                const text = (sentences.find(s => /\b(you can|please|try|check|make sure|we will|i'll|let me|contact|your|arrange|raising|opening)\b/i.test(s)) ?? sentences[0] ?? s.body.slice(0,120)).trim().slice(0,200)
                return { text, source: s.heading, kbUrl: `/kb.html?section=${encodeURIComponent(s.heading)}` }
              }).filter(s => s.text.length > 20)

              res.writeHead(200, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ replies, actions: actions.slice(0,3), suggestions: replies }))
            } catch (err) {
              console.error('[/api/suggest]', err)
              res.writeHead(500, { 'Content-Type': 'application/json' })
              res.end(JSON.stringify({ error: err.message }))
            }
          })
        }
      }
    ],
    server: {
      port: 5178,
      strictPort: true,
    },
    build: {
      outDir: 'dist',
      sourcemap: true,
      rollupOptions: {
        input: {
          main:  resolve(__dirname, 'index.html'),
          agent: resolve(__dirname, 'agent.html'),
          kb:    resolve(__dirname, 'kb.html'),
        },
      },
    },
  }
})
