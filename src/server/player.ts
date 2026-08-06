import * as fs from 'fs';
import { ForzaTelemetryPacket } from '../shared/types.js';

export class TelemetryPlayer {
  private packets: ForzaTelemetryPacket[] = [];
  private isPlaying = false;
  private currentIndex = 0;
  private timerId: NodeJS.Timeout | null = null;
  private replaySpeed = 1.0;
  private onPacketCallback: ((packet: ForzaTelemetryPacket) => void) | null = null;
  private onFinishCallback: (() => void) | null = null;

  constructor() {}

  public loadFile(filePath: string): boolean {
    this.stop();
    this.packets = [];
    this.currentIndex = 0;

    if (!fs.existsSync(filePath)) {
      console.error(`[Player] File not found: ${filePath}`);
      return false;
    }

    try {
      const fileContent = fs.readFileSync(filePath, 'utf-8');
      const lines = fileContent.split('\n');

      for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed) {
          try {
            const packet = JSON.parse(trimmed) as ForzaTelemetryPacket;
            this.packets.push(packet);
          } catch {
            // Ignore malformed lines
          }
        }
      }

      console.log(`[Player] Loaded ${this.packets.length} packets from ${filePath}`);
      return this.packets.length > 0;
    } catch (err) {
      console.error(`[Player] Error reading file ${filePath}:`, err);
      return false;
    }
  }

  public start(
    onPacket: (packet: ForzaTelemetryPacket) => void,
    onFinish?: () => void
  ): void {
    if (this.packets.length === 0) {
      console.warn('[Player] No packets loaded to play.');
      return;
    }

    this.stop();
    this.onPacketCallback = onPacket;
    this.onFinishCallback = onFinish || null;
    this.isPlaying = true;
    this.currentIndex = 0;

    this.playNextPacket();
  }

  public setSpeed(speed: number): void {
    this.replaySpeed = Math.max(0.25, Math.min(speed, 5.0));
  }

  private playNextPacket(): void {
    if (!this.isPlaying || this.currentIndex >= this.packets.length) {
      this.isPlaying = false;
      if (this.onFinishCallback) {
        this.onFinishCallback();
      }
      return;
    }

    const currentPacket = this.packets[this.currentIndex];
    if (this.onPacketCallback) {
      this.onPacketCallback(currentPacket);
    }

    this.currentIndex++;

    if (this.currentIndex < this.packets.length) {
      const nextPacket = this.packets[this.currentIndex];
      let deltaMs = nextPacket.timestampMS - currentPacket.timestampMS;
      if (deltaMs <= 0 || deltaMs > 1000) {
        deltaMs = 16; // Fallback 60Hz interval
      }

      const scheduledDelay = Math.max(1, Math.floor(deltaMs / this.replaySpeed));
      this.timerId = setTimeout(() => this.playNextPacket(), scheduledDelay);
    } else {
      this.isPlaying = false;
      if (this.onFinishCallback) {
        this.onFinishCallback();
      }
    }
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public getProgress(): number {
    if (this.packets.length === 0) return 0;
    return this.currentIndex / this.packets.length;
  }

  public getIsPlaying(): boolean {
    return this.isPlaying;
  }
}
