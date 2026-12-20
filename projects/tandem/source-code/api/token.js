/**
 * Vercel serverless function — /api/token
 *
 * Returns the server-side DEEPGRAM_API_KEY to the browser so the
 * real key is never bundled in client-side JavaScript.
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS')

  if (req.method === 'OPTIONS') { res.status(200).end(); return }

  if (!process.env.DEEPGRAM_API_KEY) {
    return res.status(500).json({ error: 'DEEPGRAM_API_KEY is not set on the server.' })
  }

  res.json({ key: process.env.DEEPGRAM_API_KEY })
}
