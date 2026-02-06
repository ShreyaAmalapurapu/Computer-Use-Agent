# Quick Start Guide

## 1. Install Server Dependencies

```bash
cd server
npm install
```

## 2. Create Extension Icons

The extension needs three icon files. Quick option:

1. Visit https://www.favicon-generator.org/
2. Upload any image or use their generator
3. Download the 16x16, 48x48, and 128x128 PNG files
4. Save them as:
   - `extension/icon16.png`
   - `extension/icon48.png`
   - `extension/icon128.png`

Or create simple colored squares as placeholders - the extension will work with any valid PNG files.

## 3. Start the Server

```bash
cd server
npm run dev
```

You should see:
```
✅ Database schema initialized
✅ WebSocket server listening on ws://localhost:8787
🚀 Server running on http://localhost:3000
📊 Dashboard available at http://localhost:3000
🔌 WebSocket server on ws://localhost:8787
```

## 4. Load the Extension

1. Open Chrome
2. Go to `chrome://extensions/`
3. Enable "Developer mode" (top right)
4. Click "Load unpacked"
5. Select the `extension` folder
6. The extension should appear with an icon

## 5. Open Dashboard

Navigate to http://localhost:3000 in your browser.

## 6. Test It

1. Open a few tabs in Chrome
2. Switch between tabs
3. Wait a minute
4. Refresh the dashboard - you should see activity
5. Click "Generate Advice" to test the AI advice endpoint

## Troubleshooting

- **WebSocket connection failed**: Make sure the server is running
- **No events**: Check browser console (F12) for extension errors
- **Extension won't load**: Verify icon files exist and manifest.json is valid
- **Database errors**: Delete `server/data/productivity.db` and restart

## Optional: Add OpenAI API Key

For real AI advice (instead of mock):

1. Get an API key from https://platform.openai.com/api-keys
2. Create `server/.env` file:
   ```
   OPENAI_API_KEY=sk-your-key-here
   ```
3. Restart the server


