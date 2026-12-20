/**
 * POST /api/translate
 * Body: { text: string, from?: string, to: string }
 *
 * Translates text TO the selected language using MyMemory.
 * Always translates — the bubble should always appear for any speaker.
 */

const MYMEMORY_URL = 'https://api.mymemory.translated.net/get'

// Detect if text is already in the target language — if so, skip (no bubble needed)
function isAlreadyInTargetLanguage(text, targetLang) {
  const t = text.toLowerCase()
  if (targetLang === 'fr') {
    // Strong French markers — text is already French
    return /\b(je|vous|nous|mon|ma|bonjour|merci|oui|non|est|sont|avons|dans|pour|avec|notre|les|des|une|que|qui|aussi|mais|donc|très)\b/.test(t)
  }
  if (targetLang === 'de') {
    // Strong German markers
    return /\b(ich|sie|wir|das|die|der|ein|nicht|haben|wird|bitte|danke|und|oder|auch|sehr|aber|noch|schon)\b/.test(t)
  }
  if (targetLang === 'en') {
    // French markers present → not English
    if (/\b(je|vous|nous|bonjour|merci|oui|non|est|sont|dans|pour|avec|notre|les|des|une|que|qui)\b/.test(t)) return false
    // German markers present → not English
    if (/\b(ich|sie|das|die|der|nicht|haben|wird|bitte|danke)\b/.test(t)) return false
    // Count English function words
    const engWords = new Set(['i','the','a','an','is','are','was','were','have','has','do','does','will','would','can','could','my','your','we','they','it','this','that','and','or','but','not','for','with','on','at','to','of','in','hi','hello','yes','no','ok','okay','its','our','their','be','been','by','from','so','what','how','when'])
    const words = t.replace(/[^a-z\s]/g, '').split(/\s+/).filter(w => w.length > 1)
    if (!words.length) return true
    return words.filter(w => engWords.has(w)).length / words.length > 0.25
  }
  return false
}

async function myMemoryTranslate(text, from, to) {
  // Detect actual source language from text when from='auto'
  const t = text.toLowerCase()
  let sourceLang = 'en'
  if (from !== 'auto') {
    sourceLang = from
  } else if (/\b(je|vous|nous|bonjour|merci|oui|non|est|sont|dans|pour|avec|notre|les|des|une|que|qui)\b/.test(t)) {
    sourceLang = 'fr'
  } else if (/\b(ich|sie|das|die|der|nicht|haben|wird|bitte|danke|und|oder|auch|sehr)\b/.test(t)) {
    sourceLang = 'de'
  }

  // If detected source equals target, nothing to do
  if (sourceLang === to) return null

  const url = `${MYMEMORY_URL}?q=${encodeURIComponent(text)}&langpair=${sourceLang}|${to}`
  const resp = await fetch(url)
  const data = await resp.json()

  const translated = data?.responseData?.translatedText?.trim()
  if (!translated ||
      translated.toUpperCase().includes('MYMEMORY WARNING') ||
      translated.toUpperCase().includes('QUERY LENGTH') ||
      data?.responseStatus === 429 ||
      data?.responseStatus === 403) {
    throw new Error('MyMemory quota or rate limit')
  }
  return translated
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'POST')   { res.status(405).end(); return }

  const { text = '', from = 'auto', to = 'en' } = req.body ?? {}
  const trimmed = text.trim()
  if (!trimmed) return res.status(400).json({ error: 'text is required' })

  // Skip explicit same-language
  if (from !== 'auto' && from === to) return res.json({ translation: trimmed, skipped: true })

  // Skip very short single-word utterances
  if (trimmed.split(/\s+/).length < 2) return res.json({ translation: trimmed, skipped: true })

  // Skip if text is already in the target language — no translation needed, no bubble
  if (isAlreadyInTargetLanguage(trimmed, to)) {
    return res.json({ translation: trimmed, skipped: true })
  }

  try {
    const translation = await myMemoryTranslate(trimmed, from, to)
    // null means source === target (detected same language)
    if (!translation || translation.toLowerCase() === trimmed.toLowerCase()) {
      return res.json({ translation: trimmed, skipped: true })
    }
    return res.json({ translation })
  } catch (err) {
    console.error('[translate]', err.message)
    return res.json({ translation: trimmed, skipped: true })
  }
}
