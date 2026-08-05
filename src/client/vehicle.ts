import * as THREE from 'three';

export type MarkerStyle = 'triangle' | 'simpleBox' | 'sportsCar';

export class VehicleMarker {
  public group: THREE.Group;
  public markerMesh: THREE.Object3D | null = null;
  public pointLight: THREE.PointLight;

  // Vector Arrow Helpers (Phase 2)
  public velocityArrow: THREE.ArrowHelper;
  public accelArrow: THREE.ArrowHelper;
  private vectorsVisible = true;

  private currentStyle: MarkerStyle = 'triangle';

  constructor(initialStyle: MarkerStyle = 'triangle') {
    this.group = new THREE.Group();

    // Subtle glow light attached to marker
    this.pointLight = new THREE.PointLight(0x06b6d4, 1.5, 10);
    this.pointLight.position.set(0, 1.0, 0);
    this.group.add(this.pointLight);

    // Build initial marker mesh
    this.setMarkerStyle(initialStyle);

    // Initialize Arrow Helpers
    // Velocity Vector Arrow (Cyan)
    this.velocityArrow = new THREE.ArrowHelper(
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 0.5, 0),
      5,
      0x06b6d4,
      1,
      0.5
    );
    this.group.add(this.velocityArrow);

    // Acceleration Vector Arrow (Amber/Orange)
    this.accelArrow = new THREE.ArrowHelper(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(0, 0.6, 0),
      5,
      0xf59e0b,
      1,
      0.5
    );
    this.group.add(this.accelArrow);
  }

  /**
   * Switch the visual marker style dynamically
   */
  public setMarkerStyle(style: MarkerStyle): void {
    if (this.markerMesh) {
      this.group.remove(this.markerMesh);
      this.markerMesh = null;
    }

    this.currentStyle = style;
    switch (style) {
      case 'triangle':
        this.markerMesh = this.createIsoscelesTriangleMarker();
        break;
      case 'simpleBox':
        this.markerMesh = this.createSimpleBoxMarker();
        break;
      case 'sportsCar':
        this.markerMesh = this.createSportsCarMarker();
        break;
    }

    if (this.markerMesh) {
      this.group.add(this.markerMesh);
    }
  }

  /**
   * Update vehicle posture rotation (Yaw, Pitch, Roll in radians)
   * Note: Forza coordinate conventions:
   * Yaw (heading around Y-axis), Pitch (elevation around X-axis), Roll (bank around Z-axis)
   */
  public setRotation(yaw: number, pitch: number, roll: number): void {
    // Invert Pitch & Yaw: Forza positive Pitch (nose UP) -> -X in Three.js, Forza Yaw -> -Y in Three.js right-hand frame
    this.group.rotation.set(-pitch, -yaw, roll, 'YXZ');
  }

  /**
   * Update Vector Arrows in 3D Space
   */
  public updateVectors(
    vx: number, vy: number, vz: number,
    ax: number, ay: number, az: number
  ): void {
    if (!this.vectorsVisible) return;

    // Velocity Vector (Local coordinates: Forza +Z forward maps to Three.js -Z forward)
    const velVec = new THREE.Vector3(vx, vy, -vz);
    const velMag = velVec.length();
    if (velMag > 0.1) {
      this.velocityArrow.visible = true;
      this.velocityArrow.setDirection(velVec.clone().normalize());
      // Scale length proportionally (e.g. 10 m/s = 5m arrow length)
      this.velocityArrow.setLength(Math.min(velMag * 0.3, 15), 1, 0.5);
    } else {
      this.velocityArrow.visible = false;
    }

    // Acceleration Vector (Local coordinates: Forza +Z forward maps to Three.js -Z forward)
    const accelVec = new THREE.Vector3(ax, ay, -az);
    const accelMag = accelVec.length();
    if (accelMag > 0.5) {
      this.accelArrow.visible = true;
      this.accelArrow.setDirection(accelVec.clone().normalize());
      this.accelArrow.setLength(Math.min(accelMag * 0.4, 12), 1, 0.4);
    } else {
      this.accelArrow.visible = false;
    }
  }

  public setVectorsVisible(visible: boolean): void {
    this.vectorsVisible = visible;
    this.velocityArrow.visible = visible;
    this.accelArrow.visible = visible;
  }

  /**
   * Simple 3D Isosceles Triangle (Wedge Pointer) pointing along -Z
   */
  private createIsoscelesTriangleMarker(): THREE.Group {
    const group = new THREE.Group();

    const shape = new THREE.Shape();
    const halfWidth = 1.0;
    const frontLength = 2.0;
    const backLength = 1.5;

    shape.moveTo(0, -frontLength);
    shape.lineTo(-halfWidth, backLength);
    shape.lineTo(halfWidth, backLength);
    shape.closePath();

    const extrudeSettings = {
      depth: 0.4,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05,
    };

    const geometry = new THREE.ExtrudeGeometry(shape, extrudeSettings);
    geometry.rotateX(Math.PI / 2);
    geometry.center();

    const material = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      metalness: 0.6,
      roughness: 0.2,
      emissive: 0x0284c7,
      emissiveIntensity: 0.3,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.y = 0.25;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);

    const tipGeo = new THREE.ConeGeometry(0.2, 0.6, 16);
    tipGeo.rotateX(-Math.PI / 2);
    const tipMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.position.set(0, 0.25, -frontLength + 0.1);
    group.add(tipMesh);

    return group;
  }

  private createSimpleBoxMarker(): THREE.Group {
    const group = new THREE.Group();
    const geo = new THREE.BoxGeometry(1.6, 0.6, 3.2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      metalness: 0.5,
      roughness: 0.3,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = 0.3;
    mesh.castShadow = true;
    group.add(mesh);
    return group;
  }

  private createSportsCarMarker(): THREE.Group {
    const group = new THREE.Group();

    const bodyGeometry = new THREE.BoxGeometry(1.8, 0.6, 4.0);
    const bodyMaterial = new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      metalness: 0.8,
      roughness: 0.2,
      emissive: 0x0284c7,
      emissiveIntensity: 0.2,
    });
    const bodyMesh = new THREE.Mesh(bodyGeometry, bodyMaterial);
    bodyMesh.position.y = 0.3;
    bodyMesh.castShadow = true;
    group.add(bodyMesh);

    const cabinGeo = new THREE.BoxGeometry(1.4, 0.5, 2.0);
    const cabinMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.9,
      roughness: 0.1,
      transparent: true,
      opacity: 0.85,
    });
    const cabinMesh = new THREE.Mesh(cabinGeo, cabinMat);
    cabinMesh.position.set(0, 0.75, -0.3);
    group.add(cabinMesh);

    const headlightGeo = new THREE.BoxGeometry(1.6, 0.15, 0.1);
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const headlights = new THREE.Mesh(headlightGeo, headlightMat);
    headlights.position.set(0, 0.4, -2.01);
    group.add(headlights);

    const taillightGeo = new THREE.BoxGeometry(1.6, 0.15, 0.1);
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const taillights = new THREE.Mesh(taillightGeo, taillightMat);
    taillights.position.set(0, 0.4, 2.01);
    group.add(taillights);

    return group;
  }

  public addToScene(scene: THREE.Scene): void {
    scene.add(this.group);
  }

  public setPosition(x: number, y: number, z: number): void {
    this.group.position.set(x, y, z);
  }

  public getStyle(): MarkerStyle {
    return this.currentStyle;
  }
}
