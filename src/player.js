import * as THREE from 'three';
export class Player {
  constructor(mesh){
    this.mesh = mesh;
    this.maxSpeed = 20;
    this.accel = 20;
    this.decel = 10;
    this.turnSpeed = Math.PI;
    this.velocity = 0;
    this.radius = 1.2;
    const box = new THREE.Box3().setFromObject(mesh);
    const size = new THREE.Vector3();
    box.getSize(size);
    const halfFootprint = Math.max(size.x, size.z) * 0.5;
    this.radius = Math.max(0.6, halfFootprint * 0.55);
  }


  update(dt, input){
    if(input.forward) this.velocity += this.accel*dt;
    else if(input.back) this.velocity -= this.accel*dt;
    else {
      if(this.velocity > 0) this.velocity = Math.max(0, this.velocity - this.decel*dt);
      else this.velocity = Math.min(0, this.velocity + this.decel*dt);
    }
    this.velocity = Math.max(-this.maxSpeed, Math.min(this.maxSpeed, this.velocity));
    const dirFactor = (Math.abs(this.velocity) > 0.1) ? Math.sign(this.velocity) : 1;
    if(input.left) this.mesh.rotation.y += this.turnSpeed*dt*dirFactor;
    if(input.right) this.mesh.rotation.y -= this.turnSpeed*dt*dirFactor;
    const forwardVec = new THREE.Vector3(0,0,1).applyQuaternion(this.mesh.quaternion);
    this.mesh.position.addScaledVector(forwardVec, this.velocity*dt);
  }
}