import * as fs from 'fs';
import * as path from 'path';
import { ForzaTelemetryPacket } from '../shared/types.js';

export class TelemetryRecorder {
  private isRecording = false;
  private writeStream: fs.WriteStream | null = null;
  private frameCount = 0;
  private currentFilePath = '';
  private logsDir: string;

  constructor(logsDir?: string) {
    this.logsDir = logsDir || path.resolve(process.cwd(), 'logs');
  }

  public startRecording(): string {
    if (this.isRecording) {
      return this.currentFilePath;
    }

    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true });
    }

    const timestampStr = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `telemetry_${timestampStr}.jsonl`;
    this.currentFilePath = path.join(this.logsDir, fileName);

    this.writeStream = fs.createWriteStream(this.currentFilePath, { flags: 'a' });
    this.isRecording = true;
    this.frameCount = 0;

    console.log(`[Recorder] Started recording to ${this.currentFilePath}`);
    return this.currentFilePath;
  }

  public writePacket(packet: ForzaTelemetryPacket): void {
    if (!this.isRecording || !this.writeStream) return;

    this.writeStream.write(JSON.stringify(packet) + '\n');
    this.frameCount++;
  }

  public stopRecording(): { filePath: string; frames: number } {
    if (!this.isRecording || !this.writeStream) {
      return { filePath: '', frames: 0 };
    }

    const result = {
      filePath: this.currentFilePath,
      frames: this.frameCount,
    };

    this.writeStream.end();
    this.writeStream = null;
    this.isRecording = false;

    console.log(`[Recorder] Stopped recording. Saved ${this.frameCount} frames to ${this.currentFilePath}`);
    return result;
  }

  public getStatus(): { isRecording: boolean; frameCount: number; currentFilePath: string } {
    return {
      isRecording: this.isRecording,
      frameCount: this.frameCount,
      currentFilePath: this.currentFilePath,
    };
  }
}
