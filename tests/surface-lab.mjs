import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {createSurfaceLabState} from '../folding/surface-lab.js';
import {createParametricGeometry,PARAMETRIC_MODEL_KINDS} from '../models/parametric-models.js';
const T=await import(process.argv[2]?pathToFileURL(process.argv[2]).href:'three');
const dims={r:2,w:4,d:3,h:4,rx:2,ry:1.5,tube:.5,wall:.35,topRadius:1.2,n:5,segments:32,verticalSegments:16,horizontalSegments:12,domeVerticalSegments:6};
for(const kind of [...PARAMETRIC_MODEL_KINDS,'csg']){
  const geo=createParametricGeometry(T,kind==='csg'?'pipe':kind,dims);
  const mesh=new T.Mesh(geo);
  mesh.position.set(2,3,-1); mesh.rotation.set(.3,.5,-.7);
  mesh.scale.set(1.2,.9,1.2);
  const state=createSurfaceLabState(T,{kind,mesh,dims});
  const svg=state.getSvg();
  assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
  assert.ok(svg.includes('cm"')&&state.area>0);
  const meshes=state.faces.map(f=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(f._triangles.length*9),3));
    return new T.Mesh(g);
  });
  for(const t of [0,.33,.75,1,0]){
    const matrices=state.apply(t,meshes);
    if(state.treeLinks)for(const {parent,child,u,v} of state.treeLinks)for(const id of [u,v]){
      const position=i=>{
        const [x,y]=state.faces[i].map.get(id);
        return new T.Vector3(x,0,-y).applyMatrix4(matrices[i]);
      };
      assert.ok(position(parent).distanceTo(position(child))<1e-4,kind+' hinge');
    }
    for(const [i,f] of state.faces.entries()){
      const attr=meshes[i].geometry.attributes.position;
      let j=0;
      for(const tri of f._triangles)for(const id of tri.ids){
        const p=new T.Vector3().fromBufferAttribute(attr,j++);
        assert.ok(Number.isFinite(p.length()));
        const [x,y]=f.map.get(id);
        if(t===0)assert.ok(p.distanceTo(new T.Vector3(x,0,-y))<1e-4,kind+' flat');
        if(t===1)assert.ok(p.distanceTo(state.vertices[id])<1e-4,kind+' target');
      }
    }
    if(t===1)assert.equal(state.validation.status,'Valid',kind);
  }
  console.log(kind,state.faces.length,state.components?.length??'-',state.note||'');
}

for(const kind of ['sphere','hemisphere','elliptical-dome','torus']){
  for(const n of [7,72]){
    const params={...dims,segments:n,horizontalSegments:n,verticalSegments:36,domeVerticalSegments:36};
    const mesh=new T.Mesh(createParametricGeometry(T,kind,params));
    const state=createSurfaceLabState(T,{kind,mesh,dims:params});
    const cap=kind==='hemisphere'||kind==='elliptical-dome';
    assert.equal(state.components.length,n+Number(cap),kind);
    state.apply(1);
    assert.equal(state.validation.status,'Valid',kind);
  }
}
console.log('Odd and maximum strip counts passed');
