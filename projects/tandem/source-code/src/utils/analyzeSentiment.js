import Sentiment from 'sentiment'

const analyzer = new Sentiment()

const MIN_TOKENS = 5

/*
 * Override misleading AFINN scores for customer service context.
 * "fine", "want", "like" score falsely positive in AFINN.
 * Negative service words added; positive resolution words boosted.
 */
const EXTRA_VOCAB = {
  // Neutralise AFINN false positives in service contexts
  fine:   0,   // AFINN: +5 — but "fine, whatever" is dismissive
  want:   0,   // AFINN: +1 — neutral intent word
  like:   0,   // AFINN: +2 — too ambiguous
  good:   0,   // AFINN: +3 — too common, dilutes signal

  // Positive — resolution & satisfaction
  thankful: 3, helpful: 3, appreciated: 3, appreciate: 3,
  excellent: 4, wonderful: 4, resolved: 3, resolution: 3,
  perfect: 3, quickly: 2, quick: 2, easy: 2,
  working: 2, works: 2, worked: 2, sorted: 2,
  happy: 3, pleased: 2, satisfied: 3, great: 2, awesome: 4,
  amazing: 4, fantastic: 4, brilliant: 3, superb: 4,

  // Negative — service pain points
  broken: -2, offline: -2, issue: -1, issues: -2,
  problem: -2, problems: -3, failed: -3, failure: -3,
  annoyed: -3, frustrated: -3, frustrating: -3, stuck: -2,
  wrong: -2, damaged: -2, defective: -3, angry: -4,
  unacceptable: -4, terrible: -4, disappointed: -3, disappointing: -3,
  complaint: -3, urgent: -2, urgently: -2, ridiculous: -3,
  useless: -3, pathetic: -3, disgusted: -4, outrageous: -4,
  overcharged: -3, charged: -1, refund: -1, escalate: -2,
  waiting: -1, wait: -1, delay: -2, delayed: -2, still: -1,
}

/*
 * Thresholds tuned for real speech (comparative = score / token count).
 */
const LEVELS = [
  { min:  0.25,      emoji: '😄', label: 'Delighted',  textColor: '#256F3A', bg: '#EBF5CB', border: '#DBEDA1' },
  { min:  0.05,      emoji: '🙂', label: 'Satisfied',  textColor: '#30914C', bg: '#F5FAE5', border: '#CEE67E' },
  { min: -0.05,      emoji: '😐', label: 'Neutral',    textColor: '#556B82', bg: '#EFF1F2', border: '#BCC3CA' },
  { min: -0.25,      emoji: '😟', label: 'Frustrated', textColor: '#B44F00', bg: '#FFF8D6', border: '#FFEA84' },
  { min: -Infinity,  emoji: '😠', label: 'Upset',      textColor: '#AA0808', bg: '#FFEAF4', border: '#FFC1DF' },
]

export function analyzeSentiment(text) {
  if (!text || typeof text !== 'string') return null

  const result = analyzer.analyze(text, { extras: EXTRA_VOCAB })
  if (result.tokens.length < MIN_TOKENS) return null

  const level = LEVELS.find(l => result.comparative >= l.min)
  if (!level) return null
  const { min: _, ...descriptor } = level
  return descriptor
}
