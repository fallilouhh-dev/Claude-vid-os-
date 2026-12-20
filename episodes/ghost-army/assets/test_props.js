import * as W from "./world.js";
export default ({ scene, ink, makeToon, V, THREE }) => {
  const P = {};
  P.rt = W.rubberTank(1); P.rt.position.set(-4, 0, 0); P.rt.rotation.y = 0.6;
  P.st = W.rubberTank(2, true); P.st.position.set(2, 0, 0); P.st.rotation.y = 0.6;
  P.gun = W.fieldGun(1); P.gun.position.set(7, 0, 1); P.gun.rotation.y = -0.8; P.gun.userData.aim(0.15);
  P.lorry = W.soundLorry(1); P.lorry.position.set(-4, 0, -9); P.lorry.rotation.y = 0.9;
  P.plane = W.reconPlane(1); P.plane.position.set(4, 4, -9); P.plane.rotation.y = 0.7;
  P.tree = W.leafTrees([{ x: -10, z: -6 }, { x: 10, z: -7 }]);
  P.hedge = new THREE.Mesh(W.hedgeGeo(14, 2), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })); P.hedge.position.set(0, 0, -14);
  P.fence = W.fence(10); P.fence.position.set(0, 0, 5);
  P.bush = new THREE.Mesh(W.greenBushGeo(3, true), new THREE.MeshStandardMaterial({ vertexColors: true })); P.bush.position.set(-1, 0, 3);
  P.stone = new THREE.Mesh(W.stoneGeo(3, 0.5), new THREE.MeshStandardMaterial({ vertexColors: true })); P.stone.position.set(1, 0.2, 3);
  P.mug = W.mug(); P.mug.position.set(0, 0, 4); P.mug.scale.setScalar(4);
  P.pump = W.handPump(); P.pump.position.set(-1.5, 0, 4); P.pump.scale.setScalar(2);
  P.bridge = W.pontoonBridge(14); P.bridge.position.set(14, 0.3, -6);
  P.water = W.water(30, 30); P.water.position.set(14, 0.05, -6); P.water.userData.update(1);
  for (const k in P) { scene.add(P[k]); ink.tagParts(P[k]); }
  window.P = P; window.W = W;
};
