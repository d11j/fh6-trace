import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { MockTelemetryGenerator } from '../../src/server/mock';
import * as fs from 'fs';
import * as path from 'path';

describe('MockTelemetryGenerator', () => {
  let generator: MockTelemetryGenerator;
  const tempLogPath = path.join(__dirname, '../../logs/test_sample_mock.jsonl');

  beforeEach(() => {
    generator = new MockTelemetryGenerator();
    vi.useFakeTimers();
  });

  afterEach(() => {
    generator.stop();
    vi.restoreAllMocks();
    if (fs.existsSync(tempLogPath)) {
      fs.unlinkSync(tempLogPath);
    }
  });

  it('should stream generated mock packets at target frequency', () => {
    const packets: any[] = [];
    const callback = vi.fn((packet) => {
      packets.push(packet);
    });

    generator.start(callback, 60);

    // Advance fake timers by 100ms (~6 frames at 60Hz)
    vi.advanceTimersByTime(100);

    expect(callback).toHaveBeenCalled();
    expect(packets.length).toBeGreaterThanOrEqual(5);

    const firstPacket = packets[0];
    expect(firstPacket.isRaceOn).toBe(true);
    expect(firstPacket.engineMaxRpm).toBe(8500);
    expect(typeof firstPacket.positionX).toBe('number');
    expect(typeof firstPacket.speed).toBe('number');
    expect(firstPacket.speed).toBeGreaterThan(0);
  });

  it('should increment timestamps and update positions over time', () => {
    const packets: any[] = [];
    generator.start((packet) => packets.push(packet), 60);

    vi.advanceTimersByTime(50); // ~3 frames

    expect(packets.length).toBeGreaterThanOrEqual(2);
    const p1 = packets[0];
    const p2 = packets[1];

    expect(p2.timestampMS).toBeGreaterThan(p1.timestampMS);
    expect(p2.currentRaceTime).toBeGreaterThan(p1.currentRaceTime);
  });

  it('should stop generator stream when stop() is called', () => {
    const callback = vi.fn();
    generator.start(callback, 60);

    vi.advanceTimersByTime(50);
    const callCountBefore = callback.mock.calls.length;

    generator.stop();

    vi.advanceTimersByTime(100);
    const callCountAfter = callback.mock.calls.length;

    expect(callCountAfter).toBe(callCountBefore);
  });

  it('should generate a valid JSONL sample log file via createSampleLogFile()', () => {
    vi.useRealTimers();

    MockTelemetryGenerator.createSampleLogFile(tempLogPath, 1); // 1 second = 60 frames

    expect(fs.existsSync(tempLogPath)).toBe(true);

    const content = fs.readFileSync(tempLogPath, 'utf-8');
    const lines = content.trim().split('\n');

    expect(lines.length).toBe(60);

    const parsedFirstLine = JSON.parse(lines[0]);
    expect(parsedFirstLine.isRaceOn).toBe(true);
    expect(parsedFirstLine.timestampMS).toBeDefined();
    expect(parsedFirstLine.positionX).toBeDefined();
  });
});
