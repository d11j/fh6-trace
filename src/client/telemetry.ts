import {
  ForzaTelemetryPacket,
  ServerMessage,
  ServerStatus,
  ClientCommand,
  TransportMode,
} from '../shared/types';

export class TelemetryClient {
  private ws: WebSocket | null = null;
  private wsUrl: string;
  private isConnected = false;

  // Packet statistics
  private packetCount = 0;
  private lastHzCheck = performance.now();
  private packetRateHz = 0;
  private lastTimestampMS = 0;
  private deltaT = 0; // ms

  // Callbacks
  private onTelemetryCallback: ((packet: ForzaTelemetryPacket, deltaT: number) => void) | null = null;
  private onStatusCallback: ((status: ServerStatus) => void) | null = null;
  private onConnectionChangeCallback: ((connected: boolean) => void) | null = null;

  constructor(url = 'ws://localhost:8080') {
    this.wsUrl = url;
  }

  public connect(): void {
    try {
      this.ws = new WebSocket(this.wsUrl);

      this.ws.onopen = () => {
        this.isConnected = true;
        console.log('[TelemetryClient] Connected to WebSocket server at', this.wsUrl);
        if (this.onConnectionChangeCallback) {
          this.onConnectionChangeCallback(true);
        }
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as ServerMessage;
          this.handleServerMessage(msg);
        } catch (err) {
          console.error('[TelemetryClient] Failed to parse message:', err);
        }
      };

      this.ws.onclose = () => {
        this.isConnected = false;
        console.log('[TelemetryClient] Connection closed. Retrying in 3s...');
        if (this.onConnectionChangeCallback) {
          this.onConnectionChangeCallback(false);
        }
        setTimeout(() => this.connect(), 3000);
      };

      this.ws.onerror = (err) => {
        console.error('[TelemetryClient] WebSocket error:', err);
      };
    } catch (err) {
      console.error('[TelemetryClient] Failed to connect:', err);
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    if (msg.type === 'telemetry' && msg.packet) {
      this.updateStats(msg.packet);
      if (this.onTelemetryCallback) {
        this.onTelemetryCallback(msg.packet, this.deltaT);
      }
    } else if (msg.type === 'status' && msg.status) {
      if (this.onStatusCallback) {
        this.onStatusCallback(msg.status);
      }
    }
  }

  private updateStats(packet: ForzaTelemetryPacket): void {
    this.packetCount++;
    const now = performance.now();

    // Hz calculation
    if (now - this.lastHzCheck >= 1000) {
      this.packetRateHz = Math.round((this.packetCount * 1000) / (now - this.lastHzCheck));
      this.packetCount = 0;
      this.lastHzCheck = now;
    }

    // Delta t calculation
    if (this.lastTimestampMS > 0 && packet.timestampMS >= this.lastTimestampMS) {
      this.deltaT = packet.timestampMS - this.lastTimestampMS;
    } else {
      this.deltaT = 16.6; // Default 60Hz fallback
    }
    this.lastTimestampMS = packet.timestampMS;
  }

  public onTelemetry(callback: (packet: ForzaTelemetryPacket, deltaT: number) => void): void {
    this.onTelemetryCallback = callback;
  }

  public onStatus(callback: (status: ServerStatus) => void): void {
    this.onStatusCallback = callback;
  }

  public onConnectionChange(callback: (connected: boolean) => void): void {
    this.onConnectionChangeCallback = callback;
  }

  public setMode(mode: TransportMode): void {
    this.sendCommand({ type: 'set_mode', mode });
  }

  public startRecording(): void {
    this.sendCommand({ type: 'start_recording' });
  }

  public stopRecording(): void {
    this.sendCommand({ type: 'stop_recording' });
  }

  public setParseRate(rate: number): void {
    this.sendCommand({ type: 'set_parse_rate', parseRate: rate });
  }

  private sendCommand(cmd: ClientCommand): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(cmd));
    }
  }

  public getStats(): { hz: number; deltaT: number; isConnected: boolean } {
    return {
      hz: this.packetRateHz,
      deltaT: this.deltaT,
      isConnected: this.isConnected,
    };
  }
}
