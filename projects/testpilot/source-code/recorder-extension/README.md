# Browser Flow Recorder

A Chrome extension that captures browser clicks, input changes, and selections for Playwright Test Automation Cockpit. It supports standard Chrome Recorder step types and adds comboboxSelect steps for custom selection controls.

## Install and record

1. Start Playwright Test Automation Cockpit and open http://127.0.0.1:8088/demo-app.html.
2. Open chrome://extensions, enable Developer mode, and choose Load unpacked. Select this recorder-extension folder.
3. Pin the extension, open its popup, and choose Start recording.
4. Complete a flow in the demo app, then choose Stop recording and Download JSON.
5. Upload the downloaded recording in Playwright Test Automation Cockpit to review or generate a test.

## Site scope

The bundled configuration targets the local demo at http://127.0.0.1:8088/*. To record another application, add its URL pattern to both host_permissions and content_scripts.matches in manifest.json, then reload the extension.

## Capture limitations

Closed shadow roots and cross-origin frames are not captured. Input values are recorded after changes; recordings can contain entered form data. Review the downloaded JSON before sharing it. Custom combobox selections inferred from displayed text should be checked against the actual selected value.
