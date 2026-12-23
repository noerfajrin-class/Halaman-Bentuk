import {edgeFrame,triangulatePen} from './drawn-face.js';
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
const length=v=>Math.hypot(...v);
const unit=v=>v.map(x=>x/length(v));
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const edge=(p,i)=>[p[i],p[(i+1)%p.length]];
const eps=1e-7;

// Flat faces have consistent winding. A new face traverses the parent's
// edge backwards so that their interiors lie on opposite sides.
function polygon(a,b,type,height,sweep) {
  const [x,y]=unit(sub(b,a)), size=length(sub(b,a));
  const local=(u,v)=>[a[0]+u*x-v*y,a[1]+u*y+v*x,0];
  if(type==='triangle')return [a,b,local(size/2,height)];
  if(type==='rectangle')return [a,b,local(size,height),local(0,height)];
  if(type==='semi'){
    const points=[a,b];
    for(let i=1;i<72;i++){
      const t=Math.PI*i/72;
      points.push(local(size*(1+Math.cos(t))/2,size*Math.sin(t)/2));
    }
    return points;
  }
  if(type==='arc'){
    if(!Number.isFinite(sweep)||sweep<1||sweep>359)throw Error('Sudut busur harus 1–359°.');
    if(height-size<.09999999)throw Error('Radius luar harus melebihi tebal atau panjang rusuk sambungan minimal 0,1 cm.');
    const n=Math.max(4,Math.ceil(sweep/2.5)),inner=height-size;
    const at=(r,i)=>{
      const t=sweep*Math.PI*i/(180*n);
      return local(r*Math.cos(t)-inner,r*Math.sin(t));
    };
    const points=[a,b];
    for(let i=1;i<=n;i++)points.push(at(height,i));
    for(let i=n;i>0;i--)points.push(at(inner,i));
    return points;
  }
  const n=Number(type);
  if(!Number.isInteger(n)||n<3||n>32)throw Error('Masukkan jumlah sisi berupa bilangan bulat dari 3 sampai 32.');
  const points=[a,b];
  let u=size,v=0;
  for(let i=1;i<n-1;i++){
    u+=size*Math.cos(2*Math.PI*i/n);
    v+=size*Math.sin(2*Math.PI*i/n);
    points.push(local(u,v));
  }
  return points;
}
function overlaps(a,b){
  return [a,b].every(poly=>poly.every((p,i)=>{
    const [x,y]=sub(edge(poly,i)[1],p);
    const axis=unit([-y,x,0]);
    const range=points=>points.map(q=>dot(q,axis));
    const A=range(a),B=range(b);
    return Math.min(Math.max(...A),Math.max(...B))-Math.max(Math.min(...A),Math.min(...B))>eps;
  }));
}
// An annular sector is concave. Test each convex strip independently
// so faces in its empty middle do not count as overlaps.
function pieces(p,type){
  if(Array.isArray(type))return type.map(ids=>ids.map(i=>p[i]));
  if(type!=='arc')return [p];
  const n=p.length/2-1;
  return Array.from({length:n},(_,i)=>[p[i? p.length-i:0],p[i+1],p[i+2],p[p.length-i-1]]);
}
function contact(a,b,at,bt,test){
  const parts=pieces(b,bt);
  return pieces(a,at).some(p=>parts.some(q=>{
    if([0,1,2].some(k=>Math.max(...p.map(v=>v[k]))<Math.min(...q.map(v=>v[k]))-eps ||
       Math.max(...q.map(v=>v[k]))<Math.min(...p.map(v=>v[k]))-eps))return false;
    return test(p,q);
  }));
}
export function addFace(net,parent,side,type,size,height,angle=90,sweep=130,path){
  if(net.faces.length>=80)throw Error('Maksimal 80 bidang per jaring.');
  if(![height,size].every(n=>Number.isFinite(n)&&n>=.1&&n<=1000))throw Error('Ukuran harus 0,1 sampai 1000 cm.');
  if(!Number.isFinite(angle)||Math.abs(angle)>180)throw Error('Sudut harus antara −180° dan 180°.');
  const first=!net.faces.length;
  if(!first && !freeEdges(net,parent).includes(side))throw Error('Pilih rusuk yang masih bebas.');
  const [a,b]=first?[[0,0,0],[size,0,0]]:edge(net.faces[parent],side).reverse();
  let points,kind=type;
  if(type==='pen'){
    if(!Array.isArray(path)||path.length>64||path.some(p=>!Array.isArray(p)||p.length!==2||
      !p.every(v=>Number.isFinite(v)&&Math.abs(v)<=10000)))throw Error('Kontur tidak valid.');
    const frame=edgeFrame([b,a],0);
    points=[a,b,...path.map(frame.world)];
    kind=triangulatePen(points);
  }else points=polygon(a,b,type,height,sweep);
  if(first&&(type==='arc'||type==='semi')){
    const phi=type==='semi'?Math.PI:-Math.PI/2-sweep*Math.PI/360;
    for(const p of points){
      const [x,y]=p;
      p[0]=x*Math.cos(phi)-y*Math.sin(phi);
      p[1]=x*Math.sin(phi)+y*Math.cos(phi);
    }
  }
  net.kinds??=[];
  if(net.faces.some((p,i)=>contact(p,points,net.kinds[i],kind,overlaps)))throw Error('Bidang bertumpuk di 2D. Pilih rusuk lain atau ubah ukuran.');
  const id=net.faces.length;
  if(!first)net.links.push({a:parent,b:id,side,angle});
  net.faces.push(points);net.kinds.push(kind);
  return id;
}
export function freeEdges(net,id){
  const poly=net.faces[id],kind=net.kinds?.[id];
  const straight=kind==='arc'?[0,poly.length/2]:kind==='semi'?[0]:poly.map((_,i)=>i);
  return straight.filter(i=>!net.links.some(l=>
    (l.a===id&&l.side===i)||(l.b===id&&i===0)));
}
export function hierarchy(net){
  const queue=[net.root], seen=new Set(queue), tree=[];
  for(const parent of queue)for(const link of net.links){
    const child=parent===link.a?link.b:parent===link.b?link.a:null;
    if(child===null||seen.has(child))continue;
    seen.add(child);queue.push(child);
    tree.push({parent,child,link,side:child===link.b?0:link.side});
  }
  return tree;
}

