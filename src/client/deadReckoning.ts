import * as THREE from 'three';
import { ForzaTelemetryPacket } from '../shared/types';

export type TrackingState = 'Normal' | 'Warp' | 'Rewind';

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
 * eliminating numerical dead-reckoning integration drift.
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

  // History buffer for rewind detection & rollback (max 6000 frames ~ 100s at 60Hz)
  private history: IntegratedPoint[] = [];
  private maxHistorySize = 6000;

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

      this.addHistoryPoint(initialPoint);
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
    // If unpaused with a non-trivial jump, or huge single-frame teleport (> 150m for warp, > 8m after pause for rewind)
    if (wasUnpaused && deltaDist > 5) {
      this.state = 'Rewind';
    } else if (deltaDist > 100) {
      this.state = 'Warp';
    } else if (deltaDist > 15) {
      this.state = 'Rewind';
    } else {
      this.state = 'Normal';
      this.totalDistance += deltaDist;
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

    this.addHistoryPoint(point);
    return point;
  }

  private addHistoryPoint(pt: IntegratedPoint): void {
    this.history.push(pt);
    if (this.history.length > this.maxHistorySize) {
      this.history.shift();
    }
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
    this.history = [];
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

// Aliases for backward compatibility
export { AbsolutePositionTracker as DeadReckoningIntegrator };
export type DeadReckoningState = TrackingState;
