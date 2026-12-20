import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
const path = fileURLToPath(new URL('../knowledge-base/support-guide.md', import.meta.url))
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export async function readKnowledgeBase() { return readFileSync(path, 'utf8') }
export async function readKnowledgeBaseHtml() {
  return (await readKnowledgeBase()).split('\n').filter(line => line.trim()).map(line => {
    if (/^[0-9]+[. ]/.test(line)) { const id = line.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); return '<h2 id="' + id + '">' + escape(line) + '</h2>' }
    return '<p>' + escape(line) + '</p>'
  }).join('')
}
