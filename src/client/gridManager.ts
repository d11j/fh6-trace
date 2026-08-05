import * as THREE from 'three';

export type GridMode = 'dynamic' | 'dual' | 'origin';

export class DynamicGridManager {
  private scene: THREE.Scene;
  
  // Meshes & Objects
  private markerGridGroup: THREE.Group;
  private markerGridMesh: THREE.LineSegments;
  private groundGridMesh: THREE.LineSegments | null = null;
  private dropLineMesh: THREE.Line;
  private groundRingMesh: THREE.Mesh;
  private ticksGroup: THREE.Group;

  // Grid Shader Material
  private gridMaterial: THREE.ShaderMaterial;

  // Configuration
  private mode: GridMode = 'dynamic';
  private showHeightGuide = true;
  private gridExtent = 300; // 300m x 300m
  private stepSize = 10;   // 10m grid cell
  private maxElevationTicks = 50; // max tick marks (50 * 10m = 500m)

  // Reusable tick material
  private tickMaterial: THREE.LineBasicMaterial;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.markerGridGroup = new THREE.Group();

    // 1. Create Grid Shader Material (Smooth Radial Alpha Fade)
    this.gridMaterial = new THREE.ShaderMaterial({
      uniforms: {
        uCenter: { value: new THREE.Vector3(0, 0, 0) },
        uColor: { value: new THREE.Color(0x1e3a8a) },      // Deep blue
        uCenterColor: { value: new THREE.Color(0x06b6d4) }, // Cyan glow
        uRadius: { value: 150.0 }, // Half of gridExtent
        uFadeRadius: { value: 60.0 }
      },
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPos = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPos.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uCenter;
        uniform vec3 uColor;
        uniform vec3 uCenterColor;
        uniform float uRadius;
        uniform float uFadeRadius;
        varying vec3 vWorldPosition;

        void main() {
          float dist = distance(vWorldPosition.xz, uCenter.xz);
          if (dist > uRadius) {
            discard;
          }
          float alpha = 1.0 - smoothstep(uRadius - uFadeRadius, uRadius, dist);
          float centerWeight = 1.0 - smoothstep(0.0, 40.0, dist);
          vec3 col = mix(uColor, uCenterColor, centerWeight * 0.7);
          gl_FragColor = vec4(col, alpha * 0.5);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });

    // 2. Build Grid LineSegments Geometry
    const gridGeometry = this.buildGridGeometry(this.gridExtent, this.stepSize);
    this.markerGridMesh = new THREE.LineSegments(gridGeometry, this.gridMaterial);
    this.markerGridGroup.add(this.markerGridMesh);

    // 3. Ground Plane Grid for Dual Mode
    this.groundGridMesh = new THREE.LineSegments(gridGeometry, this.gridMaterial);
    this.groundGridMesh.visible = false;
    this.scene.add(this.groundGridMesh);

    // 4. Vertical Drop Line (Marker to Ground)
    const dropLineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0)
    ]);
    const dropLineMat = new THREE.LineDashedMaterial({
      color: 0x06b6d4,
      dashSize: 0.8,
      gapSize: 0.4,
      opacity: 0.75,
      transparent: true
    });
    this.dropLineMesh = new THREE.Line(dropLineGeo, dropLineMat);
    this.dropLineMesh.computeLineDistances();
    this.markerGridGroup.add(this.dropLineMesh);

    // 5. Ground Projection Ring
    const ringGeo = new THREE.RingGeometry(1.2, 1.6, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.6,
      depthWrite: false
    });
    this.groundRingMesh = new THREE.Mesh(ringGeo, ringMat);
    this.markerGridGroup.add(this.groundRingMesh);

    // 6. Elevation Ticks Group
    this.ticksGroup = new THREE.Group();
    this.markerGridGroup.add(this.ticksGroup);

    this.tickMaterial = new THREE.LineBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.5
    });

    // Add main grid group to scene
    this.scene.add(this.markerGridGroup);
  }

  /**
   * Build line segment geometry for a square grid of extent x extent meters
   */
  private buildGridGeometry(extent: number, step: number): THREE.BufferGeometry {
    const half = extent / 2;
    const positions: number[] = [];

    for (let i = -half; i <= half; i += step) {
      // Lines parallel to Z axis
      positions.push(i, 0, -half);
      positions.push(i, 0, half);

      // Lines parallel to X axis
      positions.push(-half, 0, i);
      positions.push(half, 0, i);
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    return geometry;
  }

  /**
   * Update grid mode ('dynamic' | 'dual' | 'origin')
   */
  public setGridMode(mode: GridMode): void {
    this.mode = mode;
    if (this.groundGridMesh) {
      this.groundGridMesh.visible = (mode === 'dual');
    }
  }

  public getGridMode(): GridMode {
    return this.mode;
  }

  /**
   * Toggle height drop line and elevation indicators
   */
  public setShowHeightGuide(show: boolean): void {
    this.showHeightGuide = show;
  }

  public getShowHeightGuide(): boolean {
    return this.showHeightGuide;
  }

  /**
   * Update grid position and height indicators based on current vehicle position
   */
  public update(markerPos: THREE.Vector3): void {
    if (this.mode === 'origin') {
      // Classic origin grid fixed at (0, -0.01, 0)
      this.markerGridMesh.position.set(0, -0.01, 0);
      this.gridMaterial.uniforms.uCenter.value.set(0, 0, 0);
      this.dropLineMesh.visible = false;
      this.groundRingMesh.visible = false;
      this.ticksGroup.visible = false;
      if (this.groundGridMesh) this.groundGridMesh.visible = false;
      return;
    }

    // World grid snapping (10m grid snap to prevent line jittering/sliding)
    const snappedX = Math.floor(markerPos.x / this.stepSize) * this.stepSize;
    const snappedZ = Math.floor(markerPos.z / this.stepSize) * this.stepSize;
    const gridY = markerPos.y; // Level with vehicle height

    // 1. Position marker local grid plane
    this.markerGridMesh.position.set(snappedX, gridY, snappedZ);
    this.gridMaterial.uniforms.uCenter.value.set(markerPos.x, gridY, markerPos.z);

    // 2. Position Ground Grid if Dual Mode is enabled
    if (this.mode === 'dual' && this.groundGridMesh) {
      this.groundGridMesh.visible = true;
      this.groundGridMesh.position.set(snappedX, -0.01, snappedZ);
    } else if (this.groundGridMesh) {
      this.groundGridMesh.visible = false;
    }

    // 3. Height Guide & Drop Line
    const height = markerPos.y;
    const isElevated = height > 0.5 && this.showHeightGuide;

    this.dropLineMesh.visible = isElevated;
    this.groundRingMesh.visible = this.showHeightGuide;
    this.ticksGroup.visible = isElevated;

    // Position Ground Ring at (markerPos.x, 0.01, markerPos.z)
    this.groundRingMesh.position.set(markerPos.x, 0.01, markerPos.z);

    if (isElevated) {
      // Update Vertical Drop Line points
      const positions = new Float32Array([
        markerPos.x, 0, markerPos.z,
        markerPos.x, height, markerPos.z
      ]);
      this.dropLineMesh.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      this.dropLineMesh.geometry.computeBoundingSphere();
      this.dropLineMesh.computeLineDistances();

      // Update Elevation Tick Marks (every 10m altitude interval)
      this.updateElevationTicks(markerPos.x, markerPos.z, height);
    }
  }

  /**
   * Dynamically generate or update elevation tick rings along vertical drop line
   */
  private updateElevationTicks(x: number, z: number, totalHeight: number): void {
    // Clear previous tick children & dispose geometries
    while (this.ticksGroup.children.length > 0) {
      const child = this.ticksGroup.children.pop();
      if (child && child instanceof THREE.LineSegments) {
        child.geometry.dispose();
      }
    }

    const tickInterval = 10; // 10m intervals
    const tickRadius = 1.0;  // 1m cross radius
    const count = Math.min(Math.floor(totalHeight / tickInterval), this.maxElevationTicks);

    for (let i = 1; i <= count; i++) {
      const tickY = i * tickInterval;
      if (tickY >= totalHeight - 1.0) break; // Don't place tick too close to car

      // Create a small horizontal plus/cross mark at elevation tickY
      const pts = [
        new THREE.Vector3(x - tickRadius, tickY, z),
        new THREE.Vector3(x + tickRadius, tickY, z),
        new THREE.Vector3(x, tickY, z - tickRadius),
        new THREE.Vector3(x, tickY, z + tickRadius)
      ];

      const tickGeo = new THREE.BufferGeometry().setFromPoints([
        pts[0], pts[1], pts[2], pts[3]
      ]);
      const tickMesh = new THREE.LineSegments(tickGeo, this.tickMaterial);
      this.ticksGroup.add(tickMesh);
    }
  }

  /**
   * Reset grid state to origin
   */
  public reset(): void {
    this.update(new THREE.Vector3(0, 0, 0));
  }
}
