const PI = Math.PI;

export function recognizeSurface({kind, mesh}) {
  if (!['cylinder','cone','frustum'].includes(kind)) return null;
  const p = mesh.geometry.parameters;
  if (!p || p.openEnded || p.thetaLength !== 2*PI) return null;
  const bottom = p.radiusBottom ?? p.radius;
  const top = p.radiusTop ?? 0;
  const n = Math.floor(p.radialSegments);
  mesh.updateWorldMatrix(true, false);
  const s = mesh.getWorldScale(mesh.scale.clone());
  if (!(bottom > 0 && top >= 0 && p.height > 0 && n >= 3 && Math.min(s.x,s.y,s.z)>0)
      || Math.abs(s.x-s.z)>1e-8*s.x) return null;
  return {bottom:bottom*s.x, top:top*s.x, height:p.height*s.y,
    // Include the tangent point as a vertex even for odd segment counts.
    n:n%2 ? 2*n : n,
    offset:p.thetaStart};
}

export function createSurfaceFoldState(T, object) {
  const spec = recognizeSurface(object);
  if (!spec) return null;
  const {bottom,top,height,n,offset} = spec;
  const length = Math.hypot(height,bottom-top);
  const slope = (bottom-top)/length, rise = height/length;
  const origin = object.mesh.getWorldPosition(new T.Vector3());
  const rotation = object.mesh.getWorldQuaternion(new T.Quaternion())
    .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),offset));
  const flat = new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-PI/2);
  const folded = rotation.clone().multiply(new T.Quaternion()
    .setFromAxisAngle(new T.Vector3(1,0,0),-Math.asin(slope)));
  const anchor = new T.Vector3(0,-height/2,bottom).applyQuaternion(rotation).add(origin);

  // Keep the central generator fixed in sheet coordinates. Vary the cone
  // angle while preserving both the slant length and each parallel's arc.
  function frame(t) {
    const bend = t*rise, k = Math.hypot(slope,bend);
    const q = flat.clone().slerp(folded,t);
    const shift = new T.Vector3(0,0,length/2).lerp(anchor,t);
    return ({r,y,a,cap}) => {
      let point;
      if (!cap) {
        const u = k*a;
        const x = k ? r*Math.sin(u)/k : r*a;
        const sag = k ? 2*r*(Math.sin(u/2)/k)**2 : 0;
        point = new T.Vector3(x,y+slope*sag,-bend*sag);
      } else {
        // Rotate the disk around the tangent at its contact with the sheet.
        const angle = t*Math.acos(cap*slope);
        const inward = a === null ? r : r*(1-Math.cos(a));
        point = new T.Vector3(a === null ? 0 : r*Math.sin(a),
          y+cap*inward*Math.cos(angle),-inward*Math.sin(angle));
      }
      return point.applyQuaternion(q).add(shift);
    };
  }

  const samples = [], targets = [], faces = [];
  const project = frame(0);
  function vertex(r,y,i,cap=0) {
    const a = i === null ? null : (2*i/n-1)*PI;
    const sample = {r,y,a,cap};
    // Independent target on the original solid, in world coordinates.
    targets.push(new T.Vector3(a===null?0:r*Math.sin(a),y?height/2:-height/2,
      a===null?0:r*Math.cos(a)).applyQuaternion(rotation).add(origin));
    return samples.push(sample)-1;
  }
  function panel(name,role,triangles) {
    const vertexIds = [...new Set(triangles.flat())];
    const map = new Map(vertexIds.map(id=>{
      const p = project(samples[id]);
      return [id,[p.x,-p.z]];
    }));
    faces.push({name,role,vertexIds,map,_triangles:triangles.map(ids=>({ids}))});
  }
  const ring = (r,y,cap) => Array.from({length:n+1},(_,i)=>vertex(r,y,i,cap));
  const lo = ring(bottom,0), hi = ring(top,length), wall = [];
  for (let i=0;i<n;i++) {
    wall.push([lo[i],lo[i+1],hi[i]]);
    if (top) wall.push([hi[i],lo[i+1],hi[i+1]]);
  }
  panel('Selimut','lateral',wall);
  for (const cap of [-1,1]) {
    const r = cap<0?bottom:top, y = cap<0?0:length;
    if (!r) continue;
    const rim = ring(r,y,cap), center = vertex(r,y,null,cap);
    panel(cap<0?'Alas':'Tutup',cap<0?'base':'top',
      Array.from({length:n},(_,i)=>cap<0?[center,rim[i+1],rim[i]]:[center,rim[i],rim[i+1]]));
  }
  function getSvg() {
    const w = 2*Math.max(bottom,top)*(Math.abs(slope)>.5?1/Math.abs(slope):PI);
    const arc = (r,sign) => {
      const x = r*Math.sin(PI*slope)/slope;
      const y = 2*r*Math.sin(PI*slope/2)**2/slope;
      const R = r/Math.abs(slope);
      return {x,y,path:r?'A '+R+' '+R+' 0 '+Number(Math.abs(slope)>.5)+' '+Number(sign*slope>0)+' ':'L '};
    };
    let path = 'M '+(-PI*bottom)+' 0 h '+2*PI*bottom+' V '+length+' H '+(-PI*bottom)+' Z';
    if (slope) {
      const b=arc(bottom,1), u=arc(top,-1);
      path='M '+(-b.x)+' '+b.y+' '+b.path+b.x+' '+b.y+' L '+u.x+' '+(length+u.y)+' '+u.path+(-u.x)+' '+(length+u.y)+' Z';
    }
    const low = Math.min(-2*bottom,slope?arc(bottom,1).y:0);
    const high = length+Math.max(2*top,slope?arc(top,-1).y:0);
    const pad = Math.max(w,high-low)*.04;
    const W=w+2*pad,H=high-low+2*pad;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}cm" height="${H}cm" viewBox="${-W/2} ${-high-pad} ${W} ${H}"><g transform="scale(1 -1)" stroke="#245478" stroke-width="${pad/16}"><path fill="#ffe0bc" d="${path}"/><circle fill="#bcdfff" cy="${-bottom}" r="${bottom}"/>${top?'<circle fill="#bcefd7" cy="'+(length+top)+'" r="'+top+'"/>':''}</g></svg>`;
  }
  return {surface:true,faces,vertices:targets,getSvg,
    apply(t,meshes=[]) {
      const points = samples.map(frame(t));
      faces.forEach((face,i)=>{
        const geo = meshes[i]?.geometry;
        if (!geo) return;
        const attr = geo.attributes.position;
        let j=0;
        for (const tri of face._triangles) for (const id of tri.ids) {
          const p=points[id];
          attr.setXYZ(j++,p.x,p.y,p.z);
        }
        attr.needsUpdate=true;
        geo.computeVertexNormals();
        geo.computeBoundingBox();
        geo.computeBoundingSphere();
      });
      this.validation=null;
      if (t===1) {
        const error=points.reduce((m,p,i)=>Math.max(m,p.distanceTo(targets[i])),0);
        this.validation={maxVertexError:error,status:error<1e-7*Math.max(1,length,bottom,top)?'Valid':'Periksa kembali'};
      }
      return points;
    }};
}
