import * as THREE from 'three';
import { IntegratedPoint } from './deadReckoning';

interface SegmentVertexRecord {
  timestampMS: number;
  position: THREE.Vector3;
  yaw: number;
  pitch: number;
  roll: number;
}

interface TrajectorySegment {
  mesh: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  material: THREE.MeshBasicMaterial;
  positions: number[];
  colors: number[];
  indices: number[];
  vertexRecords: SegmentVertexRecord[];
  // Debug Glowing Points (輝点)
  pointsMesh: THREE.Points;
  pointsGeometry: THREE.BufferGeometry;
  pointsMaterial: THREE.PointsMaterial;
}

/**
 * Generate soft radial glow texture for debug glowing points (輝点)
 */
function createGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  gradient.addColorStop(0.3, 'rgba(255, 255, 255, 0.8)');
  gradient.addColorStop(0.6, 'rgba(255, 255, 255, 0.3)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);

  return new THREE.CanvasTexture(canvas);
}

const glowTexture = createGlowTexture();

export class TrajectoryRenderer {
  private scene: THREE.Scene;
  private segments: TrajectorySegment[] = [];
  private currentSegment: TrajectorySegment | null = null;
  private minVertexDistance = 0.05; // 5cm deduplication threshold
  private maxPointsPerSegment = 5000; // split to avoid giant geometries
  private ribbonWidth = 1.8; // meters (vehicle track width)
  private debug = false;
  private maxRetentionPoints = 3000; // Default to 3,000 pts retention

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  /**
   * Set maximum retained sample points (0 = Unlimited)
   */
  public setMaxRetentionPoints(points: number): void {
    this.maxRetentionPoints = points;
    console.log(`[trajectory.ts] Retention set to ${points === 0 ? 'Unlimited' : points + ' points'}`);
    this.pruneOldVertices(0);
  }

  public getMaxRetentionPoints(): number {
    return this.maxRetentionPoints;
  }

  /**
   * Calculate speed heatmap color (HSL to RGB) based on speed in m/s
   */
  public static getSpeedColor(speedMs: number): THREE.Color {
    const speedKmh = speedMs * 3.6;
    let hue = 0.6; // Default cyan/blue (216 deg)

    if (speedKmh <= 50) {
      // 0 ~ 50 km/h: Blue (220 deg) to Cyan (180 deg)
      const ratio = speedKmh / 50;
      hue = 0.61 - ratio * 0.11;
    } else if (speedKmh <= 150) {
      // 50 ~ 150 km/h: Green (120 deg) to Yellow (60 deg)
      const ratio = (speedKmh - 50) / 100;
      hue = 0.35 - ratio * 0.18;
    } else {
      // 150 ~ 300+ km/h: Orange (30 deg) to Red (0 deg)
      const ratio = Math.min((speedKmh - 150) / 150, 1.0);
      hue = 0.09 - ratio * 0.09;
    }

    const color = new THREE.Color();
    color.setHSL(hue, 0.95, 0.55);
    return color;
  }

