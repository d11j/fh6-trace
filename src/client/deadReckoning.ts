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

  // History buffer for rewind detection & rollback (max 6000 frames ~ 100s at 60Hz)
  private history: IntegratedPoint[] = [];
  private maxHistorySize = 6000;

  constructor() {}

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

    const timeDiff = currentTs - this.lastTimestampMS;

    // 1. Rewind Detection (time jump backward > 500ms)
    if (timeDiff < -500) {
      this.state = 'Rewind';
      this.lastTimestampMS = currentTs;
      this.rawPosition.copy(rawPos);
      this.position.copy(rawPos).sub(this.origin);
      this.lastPosition = this.position.clone();

      // Rollback history to match current timestamp
      const rollbackIndex = this.history.findIndex((pt) => pt.timestampMS >= currentTs);
      if (rollbackIndex !== -1) {
        this.history = this.history.slice(0, Math.max(1, rollbackIndex));
      }

      return {
        timestampMS: currentTs,
        position: this.position.clone(),
        rawPosition: this.rawPosition.clone(),
        worldVelocity: this.worldVelocity.clone(),
        speed: packet.speed,
        state: 'Rewind',
        deltaDistance: 0,
        yaw: packet.yaw,
        pitch: packet.pitch,
        roll: packet.roll,
      };
    }

    // 2. Duplicate or Out-of-Order UDP packets (timeDiff <= 0)
    if (timeDiff <= 0) {
      this.rawPosition.copy(rawPos);
      this.position.copy(rawPos).sub(this.origin);

      return {
        timestampMS: currentTs,
        position: this.position.clone(),
        rawPosition: this.rawPosition.clone(),
        worldVelocity: this.worldVelocity.clone(),
        speed: packet.speed,
        state: this.state,
        deltaDistance: 0,
        yaw: packet.yaw,
        pitch: packet.pitch,
        roll: packet.roll,
      };
    }

    // 3. Absolute Position Update
    this.lastTimestampMS = currentTs;
    this.rawPosition.copy(rawPos);
    this.position.copy(rawPos).sub(this.origin);

    // Calculate exact 3D distance moved between frames using absolute coordinates
    const deltaDist = this.lastPosition ? this.position.distanceTo(this.lastPosition) : 0;
    this.lastPosition = this.position.clone();

    // 4. Warp Detection (teleport / fast travel > 150m)
    if (deltaDist > 150) {
      this.state = 'Warp';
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
