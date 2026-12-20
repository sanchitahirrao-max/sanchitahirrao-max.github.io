/**
 * POST /api/ask
 * Body: { question: string, history: [{role, content}] }
 *
 * Handles:
 *  1. Conversational / small-talk messages (greetings, thanks, etc.) — rule-based
 *  2. KB questions — keyword search against the knowledge base
 */
import { readKnowledgeBase } from '../scripts/kb-reader.mjs'

// ── Conversational layer ─────────────────────────────────────────────────────

const CONVERSATION_RULES = [
  {
    match: /^(hi|hello|hey|howdy|good\s*(morning|afternoon|evening|day))[!.,\s]*$/i,
    reply: () => "Hello! I'm AI Agent Assist, your AI assistant. How can I help you today? You can ask me about Northstar Delivery delivery issues, case procedures, or anything from the knowledge base.",
  },
  {
    match: /\b(how are you|how are things|how('s| is) it going|you okay|you good)\b/i,
    reply: () => "I'm doing great, thanks for asking! Ready to help. What can I assist you with?",
  },
  {
    match: /^(thanks?|thank you|cheers|appreciated|great|perfect|awesome|excellent)[!.,\s]*$/i,
    reply: () => "You're welcome! Is there anything else I can help you with?",
  },
  {
    match: /^(bye|goodbye|see you|cya|later|that('s| is) all|no more questions)[!.,\s]*$/i,
    reply: () => "Goodbye! Feel free to ask if you need anything else. Have a great day!",
  },
  {
    match: /\b(who are you|what are you|what('s| is) your name|introduce yourself)\b/i,
    reply: () => "I'm AI Agent Assist — your AI sidekick for customer service. I can help you find answers from the Northstar Delivery knowledge base, look up cases, draft replies, and more. Just ask!",
  },
  {
    match: /\b(what can you do|help me|how do you work|your capabilities|what do you know)\b/i,
    reply: () => "I can help you with:\n• **KB lookups** — search Northstar Delivery delivery procedures and policies\n• **Case guidance** — step-by-step agent instructions for any issue type\n• **Suggested replies** — ready-to-use scripts to say to customers\n• **General Q&A** — just ask me anything!\n\nTry asking about a damaged parcel, delayed delivery, customs charges, or any Northstar Delivery issue.",
  },
  {
    match: /\b(ok(ay)?|sure|got it|understood|sounds good|makes sense|i see|right)[!.,\s]*$/i,
    reply: () => "Great! Let me know if you have any questions.",
  },
  {
    match: /\b(yes|yeah|yep|yup|correct|exactly|that('s| is) right)[!.,\s]*$/i,
    reply: () => "Perfect. Anything else I can help with?",
  },
  {
    match: /\b(no|nope|not really|nothing else|all good)[!.,\s]*$/i,
    reply: () => "No problem at all. I'm here whenever you need me!",
  },
  {
    match: /\b(sorry|apolog|my bad|excuse me)\b/i,
    reply: () => "No worries at all! How can I help?",
  },
  {
    match: /\b(test|testing|are you there|hello\?|ping)\b/i,
    reply: () => "Yes, I'm here and ready! What would you like to know?",
  },
]

function getConversationalReply(question) {
  const q = question.trim()
  for (const rule of CONVERSATION_RULES) {
    if (rule.match.test(q)) return rule.reply()
  }
  return null
}

// ── KB layer ─────────────────────────────────────────────────────────────────

function parseSections(kb) {
  const parts = kb.split(/(?=\b\d+(?:\.\d+)*\s+[A-Z][^.]{3,60}(?:\s|$))/)
  return parts
    .map(part => {
      const match = part.match(/^(\d+(?:\.\d+)*\s+[^\n.]{3,60})(.*)$/s)
      if (!match) return null
      const heading = match[1].trim()
      const body    = match[2].replace(/\s+/g, ' ').trim()
      const replyMatch = body.match(/Suggested reply\s*["""]([^"""]+)["""]/i)
      const customerReply = replyMatch ? replyMatch[1].trim() : null
      const stepMatches = body.match(/\d+\.\s{1,3}[A-Z][^.]{15,}[.!?]/g) ?? []
      const agentSteps = stepMatches.map(s => s.replace(/^\d+\.\s+/, '').trim()).filter(s => s.length > 20)
      const escalateMatch = body.match(/⚠[^.]+\./)?.[0]?.trim() ?? null
      return { heading, body, customerReply, agentSteps, escalateMatch }
    })
    .filter(Boolean)
    .filter(s => s.body.length > 30)
}

function scoreSection(section, keywords) {
  const hay = (section.heading + ' ' + section.body).toLowerCase()
  return keywords.reduce((n, kw) => n +
    (hay.includes(kw) ? 2 : 0) +
    (section.heading.toLowerCase().includes(kw) ? 3 : 0), 0)
}

// ── Handler ───────────────────────────────────────────────────────────────────

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'POST')   { res.status(405).end(); return }

  const { question = '' } = req.body ?? {}
  const q = question.trim()
  if (!q) return res.status(400).json({ error: 'question is required' })

  // ── 1. Conversational reply ──────────────────────────────────────────────
  const conversational = getConversationalReply(q)
  if (conversational) {
    return res.json({
      answer:        conversational,
      customerReply: null,
      agentGuide:    null,
      source:        null,
    })
  }

  // ── 2. KB search ─────────────────────────────────────────────────────────
  try {
    const kb       = await readKnowledgeBase()
    const sections = parseSections(kb)

    const stopWords = new Set(['what','how','when','where','why','does','the','a','an','is','are','not','it','to','of','and','in','on','with','for','can','do','have','has','be','was','this','that','my','your','mean','show','i','tell','me','about'])
    const keywords = [...new Set(
      q.toLowerCase().replace(/[^a-z0-9\s]/g, '').split(/\s+/)
        .filter(w => w.length > 2 && !stopWords.has(w))
    )].slice(0, 10)

    if (!keywords.length) {
      return res.json({
        answer: "I'm not sure I understood that. Could you rephrase? You can ask me about delivery issues, damaged parcels, customs charges, or any Northstar Delivery support topic.",
        customerReply: null, agentGuide: null, source: null,
      })
    }

    const ranked = sections
      .map(s => ({ ...s, sc: scoreSection(s, keywords) }))
      .filter(s => s.sc > 0)
      .sort((a, b) => b.sc - a.sc)
      .slice(0, 1)

    if (!ranked.length) {
      return res.json({
        answer: "I couldn't find anything in the knowledge base for that. Try asking about a specific delivery issue — like a damaged parcel, missing shipment, customs charge, or wrong item delivered.",
        customerReply: null, agentGuide: null, source: null,
      })
    }

    const top = ranked[0]
    const sectionName = top.heading.replace(/^[\d.]+\s*/, '').split(' When to use')[0].trim()

    return res.json({
      customerReply: top.customerReply,
      agentGuide:    top.agentSteps.length > 0 ? top.agentSteps : null,
      escalate:      top.escalateMatch,
      source:        sectionName,
      kbUrl:         `/kb.html?section=${encodeURIComponent(sectionName)}`,
      answer: [
        top.customerReply ? `Say to customer: "${top.customerReply}"` : null,
        top.agentSteps.length ? top.agentSteps.slice(0, 3).join(' ') : null,
      ].filter(Boolean).join('\n\n') || top.body.slice(0, 300),
    })
  } catch (err) {
    console.error('[ask]', err)
    res.status(500).json({ error: err.message })
  }
}
