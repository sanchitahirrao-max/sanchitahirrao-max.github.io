import { useState, useCallback } from 'react'
const seed = [
  { id: 'demo-3571', caseId: 'TMP3571', subject: 'Delayed delivery — order ORD1198', caseType: 'Delivery Issue', priority: 'High', status: 'In Process', account: 'Acme Labs', accountId: 'acme-labs', accountDisplayId: 'ACME', description: 'Customer reports a delayed shipment. Delivery investigation is pending.', createdAt: '2026-11-20T10:00:00Z', updatedAt: '2026-11-26T10:00:00Z' },
  { id: 'demo-3588', caseId: 'TMP3588', subject: 'Damaged delivery — order ORD1234', caseType: 'Delivery Issue', priority: 'High', status: 'New', account: 'Acme Labs', accountId: 'acme-labs', accountDisplayId: 'ACME', description: 'Customer reports damaged packaging and broken items. Photos and a service assessment are required.', createdAt: '2026-11-27T10:00:00Z', updatedAt: '2026-11-27T10:00:00Z' },
]
const key = 'portfolio-tandem-cases-v1'
function readCases() { try { return JSON.parse(localStorage.getItem(key) || localStorage.getItem('portfolio-maple-cases-v1')) || seed } catch { return seed } }
function saveCases(records) { localStorage.setItem(key, JSON.stringify(records)); return records }
export function useCases(finalMessages) {
  const [searchQuery, setSearchQuery] = useState('')
  const [cases, setCases] = useState(readCases)
  const [selectedCase, setSelectedCase] = useState(null)
  const [error, setError] = useState(null)
  const searchCases = useCallback(async (query = '') => {
    setSearchQuery(query)
    const records = readCases().filter(c => JSON.stringify(c).toLowerCase().includes(query.toLowerCase()))
    setCases(records); return records
  }, [])
  const findCases = useCallback(async query => readCases().filter(c => JSON.stringify(c).toLowerCase().includes(query.toLowerCase())), [])
  const fetchCase = useCallback(async id => {
    const record = readCases().find(c => c.id === id || c.caseId === id)
    if (!record) { setError('Case not found in this demo workspace.'); return null }
    setSelectedCase(record); setError(null); return record
  }, [])
  const createCase = useCallback(async payload => {
    const suffix = Date.now().toString().slice(-6)
    const record = { ...payload, id: 'demo-' + suffix, caseId: 'CASE-' + suffix, status: 'New', account: typeof payload.account === 'object' ? payload.account.name || 'Acme Labs' : payload.account || 'Acme Labs', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    const records = saveCases([record, ...readCases()]); setCases(records); setSelectedCase(record); return record
  }, [])
  const updateCase = useCallback(async (id, etag, patch) => {
    let result
    const records = saveCases(readCases().map(c => c.id === id ? (result = { ...c, ...patch, updatedAt: new Date().toISOString() }) : c))
    if (!result) throw new Error('Case not found in this demo workspace.')
    setCases(records); setSelectedCase(result); return result
  }, [])
  return { searchQuery, setSearchQuery, cases, totalCount: cases.length, selectedCase, setSelectedCase, isListLoading: false, isDetailLoading: false, isMutating: false, error, setError, searchCases, findCases, fetchCase, createCase, updateCase,
    draftFromTranscript: () => { const lines = (finalMessages || []).filter(m => m.speaker === 'customer').map(m => m.text); return { subject: lines.at(-1)?.slice(0, 80) || '', description: lines.join(' '), caseType: 'Support Request', account: 'Acme Labs', priority: 'Normal' } },
  }
}
