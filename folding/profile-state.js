// Extruded profiles use arc length on the sheet and a moving tangent in 3D.
// Caps are separate rigid pieces, including the two annuli of a pipe.
export function createProfileState(T,{mesh,kind,dims}) {
  const {PI,cos,sin}=Math;
  mesh.updateWorldMatrix(true,false);
  const scale=mesh.getWorldScale(new T.Vector3());
  const rotation=mesh.getWorldQuaternion(new T.Quaternion());
  const origin=mesh.getWorldPosition(new T.Vector3());
  const h=dims.h*scale.y, ellipse=kind==='elliptic-cylinder';
  const rx=(ellipse?dims.w/2:dims.r)*scale.x, rz=(ellipse?dims.d/2:dims.r)*scale.z;
  const half=kind==='half-cylinder', quarter=kind==='quarter-cylinder';
  const sweep=half?PI:quarter?PI/2:2*PI;
  const rings=[],faces=[],targets=[],paths=[];
  let row=0, width=0, area=0;
  const gap=Math.max(rx,rz,h)*.08;
  function panel(role,flat,source,triangles,path) {
    const start=targets.length;
    source.forEach(p=>targets.push(p.clone().applyQuaternion(rotation).add(origin)));
    const map=new Map(flat.map((p,i)=>[start+i,p]));
    faces.push({role,map,vertexIds:[...map.keys()],_triangles:triangles.map(ids=>({ids:ids.map(i=>start+i)}))});
    paths.push('<path fill="'+({base:'#bcdfff',top:'#bcefd7',lateral:'#ffe0bc'})[role]+'" d="'+path+'"/>');
  }
  function wall(a,b,n) {
    const line=[new T.Vector2(a,0)],segments=[],lengths=[0];
    function add(p,len,angle) {
      segments.push({angle,len,chord:p.distanceTo(line.at(-1))});
      lengths.push(lengths.at(-1)+len);
      line.push(p);
    }
    const speed=u=>Math.hypot(a*sin(u),b*cos(u));
    for(let i=1;i<=n;i++){
      const u=sweep*(i-1)/n,v=sweep*i/n,m=(u+v)/2;
      const angle=Math.atan2(b*cos(m),-a*sin(m));
      const len=(v-u)*(speed(u)+4*speed(m)+speed(v))/6;
      add(new T.Vector2(a*cos(v),b*sin(v)),len,angle<PI/2?angle+2*PI:angle);
    }
    if(quarter)add(new T.Vector2(0,0),b,3*PI/2);
    if(half||quarter)add(line[0].clone(),half?2*a:a,2*PI);
    rings.push(line.slice(0,-1));
    const flat=[],source=[],triangles=[];
    line.forEach((p,i)=>{
      for(const y of [0,h]){
        flat.push([lengths[i],row+y]);
        source.push(new T.Vector3(p.x,y-h/2,p.y));
      }
      if(i){const j=i*2;triangles.push([j-2,j-1,j],[j,j-1,j+1]);}
    });
    const w=lengths.at(-1);
    panel('lateral',flat,source,triangles,`M0 ${row} h${w} v${h} H0 Z`);
    faces.at(-1).segments=segments;
    width=Math.max(width,w); row+=h+gap; area+=w*h;
  }
  wall(rx,rz,half?96:quarter?64:128);
  if(kind==='pipe'){
    const inner=Math.max(.05,dims.r-(dims.wall||.35));
    if(inner>=dims.r)throw Error('Jari-jari dalam pipa harus lebih kecil dari radius luar.');
    wall(inner*scale.x,inner*scale.z,96);
  }
  const triangles=T.ShapeUtils.triangulateShape(rings[0],rings.slice(1));
  const profile=rings.flat();
  const capWidth=quarter?rx:2*rx,capHeight=half||quarter?rz:2*rz;
  for(const side of [-1,1]){
    const dx=(quarter?0:rx)+(side>0?capWidth+gap:0),dy=row+(half||quarter?0:rz);
    const flat=profile.map(p=>[p.x+dx,p.y+dy]);
    const source=profile.map(p=>new T.Vector3(p.x,side*h/2,p.y));
    const path=rings.map(r=>r.map((p,i)=>(i?'L':'M')+(p.x+dx)+' '+(p.y+dy)).join(' ')+' Z').join(' ');
    panel(side<0?'base':'top',flat,source,triangles,path);
    area+=Math.abs(T.ShapeUtils.area(rings[0]))-(rings[1]?Math.abs(T.ShapeUtils.area(rings[1])):0);
  }
  width=Math.max(width,2*capWidth+gap);
  const height=row+capHeight;
  const flatWall=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-PI/2);
  const flatCap=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),PI);
  return {surface:true,method:'Profil · panjang busur numerik',faces,vertices:targets,area,
    getSvg(){return `<svg xmlns="http://www.w3.org/2000/svg" width="${width+2*gap}cm" height="${height+2*gap}cm" viewBox="${-gap} ${-gap} ${width+2*gap} ${height+2*gap}"><g transform="translate(0 ${height}) scale(1 -1)" fill-rule="evenodd" stroke="#245478" stroke-width="${gap/24}">${paths.join('')}</g></svg>`;},
    apply(t,meshes=[]){
      const points=[];
      faces.forEach((f,i)=>{
        const [x,y]=f.map.get(f.vertexIds[0]);
        const base=targets[f.vertexIds[0]];
        const anchor=new T.Vector3(x,0,-y).lerp(base,t);
        if(f.segments){
          const q=flatWall.clone().slerp(rotation,t);
          let p=new T.Vector3();
          for(const step of [null,...f.segments]){
            if(step){
              const d=step.len+(step.chord-step.len)*t;
              p.x+=d*cos(step.angle*t);p.z+=d*sin(step.angle*t);
            }
            for(const dy of [0,h])points.push(p.clone().add(new T.Vector3(0,dy,0)).applyQuaternion(q).add(anchor));
          }
        }else{
          const q=flatCap.clone().slerp(rotation,t);
          f.vertexIds.forEach((id,j)=>points.push(new T.Vector3(profile[j].x-profile[0].x,0,profile[j].y-profile[0].y).applyQuaternion(q).add(anchor)));
        }
        const geo=meshes[i]?.geometry;
        if(!geo)return;
        const attr=geo.attributes.position;
        let cursor=0;
        for(const tri of f._triangles)for(const id of tri.ids){
          const p=points[id];attr.setXYZ(cursor++,p.x,p.y,p.z);
        }
        attr.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingBox();geo.computeBoundingSphere();
      });
      this.validation=null;
      if(t===1){
        const error=points.reduce((m,p,i)=>Math.max(m,p.distanceTo(targets[i])),0);
        this.validation={maxVertexError:error,status:error<1e-6*Math.max(width,height)?'Valid':'Periksa kembali'};
      }
      return points;
    }};
}
