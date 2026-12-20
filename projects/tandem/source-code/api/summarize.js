/**
 * POST /api/summarize
 * Body: { transcript: [{speaker, text, timestamp}] }
 *
 * Generates a structured call summary using keyword extraction — no LLM required.
 */

function extractIssue(customerLines) {
  // Find the most issue-describing sentence from the customer
  const issueSentence = customerLines
    .flatMap(t => t.match(/[^.!?]+[.!?]+/g) ?? [t])
    .find(s => /\b(broken|damaged|missing|wrong|not working|not received|lost|delay|error|issue|problem|charge|refund|arrived|urgent|open case|claim)\b/i.test(s))
    ?? customerLines[0] ?? ''
  return issueSentence.trim().replace(/^(hi|hello)[^.,]*[.,]\s*/i, '').replace(/^(i am|i'm|this is)\s+\w+\s*[.,]\s*/i, '')
}

function extractActions(agentLines) {
  const actionPhrases = []
  const allAgent = agentLines.join(' ')

  if (/open(?:ing|ed)?\s+a?\s*(?:damage\s+)?claim/i.test(allAgent))
    actionPhrases.push('Opened a damage/support claim')
  if (/creat(?:ing|ed)?\s+a?\s*(?:new\s+)?case/i.test(allAgent))
    actionPhrases.push('Created a support case')
  if (/escalat/i.test(allAgent))
    actionPhrases.push('Escalated to supervisor / specialist team')
  if (/replac(?:ing|ement|ed)/i.test(allAgent))
    actionPhrases.push('Arranged a replacement shipment')
  if (/refund/i.test(allAgent))
    actionPhrases.push('Initiated a refund')
  if (/send(?:ing)?\s+(?:a\s+)?(?:confirmation|email)/i.test(allAgent))
    actionPhrases.push('Sent confirmation email with case reference')
  if (/look(?:ing|ed)?\s+up|pull(?:ing|ed)?\s+up/i.test(allAgent))
    actionPhrases.push('Looked up order / account details')
  if (/trace\s+request|trace\s+team|investigation/i.test(allAgent))
    actionPhrases.push('Raised a trace/investigation request')
  if (/priority\s+handling|flag(?:ging|ged)/i.test(allAgent))
    actionPhrases.push('Flagged for priority handling')

  return actionPhrases.slice(0, 3)
}

function extractOutcome(allText, agentLines) {
  if (/case\s+reference|case\s+number|case\s+ref|DMG-|TMP|case\s+id/i.test(allText))
    return 'Case created and reference shared with customer.'
  if (/replacement\s+shipment|arrange\s+a\s+replacement/i.test(allText))
    return 'Replacement shipment arranged for customer.'
  if (/refund\s+initiat|refund\s+process/i.test(allText))
    return 'Refund initiated.'
  if (/escalat/i.test(allText))
    return 'Escalated — awaiting resolution from specialist team.'
  if (/thank you|that.?s everything|have a good/i.test(allText))
    return 'Call resolved to customer satisfaction.'
  return 'Follow-up required — see next steps.'
}

function extractNextSteps(allText) {
  if (/confirm(?:ation)?\s+email/i.test(allText))
    return 'Confirmation email with case reference to be sent to customer.'
  if (/photo|packaging/i.test(allText))
    return 'Customer to send photos of damaged packaging for claim processing.'
  if (/replacement/i.test(allText))
    return 'Supplier to dispatch replacement shipment; monitor case status.'
  if (/trace|investigation/i.test(allText))
    return 'Await trace investigation result within stated SLA.'
  return 'Monitor case and follow up with customer if no resolution within SLA.'
}

function extractCaseRef(allText) {
  const match = allText.match(/\b(DMG-[\w-]+|TMP[\d]+|case\s+(?:ref(?:erence)?|id|number)[:\s#]*([A-Z0-9][\w-]{3,20}))/i)
  return match ? (match[2] ?? match[1]).trim() : null
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  if (req.method === 'OPTIONS') { res.status(200).end(); return }
  if (req.method !== 'POST')   { res.status(405).end(); return }

  const { transcript = [], rawText = '' } = req.body ?? {}

  let messages = []
  if (rawText.trim()) {
    messages = [{ speaker: 'agent', text: rawText }]
  } else if (transcript.length) {
    messages = transcript
  } else {
    return res.status(400).json({ error: 'transcript or rawText is required' })
  }

  const customerLines = messages.filter(m => m.speaker === 'customer').map(m => m.text)
  const agentLines    = messages.filter(m => m.speaker === 'agent').map(m => m.text)
  const allText       = messages.map(m => m.text).join(' ')

  const issue     = extractIssue(customerLines)
  const actions   = extractActions(agentLines)
  const outcome   = extractOutcome(allText, agentLines)
  const nextSteps = extractNextSteps(allText)
  const caseRef   = extractCaseRef(allText)

  const parts = [
    `ISSUE: ${issue}`,
    '',
    `ACTIONS TAKEN:\n${(actions.length ? actions : ['Discussed issue with customer']).map(a => `- ${a}`).join('\n')}`,
    '',
    `OUTCOME: ${outcome}`,
    '',
    `NEXT STEPS: ${nextSteps}`,
  ]
  if (caseRef) parts.push('', `CASE REFERENCE: ${caseRef}`)

  res.json({ summary: parts.join('\n') })
}