// Compose each hinge rotation in the local sheet frame before applying
// its parent's transform. Shared endpoints stay fixed along the hinge.
export function fold(net,t){
  if(t===0)return net.faces;
  const transforms=[];
  transforms[net.root]=p=>p;
  for(const {parent,child,link,side} of hierarchy(net)){
    const [a,b]=edge(net.faces[child],side),axis=unit(sub(b,a));
    const angle=link.angle*t*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
    transforms[child]=p=>{
      const v=sub(p,a),perp=cross(axis,v),along=dot(axis,v)*(1-c);
      return transforms[parent](a.map((x,i)=>x+v[i]*c+perp[i]*s+axis[i]*along));
    };
  }
  return net.faces.map((face,i)=>face.map(transforms[i]));
}

// Separating axes for convex polygons. Edge or vertex contact is allowed.
// For coplanar faces also test axes in their shared plane.
export function intersects(a,b){
  const vectors=p=>p.map((v,i)=>unit(sub(edge(p,i)[1],v)));
  const A=vectors(a),B=vectors(b);
  const n=unit(cross(A[0],A[1])),m=unit(cross(B[0],B[1]));
  if(length(cross(n,m))<1e-9){
    if(Math.abs(dot(n,sub(b[0],a[0])))>eps)return false;
    const v=cross(n,A[0]);
    const project=p=>[dot(p,A[0]),dot(p,v),0];
    return overlaps(a.map(project),b.map(project));
  }
  const separates=(axis,p,q)=>{
    const r=q.map(v=>dot(axis,v));
    const t=dot(axis,p[0]);
    return Math.min(...r)>=t-eps || Math.max(...r)<=t+eps;
  };
  if(separates(n,a,b)||separates(m,b,a))return false;
  for(const u of A)for(const v of B){
    const axis=cross(u,v);
    if(length(axis)<1e-9)continue;
    const d=unit(axis),x=a.map(p=>dot(d,p)),y=b.map(p=>dot(d,p));
    if(Math.max(...x)<=Math.min(...y)+eps || Math.max(...y)<=Math.min(...x)+eps)return false;
  }
  return true;
}

export function inspect(faces,kinds=[]){
  const same=(a,b)=>length(sub(a,b))<eps;
  const edges=faces.flatMap((poly,i)=>kinds[i]==='arc'?[edge(poly,0),edge(poly,poly.length/2)]:
    kinds[i]==='semi'?[edge(poly,0)]:poly.map((_,j)=>edge(poly,j)));
  const arcs=kinds.reduce((n,k)=>n+(k==='arc'?2:k==='semi'?1:0),0);
  const open=arcs+edges.filter(([a,b])=>edges.filter(([u,v])=>same(a,v)&&same(b,u)).length!==1 ||
    edges.filter(([u,v])=>same(a,u)&&same(b,v)).length!==1).length;
  const collision=faces.some((p,i)=>faces.slice(i+1).some((q,j)=>contact(p,q,kinds[i],kinds[i+j+1],intersects)));
  let volume=0;
  for(const p of faces)for(let j=1;j<p.length-1;j++)volume+=dot(p[0],cross(p[j],p[j+1]))/6;
  return {open,collision,paired:!open&&!collision&&Math.abs(volume)>eps};
}
export function cube(size=4){
  const net={faces:[],links:[],root:0};
  addFace(net,0,0,'4',size,size);
  for(let i=0;i<4;i++)addFace(net,0,i,'4',size,size);
  addFace(net,3,2,'4',size,size);
  return net;
}
