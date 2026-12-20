/**
 * ws-relay.mjs
 *
 * Minimal WebSocket relay server for local testing.
 * - The mic sender page connects and SENDS transcript messages.
 * - The widget connects and RECEIVES those messages.
 * - Any message from any client is broadcast to all other clients.
 *
 * Usage:  node scripts/ws-relay.mjs
 */

import { WebSocketServer, WebSocket } from 'ws'

const PORT = Number(process.env.PORT ?? 3000)
const wss  = new WebSocketServer({ port: PORT })

wss.on('connection', (ws, req) => {
  const ip = req.socket.remoteAddress
  console.log(`[+] connected   ${ip}  (total: ${wss.clients.size})`)

  ws.on('message', (data) => {
    let label = data.toString().slice(0, 80)
    try { label = JSON.parse(data).text?.slice(0, 60) ?? label } catch {}
    console.log(`[→] broadcast   "${label}"`)

    for (const client of wss.clients) {
      if (client !== ws && client.readyState === WebSocket.OPEN) {
        client.send(data.toString())
      }
    }
  })

  ws.on('close', () =>
    console.log(`[-] disconnected ${ip}  (total: ${wss.clients.size})`)
  )

  ws.on('error', (err) => console.error('[!] ws error:', err.message))
})

console.log(`\n  WS relay  →  ws://localhost:${PORT}\n`)
