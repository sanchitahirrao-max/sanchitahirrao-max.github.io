# AI Agent Assist · Portfolio Edition

A standalone customer-support copilot prototype built with React and Vite. It demonstrates a transcript-first workspace with knowledge-grounded suggestions, sentiment indicators, case handling, and call summaries.

## Run

Requirements: Node.js 18 or newer.

    npm install
    npm run dev

Open http://127.0.0.1:5178 and click **Demo Call**. A fictional delivery-support conversation plays in about ten seconds, with guidance on the left and the live transcript on the right. You can also type or paste a customer statement into the transcript panel and select **Analyze text** to generate guidance without starting a call. Use Guidance, Search Cases, Create Case, Call Summary, and Ask AI Agent Assist. Knowledge links open the bundled demo support guide.

To transcribe your own voice, select **Activate Listen Mode**, allow microphone access in the browser, and begin speaking. Current Chrome or Edge versions use browser speech recognition and place interim and final results directly in the Live Transcript. The browser's site settings control which computer microphone is used.

    npm run build

The production frontend is generated in dist/. API handlers are included for hosts that support Node serverless functions; a static file host alone cannot run those endpoints.

## Demo and optional live features

- Demo cases are stored in this browser and support search, creation, and updates.
- The bundled knowledge base is knowledge-base/support-guide.md.
- Demo replies and summaries use local keyword/extraction logic; no paid model key is required for the demo.
- Microphone transcription and the voice-agent page require your own provider configuration. Translation is opt-in.
- A live transcript WebSocket can be supplied with VITE_WS_URL.
- Optional provider settings include DEEPGRAM_API_KEY and ANTHROPIC_API_KEY. Use local environment configuration; keys are not bundled.

This portfolio copy uses fictional organizations and system typography. No original tenant connections or configuration were included.

## Design

See DESIGN.md for the approved AI Agent Assist typography, colors, spacing, layout, and interaction guidelines.
