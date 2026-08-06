import * as dgram from 'node:dgram';
import * as http from 'node:http';
import * as path from 'path';
import * as fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ForzaTelemetryPacket,
  TransportMode,
  ServerStatus,
  ServerMessage,
  ClientCommand,
} from '../shared/types.js';
import { parseForzaPacket } from './parser.js';
import { TelemetryRecorder } from './recorder.js';
import { MockTelemetryGenerator } from './mock.js';
import { TelemetryPlayer } from './player.js';

const UDP_PORT = 5300;
const WS_PORT = 8080;
const HTTP_PORT = process.env.PORT
  ? parseInt(process.env.PORT, 10)
  : process.env.HTTP_PORT
  ? parseInt(process.env.HTTP_PORT, 10)
  : 3000;

class TelemetryServer {
  private udpSocket: dgram.Socket | null = null;
  private wss: WebSocketServer | null = null;
  private httpServer: http.Server | null = null;
  private mode: TransportMode = 'realtime'; // Default to Realtime UDP mode
  private recorder: TelemetryRecorder;
  private mockGen: MockTelemetryGenerator;
  private player: TelemetryPlayer;
  private clients: Set<WebSocket> = new Set();
  private sampleLogPath: string;
  private lastReceivedTs: number = -1;
  private parseRateHz: number = 60; // Default 60Hz
  private lastBroadcastWallTime: number = 0;

  constructor() {
    this.recorder = new TelemetryRecorder();
    this.mockGen = new MockTelemetryGenerator();
    this.player = new TelemetryPlayer();

    const logsDir = path.resolve(process.cwd(), 'logs');
    this.sampleLogPath = path.join(logsDir, 'sample_run.jsonl');

    // Create sample log if it does not exist
    if (!fs.existsSync(this.sampleLogPath)) {
      MockTelemetryGenerator.createSampleLogFile(this.sampleLogPath, 35);
    }
  }

  public start(): void {
    const distDir = path.resolve(process.cwd(), 'dist');
    const hasDist = fs.existsSync(distDir);

    this.setupHttpServer(distDir);
    this.setupWebSocketServer();
    this.setupUdpSocket();
    this.switchMode(this.mode);

    console.log(`=======================================================`);
    console.log(` Forza Telemetry Backend Server Started`);
    console.log(` - UDP Listener: dgram on port ${UDP_PORT}`);
    console.log(` - WebSocket Server: ws://localhost:${WS_PORT}`);
    if (hasDist) {
      console.log(` - HTTP Web App: http://localhost:${HTTP_PORT}`);
    } else {
      console.log(` - HTTP Web App: Disabled (Run 'npm run build' to enable)`);
    }
    console.log(` - Initial Mode: ${this.mode.toUpperCase()}`);
    console.log(`=======================================================`);
  }

  private setupHttpServer(distDir: string): void {
    if (!fs.existsSync(distDir)) {
      return;
    }

    const mimeTypes: Record<string, string> = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript; charset=utf-8',
      '.css': 'text/css; charset=utf-8',
      '.json': 'application/json; charset=utf-8',
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
      '.wasm': 'application/wasm',
    };

