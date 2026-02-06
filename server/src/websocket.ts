import { WebSocketServer, WebSocket } from 'ws';
import { processEvent } from './events';

const WS_PORT = parseInt(process.env.WS_PORT || '8787');

let wss: WebSocketServer | null = null;

export function setupWebSocket() {
  wss = new WebSocketServer({ port: WS_PORT });

  wss.on('connection', (ws: WebSocket) => {
    console.log('🔌 New WebSocket connection');

    ws.on('message', (data: Buffer) => {
      try {
        const event = JSON.parse(data.toString());
        
        // Validate event structure
        if (!event.ts || !event.type || !event.payload) {
          console.warn('Invalid event format:', event);
          return;
        }

        // Process event
        processEvent(event);
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
      }
    });

    ws.on('close', () => {
      console.log('🔌 WebSocket connection closed');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  console.log(`✅ WebSocket server listening on ws://localhost:${WS_PORT}`);
}

export function closeWebSocket() {
  if (wss) {
    wss.close();
    wss = null;
  }
}


