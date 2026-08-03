import * as THREE from 'three';

export type MarkerStyle = 'triangle' | 'simpleBox' | 'sportsCar';

export class VehicleMarker {
  public group: THREE.Group;
  public markerMesh: THREE.Object3D | null = null;
  public pointLight: THREE.PointLight;
  private currentStyle: MarkerStyle = 'triangle';

  constructor(initialStyle: MarkerStyle = 'triangle') {
    this.group = new THREE.Group();

    // Subtle glow light attached to marker
    this.pointLight = new THREE.PointLight(0x06b6d4, 1.5, 10);
    this.pointLight.position.set(0, 1.0, 0);
    this.group.add(this.pointLight);

    // Build initial marker mesh
    this.setMarkerStyle(initialStyle);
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
   * Simple 3D Isosceles Triangle (Wedge Pointer) pointing along -Z (Three.js Forward)
   * Base width: 2.0m, Length: 3.5m, Height: 0.4m
   */
  private createIsoscelesTriangleMarker(): THREE.Group {
    const group = new THREE.Group();

    // 1. Extruded 3D Isosceles Triangle Geometry
    // Vertices defined in X-Z plane, with tip pointing toward -Z (0, -2.0)
    const shape = new THREE.Shape();
    const halfWidth = 1.0;
    const frontLength = 2.0;  // Front vertex @ -Z
    const backLength = 1.5;   // Back vertices @ +Z

    shape.moveTo(0, -frontLength);             // Front tip (apex)
    shape.lineTo(-halfWidth, backLength);      // Rear left
    shape.lineTo(halfWidth, backLength);       // Rear right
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
    // Extrude builds along +Z, rotate shape to lay flat on X-Z plane with tip facing -Z
    geometry.rotateX(Math.PI / 2);
    geometry.center(); // Center origin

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

    // 2. Bright tip accent (Front indicator tip)
    const tipGeo = new THREE.ConeGeometry(0.2, 0.6, 16);
    tipGeo.rotateX(-Math.PI / 2); // Point forward (-Z)
    const tipMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    const tipMesh = new THREE.Mesh(tipGeo, tipMat);
    tipMesh.position.set(0, 0.25, -frontLength + 0.1);
    group.add(tipMesh);

    return group;
  }

  /**
   * Simple Box Marker
   */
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

  /**
   * Stylized Sports Car Marker
   */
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

  public setRotation(yaw: number, pitch: number, roll: number): void {
    this.group.rotation.set(pitch, yaw, roll, 'YXZ');
  }

  public getStyle(): MarkerStyle {
    return this.currentStyle;
  }
}
