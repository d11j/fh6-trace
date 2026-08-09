import { describe, it, expect } from 'vitest';
import { parseForzaPacket } from '../../src/server/parser';

describe('parseForzaPacket', () => {
  it('should return null when buffer is shorter than 324 bytes', () => {
    const invalidBuffer = Buffer.alloc(300);
    const result = parseForzaPacket(invalidBuffer);
    expect(result).toBeNull();
  });

  it('should correctly parse a valid 324-byte Forza telemetry packet', () => {
    const buffer = Buffer.alloc(324);

    let offset = 0;
    
    // isRaceOn: 1 (s32/u32)
    buffer.writeUInt32LE(1, offset); offset += 4;
    // timestampMS: 123456 (u32)
    buffer.writeUInt32LE(123456, offset); offset += 4;
    // engineMaxRpm: 8000.0 (f32)
    buffer.writeFloatLE(8000.0, offset); offset += 4;
    // engineIdleRpm: 1000.0 (f32)
    buffer.writeFloatLE(1000.0, offset); offset += 4;
    // currentEngineRpm: 4500.0 (f32)
    buffer.writeFloatLE(4500.0, offset); offset += 4;
    
    // accelerationX/Y/Z
    buffer.writeFloatLE(1.2, offset); offset += 4;
    buffer.writeFloatLE(0.0, offset); offset += 4;
    buffer.writeFloatLE(-0.5, offset); offset += 4;

    // velocityX/Y/Z
    buffer.writeFloatLE(10.0, offset); offset += 4;
    buffer.writeFloatLE(0.0, offset); offset += 4;
    buffer.writeFloatLE(25.0, offset); offset += 4;

    // angularVelocityX/Y/Z
    buffer.writeFloatLE(0.01, offset); offset += 4;
    buffer.writeFloatLE(0.02, offset); offset += 4;
    buffer.writeFloatLE(0.03, offset); offset += 4;

    // yaw, pitch, roll
    buffer.writeFloatLE(0.5, offset); offset += 4; // yaw
    buffer.writeFloatLE(0.1, offset); offset += 4; // pitch
    buffer.writeFloatLE(-0.05, offset); offset += 4; // roll

    // Write dummy data up to positionX (offset 244)
    offset = 244;
    buffer.writeFloatLE(100.5, offset); offset += 4; // positionX
    buffer.writeFloatLE(12.3, offset); offset += 4;  // positionY
    buffer.writeFloatLE(-500.2, offset); offset += 4; // positionZ
    buffer.writeFloatLE(26.9, offset); offset += 4;  // speed

    // Write dummy data up to inputs section (offset 312)
    offset = 312;
    buffer.writeUInt16LE(5, offset); offset += 2; // lapNumber
    buffer.writeUInt8(3, offset); offset += 1;    // racePosition
    buffer.writeUInt8(255, offset); offset += 1;  // accel (100%)
    buffer.writeUInt8(0, offset); offset += 1;    // brake (0%)
    buffer.writeUInt8(0, offset); offset += 1;    // clutch
    buffer.writeUInt8(0, offset); offset += 1;    // handBrake
    buffer.writeUInt8(4, offset); offset += 1;    // gear (4th)
    buffer.writeInt8(-64, offset); offset += 1;   // steer (-50% left)

    const packet = parseForzaPacket(buffer);

    expect(packet).not.toBeNull();
    if (!packet) return;

    expect(packet.isRaceOn).toBe(true);
    expect(packet.timestampMS).toBe(123456);
    expect(packet.engineMaxRpm).toBeCloseTo(8000.0);
    expect(packet.currentEngineRpm).toBeCloseTo(4500.0);
    expect(packet.positionX).toBeCloseTo(100.5);
    expect(packet.positionY).toBeCloseTo(12.3);
    expect(packet.positionZ).toBeCloseTo(-500.2);
    expect(packet.speed).toBeCloseTo(26.9);
    expect(packet.lapNumber).toBe(5);
    expect(packet.racePosition).toBe(3);
    expect(packet.accel).toBe(255);
    expect(packet.brake).toBe(0);
    expect(packet.gear).toBe(4);
    expect(packet.steer).toBe(-64);
  });
});
