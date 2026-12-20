/**
 * POST /api/speak
 * Body: { text: string }
 *
 * Converts text to speech via Deepgram Aura TTS and streams the audio
 * back as audio/mpeg. The client plays it via Web Audio API.
 */
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'POST')   { res.status(405).end(); return }

  if (!process.env.DEEPGRAM_API_KEY) {
    return res.status(500).json({ error: 'DEEPGRAM_API_KEY is not configured.' })
  }

  const { text } = req.body ?? {}
  if (!text?.trim()) return res.status(400).json({ error: 'text is required' })

  try {
    const dgRes = await fetch(
      'https://api.deepgram.com/v1/speak?model=aura-2-en&encoding=mp3',
      {
        method:  'POST',
        headers: {
          Authorization:  `Token ${process.env.DEEPGRAM_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text }),
      }
    )

    if (!dgRes.ok) {
      const detail = await dgRes.text()
      console.error('[speak] Deepgram error:', detail)
      return res.status(502).json({ error: 'TTS failed', detail })
    }

    res.setHeader('Content-Type', 'audio/mpeg')
    const buf = await dgRes.arrayBuffer()
    res.send(Buffer.from(buf))
  } catch (err) {
    console.error('[speak]', err)
    res.status(500).json({ error: err.message })
  }
}
