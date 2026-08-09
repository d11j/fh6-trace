import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TelemetryPlayer } from '../../src/server/player';
import * as fs from 'fs';
import * as path from 'path';

describe('TelemetryPlayer', () => {
  let player: TelemetryPlayer;
  const tempFilePath = path.join(__dirname, '../../logs/test_player_sample.jsonl');

  beforeEach(() => {
    player = new TelemetryPlayer();
    vi.useFakeTimers();

    const dir = path.dirname(tempFilePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const packets = [
      { timestampMS: 1000, speed: 10, isRaceOn: true },
      { timestampMS: 1016, speed: 12, isRaceOn: true },
      { timestampMS: 1032, speed: 15, isRaceOn: true },
    ];
    fs.writeFileSync(tempFilePath, packets.map((p) => JSON.stringify(p)).join('\n') + '\n', 'utf-8');
  });

  afterEach(() => {
    player.stop();
    vi.restoreAllMocks();
    if (fs.existsSync(tempFilePath)) {
      fs.unlinkSync(tempFilePath);
    }
  });

  it('should return false when loading non-existent file', () => {
    const success = player.loadFile('/invalid/non_existent_file.jsonl');
    expect(success).toBe(false);
  });

  it('should load packets successfully from file', () => {
    const success = player.loadFile(tempFilePath);
    expect(success).toBe(true);
    expect(player.getProgress()).toBe(0);
  });

  it('should play loaded packets and invoke callbacks with progress updates', () => {
    player.loadFile(tempFilePath);

    const receivedPackets: any[] = [];
    const onFinish = vi.fn();

    player.start((p) => receivedPackets.push(p), onFinish);

    expect(receivedPackets.length).toBe(1); // First packet played immediately
    expect(player.getIsPlaying()).toBe(true);

    vi.advanceTimersByTime(20); // Advance past 16ms delta
    expect(receivedPackets.length).toBe(2);

    vi.advanceTimersByTime(20); // Advance past second 16ms delta
    expect(receivedPackets.length).toBe(3);
    expect(onFinish).toHaveBeenCalled();
    expect(player.getIsPlaying()).toBe(false);
  });

  it('should respect replaySpeed setting', () => {
    player.loadFile(tempFilePath);

    player.setSpeed(2.0); // 2x speed -> 16ms delay becomes 8ms

    const receivedPackets: any[] = [];
    player.start((p) => receivedPackets.push(p));

    expect(receivedPackets.length).toBe(1);

    vi.advanceTimersByTime(9); // 8ms required for next frame
    expect(receivedPackets.length).toBe(2);
  });

  it('should stop playback when stop() is called', () => {
    player.loadFile(tempFilePath);

    const receivedPackets: any[] = [];
    player.start((p) => receivedPackets.push(p));

    player.stop();
    expect(player.getIsPlaying()).toBe(false);

    vi.advanceTimersByTime(100);
    expect(receivedPackets.length).toBe(1); // No more packets received
  });
});
