import { createVertexFoldState } from './vertex-fold-engine.js?v=surface2';

// Align the long axis of each strip vertically, then pack disjoint rectangles.
function pack(patches, components) {
  const sheets = components.map(ids => {
    const points = ids.flatMap(i=>Array.from(patches[i].map.values()));
    const mean = axis=>points.reduce((sum,p)=>sum+p[axis],0)/points.length;
    const cx=mean(0), cy=mean(1);
    let xx=0, xy=0, yy=0;
    for(const p of points) {
      const x=p[0]-cx, y=p[1]-cy;
      xx+=x*x; xy+=x*y; yy+=y*y;
    }
    const angle=(Math.PI-Math.atan2(2*xy,xx-yy))/2;
    const c=Math.cos(angle), s=Math.sin(angle);
    let left=Infinity, bottom=Infinity, right=-Infinity, top=-Infinity;
    for(const p of points) {
      const x=p[0]-cx,y=p[1]-cy;
      p[0]=x*c-y*s; p[1]=x*s+y*c;
      left=Math.min(left,p[0]); right=Math.max(right,p[0]);
      bottom=Math.min(bottom,p[1]); top=Math.max(top,p[1]);
    }
    return {points,left,bottom,w:right-left,h:top-bottom};
  }).sort((a,b)=>b.h-a.h);
  const gap=sheets[0].h*.025;
  const width=Math.sqrt(1.6*sheets.reduce((a,r)=>a+(r.w+gap)*(r.h+gap),0));
  let x=0,y=0,row=0;
  for(const r of sheets) {
    if(x && x+r.w>width){x=0;y+=row+gap;row=0;}
    for(const p of r.points){p[0]+=x-r.left;p[1]+=y-r.bottom;}
    x+=r.w+gap;row=Math.max(row,r.h);
  }
}

export function createPanelState(T,{mesh,kind}) {
  mesh.updateWorldMatrix(true,false);
  const inverse=mesh.matrixWorld.clone().invert();
  const torus=kind==='torus';
  const strips=['sphere','hemisphere','elliptical-dome','torus'].includes(kind);
  const hybrid=kind==='csg';
  const local=[];
  const point=(vertices,id)=>local[id]??=vertices[id].clone().applyMatrix4(inverse);
  const eps=1e-6*Math.max(1,mesh.geometry.boundingSphere?.radius||1);
  const caps=new Map();
  function isCap(face,vertices) {
    if(!caps.has(face.id)) {
      const y=point(vertices,face.vertexIds[0]).y;
      caps.set(face.id,face.vertexIds.every(i=>Math.abs(point(vertices,i).y-y)<eps));
    }
    return caps.get(face.id);
  }
  const curved=new Map();
  function hasSmoothNeighbor(face,faces){
    if(!curved.has(face.id))curved.set(face.id,face.links.some(link=>{
      const other=faces[link.a===face.id?link.b:link.a];
      return face.normal.dot(other.normal)>Math.cos(Math.PI/5);
    }));
    return curved.get(face.id);
  }
  function keepLink({a,b,u,v},faces,vertices) {
    const A=faces[a],B=faces[b];
    if(hybrid) {
      // Separate smooth facet runs from the flat walls of a Boolean cut.
      return A.normal.dot(B.normal)>Math.cos(Math.PI/5) || (!hasSmoothNeighbor(A,faces) && !hasSmoothNeighbor(B,faces));
    }
    const p=point(vertices,u),q=point(vertices,v);
    // The torus revolves about Z. Cut along the minor circles.
    if(torus) return Math.abs(p.x*q.y-p.y*q.x)>eps*Math.max(p.length(),q.length());
    if(isCap(A,vertices)||isCap(B,vertices))return false;
    return Math.abs(p.y-q.y)<eps;
  }
  const state=createVertexFoldState(T,mesh,{moveRoots:true,layout:pack,joinBoundary:hybrid,
    keepLink:strips||hybrid?keepLink:undefined});
  state.surface=true;
  state.method=hybrid?'Boolean · panel mesh':strips?'Irisan · aproksimasi':'Bidang datar · engsel';
  state.faces.forEach(f=>{
    f.role=f.parent<0?'base':'lateral';
    if(strips)f.role=f.componentId%2?'top':'base';
  });
  state.area=state.faces.reduce((a,f)=>a+f.area,0);
  state.note=hybrid?'Periksa potongan dan tumpang tindih.':'';
  if(state.topology.boundaryEdges||state.topology.nonManifoldEdges)
    state.note='Mesh terbuka atau non-manifold. Periksa sambungan.';
  return state;
}
