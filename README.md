# Productivity Agent MVP

A local-first productivity agent that observes browser activity (Chrome tabs + window focus) and generates AI-powered advice for better focus and tab management.

## Features

- **Browser Telemetry**: Tracks tab lifecycle, focus events, and window changes
- **Privacy-First**: Never records keystrokes or screenshots; redacts sensitive URLs
- **Smart Insights**: Identifies forgotten tabs, rabbit holes, and context switching patterns
- **AI Advice**: Generates actionable recommendations with evidence
- **Local Dashboard**: View insights and manage tabs

## Architecture

```
extension/     - Chrome Extension (Manifest V3)
server/        - Node.js backend with Express + WebSocket + SQLite
dashboard/     - Local web dashboard
```

## Setup

### Prerequisites

- Node.js 18+ and npm
- Chrome or Chromium browser
- (Optional) OpenAI API key for AI advice

### Installation

1. **Install dependencies:**

```bash
# Install server dependencies
cd server
npm install

# Install dashboard dependencies (if using React)
cd ../dashboard
npm install
```

2. **Configure environment (optional):**

```bash
cd server
cp .env.example .env
# Edit .env and add OPENAI_API_KEY if you want AI advice
```

3. **Start the backend server:**

```bash
cd server
npm run dev
# Server runs on http://localhost:3000
# WebSocket server runs on ws://localhost:8787
```

4. **Load the Chrome extension:**

- **Important**: The extension requires icon files. Create three PNG icons:
  - `extension/icon16.png` (16x16)
  - `extension/icon48.png` (48x48)
  - `extension/icon128.png` (128x128)
  
  You can use any simple icon or create placeholders using an online tool like [favicon-generator.org](https://www.favicon-generator.org/).

- Open Chrome and navigate to `chrome://extensions/`
- Enable "Developer mode" (toggle in top right)
- Click "Load unpacked"
- Select the `extension` directory from this repo
- The extension icon should appear in your toolbar

5. **Open the dashboard:**

- Navigate to `http://localhost:3000` in your browser
- You should see the dashboard with your tab activity

## Usage

1. **Extension**: The extension automatically starts tracking when loaded. Click the icon to pause/resume logging.

2. **Dashboard**: 
   - View forgotten tabs (open >48h, inactive >24h, low focus time)
   - See domain time breakdown
   - Click "Generate Advice" for AI-powered recommendations

3. **API Endpoints**:
   - `GET /api/insights` - Get forgotten tabs and metrics
   - `POST /api/advice` - Generate AI advice (requires OPENAI_API_KEY or returns mock)

## Privacy & Safety

- ✅ Never records keystrokes
- ✅ Never captures screenshots (opt-in later)
- ✅ Redacts sensitive URLs (banking/auth domains)
- ✅ All data stored locally in SQLite
- ✅ Pause logging toggle available

## Project Structure

```
.
├── extension/
│   ├── manifest.json
│   ├── background.js
│   ├── content.js
│   └── popup.html
├── server/
│   ├── src/
│   │   ├── index.ts
│   │   ├── websocket.ts
│   │   ├── database.ts
│   │   ├── events.ts
│   │   ├── insights.ts
│   │   └── llm.ts
│   ├── package.json
│   └── tsconfig.json
├── dashboard/
│   ├── index.html
│   ├── styles.css
│   └── app.js
└── README.md
```

## Development

### Server

```bash
cd server
npm run dev      # Development with hot reload
npm run build    # Build TypeScript
npm start        # Run production build
```

### Extension

After making changes to the extension:
1. Go to `chrome://extensions/`
2. Click the refresh icon on the extension card
3. Test your changes

## Troubleshooting

- **WebSocket connection failed**: Ensure the server is running on port 8787
- **No events appearing**: Check browser console (F12) and server logs
- **Extension not loading**: Verify manifest.json is valid MV3 format
- **Database errors**: Delete `server/data/productivity.db` and restart server

## License

MIT

