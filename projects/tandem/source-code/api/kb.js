/**
 * GET /api/kb
 * Returns the AI Agent Assist support knowledge base as rendered HTML.
 */
import { readKnowledgeBaseHtml } from '../scripts/kb-reader.mjs'

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'GET')    { res.status(405).end(); return }

  try {
    const html = await readKnowledgeBaseHtml()
    res.json({ html })
  } catch (err) {
    console.error('[kb]', err)
    res.status(500).json({ error: err.message })
  }
}
