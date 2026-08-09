import * as THREE from 'three';
import { ForzaTelemetryPacket } from '../shared/types';

export type TrackingState = 'Normal' | 'Warp' | 'Rewind' | 'Paused';

export interface IntegratedPoint {
  timestampMS: number;
  position: THREE.Vector3; // Scene position (meters, relative to session origin)
  rawPosition: THREE.Vector3; // Raw absolute Forza world position (meters)
  worldVelocity: THREE.Vector3;
  speed: number; // m/s
  state: TrackingState;
  deltaDistance: number;
  yaw: number;
  pitch: number;
  roll: number;
}

/**
 * Absolute World Position Tracker.
 * Directly consumes Forza telemetry absolute world coordinates (positionX, positionY, positionZ)
 * eliminating numerical integration drift.
 */
export class AbsolutePositionTracker {
  private position: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private rawPosition: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private origin: THREE.Vector3 | null = null;
  private worldVelocity: THREE.Vector3 = new THREE.Vector3(0, 0, 0);
  private state: TrackingState = 'Normal';
  private totalDistance = 0; // meters
  private lastTimestampMS: number | null = null;
  private lastPosition: THREE.Vector3 | null = null;
  private lastIsRaceOn: boolean = false;

  constructor() { }

  /**
   * Update tracker position directly from absolute packet world coordinates.
   */
  public update(packet: ForzaTelemetryPacket): IntegratedPoint {
    const currentTs = packet.timestampMS;
    // Forza world Z (+Z North) maps to Three.js -Z (North)
    const rawPos = new THREE.Vector3(packet.positionX, packet.positionY, -packet.positionZ);

    // Compute World Velocity from local velocity and orientation Euler
    const euler = new THREE.Euler(-packet.pitch, -packet.yaw, packet.roll, 'YXZ');
    const localVel = new THREE.Vector3(packet.velocityX, packet.velocityY, -packet.velocityZ);
    this.worldVelocity.copy(localVel).applyEuler(euler);

    // Check if unpaused (race resumed from menu/rewind)
    const wasUnpaused = !this.lastIsRaceOn && packet.isRaceOn;
    this.lastIsRaceOn = packet.isRaceOn;

    // Handle Paused / Menu / Photo mode
    if (!packet.isRaceOn) {
      this.state = 'Paused';
      return {
        timestampMS: currentTs,
        position: this.position.clone(),
        rawPosition: rawPos.clone(),
        worldVelocity: this.worldVelocity.clone(),
        speed: packet.speed,
        state: 'Paused',
        deltaDistance: 0,
        yaw: packet.yaw,
        pitch: packet.pitch,
        roll: packet.roll,
      };
    }

    // First frame initialization (lock session origin at first packet location)
    if (this.lastTimestampMS === null || this.origin === null) {
      this.origin = rawPos.clone();
      this.lastTimestampMS = currentTs;
      this.rawPosition.copy(rawPos);
      this.position.set(0, 0, 0);
      this.lastPosition = this.position.clone();
      this.state = 'Normal';

      const initialPoint: IntegratedPoint = {
        timestampMS: currentTs,
        position: this.position.clone(),
        rawPosition: this.rawPosition.clone(),
        worldVelocity: this.worldVelocity.clone(),
        speed: packet.speed,
        state: 'Normal',
        deltaDistance: 0,
        yaw: packet.yaw,
        pitch: packet.pitch,
        roll: packet.roll,
      };

      return initialPoint;
    }

    // 1. Absolute Position Update
    this.lastTimestampMS = currentTs;
    this.rawPosition.copy(rawPos);
    this.position.copy(rawPos).sub(this.origin);

    // Calculate exact 3D distance moved between frames using absolute coordinates
    const deltaDist = this.lastPosition ? this.position.distanceTo(this.lastPosition) : 0;
    this.lastPosition = this.position.clone();

    // 2. Rewind / Warp Detection
    // If unpaused with a non-trivial jump, or huge single-frame teleport (> 520m for warp, > 15m for rewind, > 5m after pause)
    if (wasUnpaused && deltaDist > 5) {
      this.state = 'Rewind';
    } else if (deltaDist > 520) {
      this.state = 'Warp';
    } else if (deltaDist > 15) {
      this.state = 'Rewind';
    } else {
      this.state = 'Normal';
      this.totalDistance += deltaDist;
    }

    // 3. Handle Warp state (reset session origin to new absolute warp position)
    if (this.state === 'Warp') {
      console.log(`[AbsolutePositionTracker] Warp detected! Jump distance: ${deltaDist.toFixed(2)}m (Threshold: >520m)`);
      this.origin.copy(rawPos);
      this.position.set(0, 0, 0);
      this.lastPosition = this.position.clone();
      this.totalDistance = 0;
    }

    const point: IntegratedPoint = {
      timestampMS: currentTs,
      position: this.position.clone(),
      rawPosition: this.rawPosition.clone(),
      worldVelocity: this.worldVelocity.clone(),
      speed: packet.speed,
      state: this.state,
      deltaDistance: deltaDist,
      yaw: packet.yaw,
      pitch: packet.pitch,
      roll: packet.roll,
    };

    return point;
  }

  public reset(): void {
    this.position.set(0, 0, 0);
    this.rawPosition.set(0, 0, 0);
    this.origin = null;
    this.worldVelocity.set(0, 0, 0);
    this.state = 'Normal';
    this.totalDistance = 0;
    this.lastTimestampMS = null;
    this.lastPosition = null;
  }

  public getPosition(): THREE.Vector3 {
    return this.position.clone();
  }

  public getRawPosition(): THREE.Vector3 {
    return this.rawPosition.clone();
  }

  public getWorldVelocity(): THREE.Vector3 {
    return this.worldVelocity.clone();
  }

  public getState(): TrackingState {
    return this.state;
  }

  public getTotalDistance(): number {
    return this.totalDistance;
  }
}
