import * as dgram from 'node:dgram';
import * as path from 'path';
import * as fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import {
  ForzaTelemetryPacket,
  TransportMode,
  ServerStatus,
  ServerMessage,
  ClientCommand,
} from '../shared/types';
import { parseForzaPacket } from './parser';
import { TelemetryRecorder } from './recorder';
import { MockTelemetryGenerator } from './mock';
import { TelemetryPlayer } from './player';

const UDP_PORT = 5300;
const WS_PORT = 8080;

class TelemetryServer {
  private udpSocket: dgram.Socket | null = null;
  private wss: WebSocketServer | null = null;
  private mode: TransportMode = 'mock'; // Default to mock mode for easy out-of-the-box testing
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
    this.setupWebSocketServer();
    this.setupUdpSocket();
    this.switchMode(this.mode);

    console.log(`=======================================================`);
    console.log(` Forza Telemetry Backend Server Started`);
    console.log(` - UDP Listener: dgram on port ${UDP_PORT}`);
    console.log(` - WebSocket Server: ws://localhost:${WS_PORT}`);
    console.log(` - Initial Mode: ${this.mode.toUpperCase()}`);
    console.log(`=======================================================`);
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
