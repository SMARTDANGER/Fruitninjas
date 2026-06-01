import * as THREE from "three";

/**
 * Pooled juice-droplet system. Reuses a fixed set of small spheres so bursts
 * are cheap even when several fruits are sliced at once.
 */
export class JuiceSystem {
  constructor(scene, max = 360) {
    this.scene = scene;
    this.pool = [];
    this.active = [];

    const geo = new THREE.SphereGeometry(1, 7, 7);
    for (let i = 0; i < max; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      this.pool.push(mesh);
    }
  }

  burst(position, color, count = 18, power = 1) {
    const c = new THREE.Color(color);
    for (let i = 0; i < count; i++) {
      const mesh = this.pool.pop();
      if (!mesh) return;
      mesh.visible = true;
      mesh.material.color.copy(c);
      mesh.material.opacity = 1;
      const s = (0.06 + Math.random() * 0.16);
      mesh.scale.setScalar(s);
      mesh.position.copy(position);
      mesh.position.x += (Math.random() - 0.5) * 0.3;
      mesh.position.y += (Math.random() - 0.5) * 0.3;

      const ang = Math.random() * Math.PI * 2;
      const up = Math.random() * 1.6 + 0.2;
      const speed = (2.5 + Math.random() * 5.5) * power;
      mesh.userData.vel = new THREE.Vector3(
        Math.cos(ang) * speed,
        up * speed * 0.5 + 2,
        Math.sin(ang) * speed * 0.6
      );
      mesh.userData.life = 0.7 + Math.random() * 0.5;
      mesh.userData.maxLife = mesh.userData.life;
      mesh.userData.baseScale = s;
      this.active.push(mesh);
    }
  }

  update(dt) {
    const g = -18;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const m = this.active[i];
      const u = m.userData;
      u.vel.y += g * dt;
      m.position.addScaledVector(u.vel, dt);
      u.life -= dt;
      const t = Math.max(u.life / u.maxLife, 0);
      m.material.opacity = t;
      m.scale.setScalar(u.baseScale * (0.4 + t * 0.6));
      if (u.life <= 0 || m.position.y < -9) {
        m.visible = false;
        this.active.splice(i, 1);
        this.pool.push(m);
      }
    }
  }
}
