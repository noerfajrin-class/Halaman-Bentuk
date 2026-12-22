import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createSurfaceFoldState} from '../folding/surface-fold-engine.js';
import {createVertexFoldState} from '../folding/vertex-fold-engine.js';
import {createCurvedSolid} from '../models/curved-solids.js';
const T = await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
for (const kind of ['cylinder','cone','frustum']) {
  for (const [r,h,topRadius,segments] of [[2,4,1,32],[1,8,2,7],[5,.2,1,48],[3,3,3,12],[.1,1,.02,16],[1,2,.999999,5]]) {
    const mesh = new T.Mesh(createCurvedSolid(T,kind,{r,h,topRadius,n:segments,segments}));
    mesh.position.set(3,2,-1);
    mesh.rotation.set(.7,-.5,.3);
    mesh.scale.set(2,1.2,2);
    const state = createSurfaceFoldState(T,{kind,mesh});
    assert.ok(state);
    assert.doesNotMatch(state.getSvg(),/NaN|Infinity/);
    const n = segments%2 ? segments*2 : segments;
    const flat = state.apply(0);
    assert.ok(flat.every(p=>Math.abs(p.y)<1e-9));
    const meshes = state.faces.map(f=>{
      const g = new T.BufferGeometry();
      g.setAttribute('position',new T.BufferAttribute(new Float32Array(f._triangles.length*9),3));
      return new T.Mesh(g);
    });
    for (let i=0;i<=20;i++) {
      const points=state.apply(i/20,meshes);
      for(let j=0;j<=n;j++) assert.ok(Math.abs(points[j].distanceTo(points[j+n+1])-flat[j].distanceTo(flat[j+n+1]))<1e-8);
      for(let j=0;j<state.faces.length-1;j++)
        assert.ok(points[j*(n+1)+n/2].distanceTo(points[2*(n+1)+j*(n+2)+n/2])<1e-8);
    }
    assert.equal(state.validation.status,'Valid');
    const pos=mesh.geometry.attributes.position;
    for(let j=0;j<pos.count;j++){
      const v=new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(mesh.matrixWorld);
      assert.ok(state.vertices.some(p=>p.distanceTo(v)<1e-5),kind);
    }
    assert.deepEqual(state.apply(0),flat);
    mesh.scale.x=3;
    assert.equal(createSurfaceFoldState(T,{kind,mesh}),null);
  }
}
const box=new T.Mesh(new T.BoxGeometry());
assert.equal(createSurfaceFoldState(T,{kind:'box',mesh:box}),null);
const legacy=createVertexFoldState(T,box);
legacy.apply(1);
assert.equal(legacy.validation.status,'Valid');
console.log('18 surface cases and legacy box passed');
