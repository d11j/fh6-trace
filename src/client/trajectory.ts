import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { IntegratedPoint } from './deadReckoning';

interface SegmentVertexRecord {
  timestampMS: number;
  position: THREE.Vector3;
}

interface TrajectorySegment {
  line: Line2;
  geometry: LineGeometry;
  material: LineMaterial;
  positions: number[];
  colors: number[];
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
  private lineWidth = 5; // pixels
  private debug = true;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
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
    const geometry = new LineGeometry();
    // Pre-initialize geometry buffers so WebGLRenderer initializes instance attributes
    geometry.setPositions([0, 0, 0, 0, 0, 0]);
    geometry.setColors([1, 1, 1, 1, 1, 1]);

    const material = new LineMaterial({
      color: 0xffffff,
      linewidth: this.lineWidth,
      vertexColors: true,
      dashed: false,
      alphaToCoverage: false,
      transparent: true,
      opacity: 0.9,
    });
    material.resolution.set(window.innerWidth, window.innerHeight);

    const line = new Line2(geometry, material);
    line.renderOrder = 1;

    this.scene.add(line);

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
      line,
      geometry,
      material,
      positions: [],
      colors: [],
      vertexRecords: [],
      pointsMesh,
      pointsGeometry,
      pointsMaterial,
    };

    this.segments.push(segment);
    return segment;
  }

  /**
   * Add a new integrated point to the trajectory line & debug glowing points
   */
  public addPoint(pt: IntegratedPoint): void {
    // 1. Handle Rewind rollback
    if (pt.state === 'Rewind') {
      this.rollbackToTimestamp(pt.timestampMS);
      console.log('[trajectory.ts] Rewind: rollbackToTimestamp(' + pt.timestampMS + ')');
      return;
    }

    // 2. Handle Warp or segment split requirement
    if (
      pt.state === 'Warp' ||
      !this.currentSegment ||
      this.currentSegment.vertexRecords.length >= this.maxPointsPerSegment
    ) {
      this.currentSegment = this.createNewSegment();
      console.log('[trajectory.ts] new segment created');
    }

    const seg = this.currentSegment;
    const lastRec = seg.vertexRecords[seg.vertexRecords.length - 1];

    // 3. Deduplication check
    if (lastRec) {
      const dist = pt.position.distanceTo(lastRec.position);
      if (dist < this.minVertexDistance && seg.vertexRecords.length >= 2) {
        // Skip duplicate points when car is stationary or barely moving
        return;
      }
    }

    // 4. Add vertex positions & speed color
    seg.positions.push(pt.position.x, pt.position.y, pt.position.z);
    const color = TrajectoryRenderer.getSpeedColor(pt.speed);
    seg.colors.push(color.r, color.g, color.b);

    seg.vertexRecords.push({
      timestampMS: pt.timestampMS,
      position: pt.position.clone(),
    });

    // 5. Update Debug Glowing Points (輝点) geometry
    if (this.debug) {
      seg.pointsGeometry.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(seg.positions, 3)
      );
      seg.pointsGeometry.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(seg.colors, 3)
      );
      seg.pointsGeometry.computeBoundingSphere();
    }
    // 6. Update LineGeometry (requires at least 2 vertices / 6 numbers)
    if (seg.positions.length >= 6) {
      seg.geometry.setPositions(seg.positions);
      seg.geometry.setColors(seg.colors);
      seg.line.computeLineDistances();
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
          seg.positions.splice(seg.positions.length - 3, 3);
          seg.colors.splice(seg.colors.length - 3, 3);
          removeCount++;
        } else {
          break;
        }
      }

      if (seg.vertexRecords.length === 0) {
        // Remove empty segment
        this.scene.remove(seg.line);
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
        seg.pointsGeometry.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(seg.positions, 3)
        );
        seg.pointsGeometry.setAttribute(
          'color',
          new THREE.Float32BufferAttribute(seg.colors, 3)
        );
        seg.pointsGeometry.computeBoundingSphere();

        if (seg.positions.length >= 6) {
          seg.geometry.setPositions(seg.positions);
          seg.geometry.setColors(seg.colors);
          seg.line.computeLineDistances();
        }
      }
    }
  }

  /**
   * Update resolution on screen resize
   */
  public onWindowResize(width: number, height: number): void {
    for (const seg of this.segments) {
      seg.material.resolution.set(width, height);
    }
  }

  /**
   * Clear all drawn trajectories
   */
  public clear(): void {
    for (const seg of this.segments) {
      this.scene.remove(seg.line);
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
