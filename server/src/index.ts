import express from 'express';
import cors from 'cors';
import path from 'path';
import { setupWebSocket } from './websocket';
import { setupDatabase } from './database';
import { setupInsightsRoutes } from './insights';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Serve dashboard static files
app.use(express.static(path.join(__dirname, '../../dashboard')));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// API routes
setupInsightsRoutes(app);

// Start server
async function start() {
  // Initialize database
  await setupDatabase();
  
  // Setup WebSocket server
  setupWebSocket();
  
  // Start HTTP server
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log(`📊 Dashboard available at http://localhost:${PORT}`);
    console.log(`🔌 WebSocket server on ws://localhost:8787`);
  });
}

start().catch(console.error);


