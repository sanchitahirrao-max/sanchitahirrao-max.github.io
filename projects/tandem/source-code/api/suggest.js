/**
 * POST /api/suggest
 * Body: { transcript: [{speaker, text, isFinal}] }
 *
 * Returns KB-grounded smart reply suggestions and suggested actions
 * using keyword matching. No LLM required.
 */
import { readKnowledgeBase } from '../scripts/kb-reader.mjs'

function parseSections(kb) {
  const parts = kb.split(/(?=\b\d+(?:\.\d+)*\s+[A-Z][^.]{3,60}(?:\s|$))/)
  return parts
    .map(part => {
      const match = part.match(/^(\d+(?:\.\d+)*\s+[^\n.]{3,60})(.*)$/s)
      if (!match) return null
      return { heading: match[1].trim(), body: match[2].replace(/\s+/g, ' ').trim() }
    })
    .filter(Boolean)
    .filter(s => s.body.length > 30)
}

function score(section, keywords) {
  const hay = (section.heading + ' ' + section.body).toLowerCase()
  return keywords.reduce((n, kw) => n +
    (hay.includes(kw) ? 2 : 0) +
    (section.heading.toLowerCase().includes(kw) ? 3 : 0), 0)
}

function bestSentence(body) {
  const sentences = body.match(/[^.!?]{20,}[.!?]/g) ?? []
  const preferred = sentences.find(s =>
    /\b(you can|please|try|check|make sure|we will|reboot|restart|reset|contact|replace|update|verify|confirm)\b/i.test(s)
  )
  return (preferred ?? sentences[0] ?? body).trim().slice(0, 160)
}

// Derive suggested actions from conversation content
function inferActions(recentText) {
  const actions = []
  if (/escalat|supervisor|manager|complaint/i.test(recentText))
    actions.push({ type: 'escalate', label: 'Escalate to Supervisor', description: 'Customer requested escalation' })
  if (/ticket|case|issue|problem|support|damage|claim|wrong item|missing|lost|broken/i.test(recentText))
    actions.push({ type: 'create_case', label: 'Create Support Case', description: 'Log this interaction as a case' })
  if (/callback|call back|call me|ring me/i.test(recentText))
    actions.push({ type: 'schedule_callback', label: 'Schedule Callback', description: 'Customer requested a callback' })
  if (/email|send|confirmation/i.test(recentText))
    actions.push({ type: 'send_email', label: 'Send Confirmation Email', description: 'Send follow-up email to customer' })
  if (/transfer|different department|wrong department/i.test(recentText))
    actions.push({ type: 'transfer', label: 'Transfer Call', description: 'Transfer to appropriate team' })
  return actions.slice(0, 3)
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'POST')   { res.status(405).end(); return }

  const { transcript = [] } = req.body ?? {}

  try {
    const kb       = await readKnowledgeBase()
    const sections = parseSections(kb)

    const stopWords = new Set(['i','my','the','a','an','is','are','not','it','to','of','and','in','on','with','for','can','do','have','has','be','was','this','that','will','just','very','also','about','would','could','should','they','them','their','there','here','said','like','from','your','you','its','been','then','than','when','what','well','some','into','more','were','over','even','such','most','after','before','sorry','hello','okay'])
    // Use all recent messages (both speakers) for keyword extraction so agent statements
    // like "wrong item delivered" or "damage claim" also trigger KB matches
    const recentText = transcript
      .slice(-6)
      .map(m => m.text.toLowerCase())
      .join(' ')

    const keywords = [...new Set(
      recentText.replace(/[^a-z0-9\s]/g, '').split(/\s+/)
        .filter(w => w.length > 3 && !stopWords.has(w))
    )].slice(0, 15)

    let replies = []
    if (keywords.length > 0) {
      const ranked = sections
        .map(s => ({ ...s, sc: score(s, keywords) }))
        .filter(s => s.sc > 0)
        .sort((a, b) => b.sc - a.sc)
        .slice(0, 3)

      replies = ranked
        .map(s => ({
          text:   bestSentence(s.body),
          source: s.heading.replace(/^[\d.]+\s*/, '').replace(/\s*When to use.*$/i, '').trim(),
          kbUrl:  `/kb.html?section=${encodeURIComponent(s.heading)}`,
        }))
        .filter(s => s.text.length > 20)
    }

    const allText = transcript.map(m => m.text).join(' ')
    const actions = inferActions(allText)

    // Return both new format (replies/actions) and legacy (suggestions) for compatibility
    res.json({ replies, actions, suggestions: replies })
  } catch (err) {
    console.error('[suggest]', err)
    res.status(500).json({ error: err.message })
  }
}
