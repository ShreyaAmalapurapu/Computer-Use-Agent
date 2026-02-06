# Project Structure

```
Computer-Use-Agent/
├── README.md                    # Main documentation
├── QUICKSTART.md                # Quick setup guide
├── PROJECT_STRUCTURE.md         # This file
├── .gitignore                   # Git ignore rules
│
├── extension/                   # Chrome Extension (Manifest V3)
│   ├── manifest.json            # Extension manifest
│   ├── background.js            # Service worker (tab/window tracking)
│   ├── popup.html               # Extension popup UI
│   ├── popup.js                 # Popup logic
│   ├── content.js               # Content script (minimal for MVP)
│   ├── ICONS_README.md          # Icon setup instructions
│   ├── icon16.png               # [REQUIRED] 16x16 icon
│   ├── icon48.png               # [REQUIRED] 48x48 icon
│   └── icon128.png              # [REQUIRED] 128x128 icon
│
├── server/                      # Node.js Backend (TypeScript)
│   ├── package.json             # Dependencies and scripts
│   ├── tsconfig.json            # TypeScript configuration
│   ├── .env.example             # Environment variables template
│   └── src/
│       ├── index.ts             # Express server entry point
│       ├── database.ts          # SQLite setup and schema
│       ├── websocket.ts         # WebSocket server
│       ├── events.ts            # Event processing and tab metrics
│       ├── insights.ts          # Insights API and heuristics
│       └── llm.ts               # OpenAI integration with fallback
│
└── dashboard/                   # Web Dashboard
    ├── index.html               # Dashboard HTML
    ├── styles.css               # Dashboard styles
    └── app.js                   # Dashboard JavaScript
```

## Key Files Explained

### Extension
- **background.js**: Tracks tab lifecycle, window focus, sends events via WebSocket
- **manifest.json**: MV3 configuration with required permissions
- **popup.html/js**: Simple UI to pause/resume logging

### Server
- **index.ts**: Express server on port 3000, serves dashboard and API
- **database.ts**: SQLite schema (events, tabs, sessions tables)
- **websocket.ts**: WebSocket server on port 8787 for real-time events
- **events.ts**: Processes events, computes tab metrics (age, focus time, etc.)
- **insights.ts**: Identifies forgotten tabs, generates insights API
- **llm.ts**: OpenAI integration with mock fallback

### Dashboard
- **index.html**: Main dashboard UI
- **app.js**: Fetches insights, renders forgotten tabs, generates advice
- **styles.css**: Clean, modern styling

## Data Flow

1. **Extension** → Tracks tab events → **WebSocket** → **Backend**
2. **Backend** → Stores events in **SQLite** → Computes metrics
3. **Dashboard** → Fetches insights via **REST API** → Displays recommendations
4. **User** → Clicks "Generate Advice" → **LLM API** → Returns actionable advice

## Database Schema

- **events**: Append-only log of all events
- **tabs**: Computed state per tab (age, focus time, etc.)
- **sessions**: Focus intervals for detailed analysis


