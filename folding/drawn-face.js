// Coordinates are measured along the locked edge and its outward normal.
export function edgeFrame(face,side){
  const a=face[(side+1)%face.length],b=face[side];
  const size=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const x=(b[0]-a[0])/size,y=(b[1]-a[1])/size;
  return {a,b,size,
    local:([u,v])=>[(u-a[0])*x+(v-a[1])*y,(v-a[1])*x-(u-a[0])*y],
    world:([u,v])=>[a[0]+u*x-v*y,a[1]+u*y+v*x,0]};
}
const turn=([x,y],[u,v],[s,t])=>(u-x)*(t-y)-(v-y)*(s-x);
const tol=1e-8;
function touches(a,b,c,d){
  if([0,1].some(k=>Math.max(a[k],b[k])+tol<Math.min(c[k],d[k])||
    Math.max(c[k],d[k])+tol<Math.min(a[k],b[k])))return false;
  const across=(u,v)=>Math.min(u,v)<=tol&&Math.max(u,v)>=-tol;
  return across(turn(a,b,c),turn(a,b,d))&&across(turn(c,d,a),turn(c,d,b));
}

// Store the triangle indices so collision checks can reuse the same convex
// pieces after rotating a concave outline into 3D.
export function triangulatePen(points){
  const n=points.length;
  if(n<3||n>66)throw Error('Tambahkan 1–64 titik dengan Pena.');
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n];
    if(Math.hypot(a[0]-b[0],a[1]-b[1])<.001)throw Error('Dua titik terlalu dekat.');
    if(Math.abs(turn(a,b,points[(i+2)%n]))<tol)throw Error('Hindari tiga titik berurutan yang segaris.');
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue;
      if(touches(a,b,points[j],points[(j+1)%n]))throw Error('Garis saling memotong. Urungkan titik terakhir.');
    }
  }
  const ids=points.map((_,i)=>i),triangles=[];
  while(ids.length>2){
    const idx=ids.findIndex((b,i)=>{
      const a=ids[(i+ids.length-1)%ids.length],c=ids[(i+1)%ids.length];
      const A=points[a],B=points[b],C=points[c];
      if(turn(A,B,C)<=tol)return false;
      if(ids.some(k=>k!==a&&k!==b&&k!==c&&turn(A,B,points[k])>=-tol&&
        turn(B,C,points[k])>=-tol&&turn(C,A,points[k])>=-tol))return false;
      triangles.push([a,b,c]);return true;
    });
    if(idx<0)throw Error('Gambar kontur dari B menuju A di luar rusuk.');
    ids.splice(idx,1);
  }
  return triangles;
}
