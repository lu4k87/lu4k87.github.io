// Pflanzen und Steine des Felds auf das sieben, was im Bild wirkt: sichtbar, im Wasser gespiegelt oder mit Schatten im Bild. Vorher rechnete die Grafik immer das ganze Feld, je Bild dreimal
import * as THREE from 'three';
const M = new THREE.Matrix4(), F = new THREE.Frustum(), K = new THREE.Sphere(), V = new THREE.Vector3(), D = new THREE.Vector3();
export class Sieb {
  constructor(gruppe) {
    this.L = gruppe.children.filter((m) => m.isInstancedMesh && m.count > 3).map((m) => {
      const n = m.count, k = new Float32Array(n * 4);
      m.geometry.boundingSphere || m.geometry.computeBoundingSphere();
      for (let i = 0; i < n; i++) {
        m.getMatrixAt(i, M);
        K.copy(m.geometry.boundingSphere).applyMatrix4(M);
        k.set([K.center.x, K.center.y, K.center.z, K.radius * 1.06], i * 4); // Rand für den Wind
      }
      return { m, n, k, matrix: m.instanceMatrix.array.slice(), farbe: m.instanceColor?.array.slice(), da: new Uint8Array(n).fill(1) };
    });
  }
  /** kamera = Blick, licht = Richtung zur Sonne, mitte + weit = Bereich mit Schatten, wasser = Höhe des Spiegels */
  siebe(kamera, licht, mitte, weit, wasser) {
    F.setFromProjectionMatrix(M.multiplyMatrices(kamera.projectionMatrix, kamera.matrixWorldInverse));
    for (const e of this.L) {
      const { m, k, da } = e;
      let neu = false, z = 0;
      for (let i = 0, j = 0; i < e.n; i++, j += 4) {
        K.center.set(k[j], k[j + 1], k[j + 2]);
        K.radius = k[j + 3];
        let x = F.intersectsSphere(K);
        if (!x) { // Schatten: Abstand zur Mitte quer zum Licht
          D.copy(K.center).sub(mitte);
          x = D.addScaledVector(licht, -D.dot(licht)).lengthSq() < (weit * 1.45 + K.radius) ** 2;
        }
        if (!x) {
          K.center.z = 2 * wasser - K.center.z;
          x = F.intersectsSphere(K);
        }
        if (+x !== da[i]) { da[i] = +x; neu = true; }
        z += +x;
      }
      if (!neu) continue;
      const a = m.instanceMatrix.array, c = m.instanceColor?.array;
      for (let i = 0, o = 0; i < e.n; i++) if (da[i]) {
        a.set(e.matrix.subarray(i * 16, i * 16 + 16), o * 16);
        c?.set(e.farbe.subarray(i * 3, i * 3 + 3), o * 3);
        o++;
      }
      m.count = z;
      m.visible = z > 0;
      m.instanceMatrix.needsUpdate = true;
      if (c) m.instanceColor.needsUpdate = true;
    }
  }
}