    this.httpServer = http.createServer((req, res) => {
      try {
        const reqUrl = req.url || '/';
        const cleanUrl = reqUrl.split('?')[0];
        let safePath = path.normalize(cleanUrl).replace(/^(\.\.[\/\\])+/, '');
        if (safePath === '/' || safePath === '\\') {
          safePath = '/index.html';
        }

        let filePath = path.join(distDir, safePath);

        if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
          // SPA Fallback to index.html
          filePath = path.join(distDir, 'index.html');
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] || 'application/octet-stream';

        const stream = fs.createReadStream(filePath);
        res.writeHead(200, { 'Content-Type': contentType });
        stream.pipe(res);
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'text/plain' });
        res.end('Internal Server Error');
      }
    });

    this.httpServer.listen(HTTP_PORT, () => {
      console.log(`[HTTP] Static file server listening on http://localhost:${HTTP_PORT}`);
    });
  }

  private setupWebSocketServer(): void {
    this.wss = new WebSocketServer({ port: WS_PORT });

    this.wss.on('connection', (ws) => {
      this.clients.add(ws);
      console.log(`[WS] Client connected. Total clients: ${this.clients.size}`);

      // Send initial status
      this.sendStatusToClient(ws);

      ws.on('message', (message: string) => {
        try {
          const cmd = JSON.parse(message.toString()) as ClientCommand;
          this.handleClientCommand(cmd, ws);
        } catch (err) {
          console.error('[WS] Failed to parse client command:', err);
        }
      });

      ws.on('close', () => {
        this.clients.delete(ws);
        console.log(`[WS] Client disconnected. Remaining: ${this.clients.size}`);
      });
    });
  }

  private setupUdpSocket(): void {
    this.udpSocket = dgram.createSocket('udp4');

    this.udpSocket.on('error', (err) => {
      console.error('[UDP] Socket error:', err.message);
    });

    this.udpSocket.on('message', (msg) => {
      if (this.mode === 'realtime') {
        const packet = parseForzaPacket(msg);

        if (packet) {
          // 重複パケットは処理しない
          if (this.lastReceivedTs == packet.timestampMS) {
            return;
          }

          this.lastReceivedTs = packet.timestampMS;
          this.processPacket(packet);
        }
      }
    });

    this.udpSocket.bind(UDP_PORT, () => {
      console.log(`[UDP] Socket listening on port ${UDP_PORT}`);
    });
  }

  private handleClientCommand(cmd: ClientCommand, _sender: WebSocket): void {
    console.log('[WS] Command received:', cmd);

    switch (cmd.type) {
      case 'set_mode':
        if (cmd.mode) {
          this.switchMode(cmd.mode);
        }
        break;
      case 'start_recording':
        this.recorder.startRecording();
        this.broadcastStatus();
        break;
      case 'stop_recording': {
        const result = this.recorder.stopRecording();
        this.broadcastStatus();
        if (result.filePath) {
          this.broadcastMessage({
            type: 'recording_stopped',
            message: `Saved ${result.frames} frames to ${path.basename(result.filePath)}`,
            timestamp: Date.now(),
          });
        }
        break;
      }
      case 'set_replay_speed':
        if (cmd.replaySpeed) {
          this.player.setSpeed(cmd.replaySpeed);
        }
        break;
      case 'set_parse_rate':
        if (cmd.parseRate && cmd.parseRate > 0) {
          this.parseRateHz = cmd.parseRate;
          console.log(`[Server] Parse / Broadcast rate set to ${this.parseRateHz} Hz`);
          this.broadcastStatus();
        }
        break;
    }
  }

  public switchMode(newMode: TransportMode): void {
    this.mode = newMode;
    this.mockGen.stop();
    this.player.stop();

    if (newMode === 'mock') {
      this.mockGen.start((packet) => this.processPacket(packet), 60);
    } else if (newMode === 'replay') {
      if (fs.existsSync(this.sampleLogPath)) {
        this.player.loadFile(this.sampleLogPath);
        this.player.start(
          (packet) => this.processPacket(packet),
          () => {
            console.log('[Player] Replay finished. Restarting replay...');
            this.player.start((packet) => this.processPacket(packet));
          }
        );
      }
    }

    this.broadcastStatus();
  }

  private processPacket(packet: ForzaTelemetryPacket): void {
    // 1. Record if active (Full 60Hz precision)
    this.recorder.writePacket(packet);

    // 2. Throttle WebSocket broadcast based on parseRateHz
    const now = Date.now();
    const minIntervalMs = 1000 / Math.max(1, this.parseRateHz);
    if (this.parseRateHz < 60 && now - this.lastBroadcastWallTime < minIntervalMs - 2) {
      return;
    }
    this.lastBroadcastWallTime = now;

    // 3. Broadcast via WebSocket
    const serverMsg: ServerMessage = {
      type: 'telemetry',
      packet,
      timestamp: now,
    };
    const payload = JSON.stringify(serverMsg);

    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }

  private getStatus(): ServerStatus {
    const recStatus = this.recorder.getStatus();
    return {
      mode: this.mode,
      isRecording: recStatus.isRecording,
      recordedFrames: recStatus.frameCount,
      activeConnections: this.clients.size,
      udpPort: UDP_PORT,
      currentReplayFile: this.mode === 'replay' ? path.basename(this.sampleLogPath) : undefined,
      replayProgress: this.mode === 'replay' ? this.player.getProgress() : undefined,
      parseRateHz: this.parseRateHz,
    };
  }

  private broadcastStatus(): void {
    const statusMsg: ServerMessage = {
      type: 'status',
      status: this.getStatus(),
      timestamp: Date.now(),
    };
    this.broadcastMessage(statusMsg);
  }

  private sendStatusToClient(ws: WebSocket): void {
    if (ws.readyState === WebSocket.OPEN) {
      const statusMsg: ServerMessage = {
        type: 'status',
        status: this.getStatus(),
        timestamp: Date.now(),
      };
      ws.send(JSON.stringify(statusMsg));
    }
  }

  private broadcastMessage(msg: ServerMessage): void {
    const payload = JSON.stringify(msg);
    for (const client of this.clients) {
      if (client.readyState === WebSocket.OPEN) {
        client.send(payload);
      }
    }
  }
}

const server = new TelemetryServer();
server.start();