  private createNewSegment(): TrajectorySegment {
    const geometry = new THREE.BufferGeometry();

    const material = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 1;

    this.scene.add(mesh);

    // Create Debug Glowing Points (輝点) object
    const pointsGeometry = new THREE.BufferGeometry();
    const pointsMaterial = new THREE.PointsMaterial({
      size: 0.8,
      sizeAttenuation: true,
      map: glowTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pointsMesh = new THREE.Points(pointsGeometry, pointsMaterial);
    pointsMesh.renderOrder = 2;

    this.scene.add(pointsMesh);

    const segment: TrajectorySegment = {
      mesh,
      geometry,
      material,
      positions: [],
      colors: [],
      indices: [],
      vertexRecords: [],
      pointsMesh,
      pointsGeometry,
      pointsMaterial,
    };

    this.segments.push(segment);
    return segment;
  }

  /**
   * Add a new integrated point with posture (Yaw, Pitch, Roll) to the 3D ribbon trajectory
   */
  public addPoint(pt: IntegratedPoint): void {
    // 1. Handle Warp, Rewind, or segment split requirement (discontinuity jump)
    if (
      pt.state === 'Rewind' ||
      pt.state === 'Warp' ||
      !this.currentSegment ||
      this.currentSegment.vertexRecords.length >= this.maxPointsPerSegment
    ) {
      this.currentSegment = this.createNewSegment();
      console.log(`[trajectory.ts] new segment created (state: ${pt.state})`);
    }

    const seg = this.currentSegment;
    const lastRec = seg.vertexRecords[seg.vertexRecords.length - 1];

    // 2. Deduplication check
    if (lastRec) {
      const dist = pt.position.distanceTo(lastRec.position);
      if (dist < this.minVertexDistance && seg.vertexRecords.length >= 2) {
        // Skip duplicate points when car is stationary or barely moving
        return;
      }
    }

    // 3. Calculate vehicle local right vector using vehicle orientation Euler
    const euler = new THREE.Euler(-pt.pitch, -pt.yaw, pt.roll, 'YXZ');
    const right = new THREE.Vector3(1, 0, 0).applyEuler(euler);
    const halfWidth = this.ribbonWidth * 0.5;

    // Left and Right 3D ribbon vertices
    const leftVertex = pt.position.clone().sub(right.clone().multiplyScalar(halfWidth));
    const rightVertex = pt.position.clone().add(right.clone().multiplyScalar(halfWidth));

    seg.positions.push(leftVertex.x, leftVertex.y, leftVertex.z);
    seg.positions.push(rightVertex.x, rightVertex.y, rightVertex.z);

    const color = TrajectoryRenderer.getSpeedColor(pt.speed);
    seg.colors.push(color.r, color.g, color.b);
    seg.colors.push(color.r, color.g, color.b);

    // Add quad indices (2 triangles) if there is a previous point
    const recordIndex = seg.vertexRecords.length;
    if (recordIndex > 0) {
      const prevL = (recordIndex - 1) * 2;
      const prevR = (recordIndex - 1) * 2 + 1;
      const currL = recordIndex * 2;
      const currR = recordIndex * 2 + 1;

      // Triangle 1 & Triangle 2
      seg.indices.push(prevL, prevR, currL);
      seg.indices.push(prevR, currR, currL);
    }

    seg.vertexRecords.push({
      timestampMS: pt.timestampMS,
      position: pt.position.clone(),
      yaw: pt.yaw,
      pitch: pt.pitch,
      roll: pt.roll,
    });

    // 4. Update BufferGeometry
    seg.geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(seg.positions, 3)
    );
    seg.geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(seg.colors, 3)
    );
    if (seg.indices.length > 0) {
      seg.geometry.setIndex(seg.indices);
    }
    seg.geometry.computeBoundingSphere();

    // 5. Update Debug Glowing Points (輝点) geometry if enabled
    if (this.debug) {
      const centerPositions: number[] = [];
      const centerColors: number[] = [];
      for (let i = 0; i < seg.vertexRecords.length; i++) {
        const rec = seg.vertexRecords[i];
        centerPositions.push(rec.position.x, rec.position.y, rec.position.z);
        centerColors.push(seg.colors[i * 6], seg.colors[i * 6 + 1], seg.colors[i * 6 + 2]);
      }
      seg.pointsGeometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(centerPositions, 3)
      );
      seg.pointsGeometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(centerColors, 3)
      );
      seg.pointsGeometry.computeBoundingSphere();
    }

    // 6. Prune old vertices based on maxRetentionPoints limit
    if (this.maxRetentionPoints > 0) {
      this.pruneOldVertices(pt.timestampMS);
    }
  }

  /**
   * Remove oldest vertices if total accumulated points across all segments exceed maxRetentionPoints
   */
  private pruneOldVertices(_currentTs: number): void {
    if (this.maxRetentionPoints <= 0) return;
    const maxPoints = this.maxRetentionPoints;

    // Count total vertex records across all segments
    let totalPoints = 0;
    for (const seg of this.segments) {
      totalPoints += seg.vertexRecords.length;
    }

    // Remove points from oldest segment until totalPoints <= maxPoints
    while (totalPoints > maxPoints && this.segments.length > 0) {
      const oldestSeg = this.segments[0];

      if (oldestSeg.vertexRecords.length > 0) {
        oldestSeg.vertexRecords.shift();
        oldestSeg.positions.splice(0, 6);
        oldestSeg.colors.splice(0, 6);
        if (oldestSeg.indices.length >= 6) {
          oldestSeg.indices.splice(0, 6);
          // Shift remaining indices down by 2 (2 vertices removed per point)
          for (let idx = 0; idx < oldestSeg.indices.length; idx++) {
            oldestSeg.indices[idx] = Math.max(0, oldestSeg.indices[idx] - 2);
          }
        }
        totalPoints--;

        // Update geometry of affected oldest segment
        if (oldestSeg.vertexRecords.length > 0) {
          oldestSeg.geometry.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(oldestSeg.positions, 3)
          );
          oldestSeg.geometry.setAttribute(
            'color',
            new THREE.Float32BufferAttribute(oldestSeg.colors, 3)
          );
          if (oldestSeg.indices.length > 0) {
            oldestSeg.geometry.setIndex(oldestSeg.indices);
          } else {
            oldestSeg.geometry.setIndex(null);
          }
          oldestSeg.geometry.computeBoundingSphere();
        }
      }

      // Dispose and remove oldest segment if empty
      if (oldestSeg.vertexRecords.length === 0) {
        this.scene.remove(oldestSeg.mesh);
        this.scene.remove(oldestSeg.pointsMesh);
        oldestSeg.geometry.dispose();
        oldestSeg.material.dispose();
        oldestSeg.pointsGeometry.dispose();
        oldestSeg.pointsMaterial.dispose();
        this.segments.shift();
        if (this.currentSegment === oldestSeg) {
          this.currentSegment = this.segments[this.segments.length - 1] || null;
        }
      }
    }
  }

  /**
   * Rollback vertex buffer to points before timestampMS
   */
  private rollbackToTimestamp(targetTs: number): void {
    for (let i = this.segments.length - 1; i >= 0; i--) {
      const seg = this.segments[i];
      let removeCount = 0;

      while (seg.vertexRecords.length > 0) {
        const last = seg.vertexRecords[seg.vertexRecords.length - 1];
        if (last.timestampMS > targetTs) {
          seg.vertexRecords.pop();
          seg.positions.splice(seg.positions.length - 6, 6);
          seg.colors.splice(seg.colors.length - 6, 6);
          if (seg.indices.length >= 6) {
            seg.indices.splice(seg.indices.length - 6, 6);
          }
          removeCount++;
        } else {
          break;
        }
      }

      if (seg.vertexRecords.length === 0) {
        // Remove empty segment
        this.scene.remove(seg.mesh);
        this.scene.remove(seg.pointsMesh);
        seg.geometry.dispose();
        seg.material.dispose();
        seg.pointsGeometry.dispose();
        seg.pointsMaterial.dispose();
        this.segments.splice(i, 1);
        if (this.currentSegment === seg) {
          this.currentSegment = this.segments[this.segments.length - 1] || null;
        }
      } else if (removeCount > 0) {
        seg.geometry.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(seg.positions, 3)
        );
        seg.geometry.setAttribute(
          'color',
          new THREE.Float32BufferAttribute(seg.colors, 3)
        );
        if (seg.indices.length > 0) {
          seg.geometry.setIndex(seg.indices);
        } else {
          seg.geometry.setIndex(null);
        }
        seg.geometry.computeBoundingSphere();
      }
    }
  }

  /**
   * Update resolution on screen resize (no-op for BufferGeometry ribbon mesh)
   */
  public onWindowResize(_width: number, _height: number): void {
    // BufferGeometry / THREE.Mesh does not require screen-resolution uniforms
  }

  /**
   * Clear all drawn trajectories
   */
  public clear(): void {
    for (const seg of this.segments) {
      this.scene.remove(seg.mesh);
      this.scene.remove(seg.pointsMesh);
      seg.geometry.dispose();
      seg.material.dispose();
      seg.pointsGeometry.dispose();
      seg.pointsMaterial.dispose();
    }
    this.segments = [];
    this.currentSegment = null;
  }
}
