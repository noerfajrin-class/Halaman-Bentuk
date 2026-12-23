import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {addFace,freeEdges,hierarchy,fold,inspect} from '../folding/net-hinges.js';

const el=name=>document.getElementById('nb'+name);
const empty=()=>({faces:[],links:[],root:0,steps:[]});
let net=empty(),selected=0,animation=0,progress=0;
const history=[];
function save(){
  history.push(structuredClone({net,selected,progress}));
  if(history.length>60)history.shift();
}
function message(text,error=false){
  el('Hint').textContent=text;
  el('Hint').classList.toggle('error',error);
}
function append(target,parent,side,type,size,height,angle=90){
  const id=addFace(target,parent,side,type,size,height,angle);
  target.steps.push({parent,side,type,size,height});
  return id;
}
function insert(parent=0,side=0){
  const type=el('Type').value;
  const size=net.faces.length?net.steps[0].size:Number(el('Size').value);
  const height=['rectangle','triangle'].includes(type)?Number(el('Height').value):size;
  const next=structuredClone(net);
  try{
    const id=append(next,parent,side,type,size,height);
    save();net=next;selected=id;refresh();
  }catch(e){message(e.message,true);}
}
function reset(example){
  if(net.faces.length&&!confirm('Ganti bentangan saat ini? Anda bisa mengembalikannya dengan Urungkan.'))return;
  save();net=empty();selected=0;progress=0;
  if(example){
    append(net,0,0,'4',4,4);
    for(let i=0;i<4;i++)append(net,0,i,'4',4,4);
    append(net,3,2,'4',4,4);
    selected=5;
  }
  refresh();
}
const sheet=el('Sheet');
const color=i=>i===net.root?'#49bfab':i===selected?'#ffb45e':'#80bff5';
function drawSheet(){
  const all=net.faces.flat();
  if(!all.length){
    sheet.innerHTML='<text x="240" y="200" fill="#56718c" text-anchor="middle">Pilih bentuk, lalu klik Buat alas</text>';
    return;
  }
  const limits=i=>[Math.min(...all.map(p=>p[i])),Math.max(...all.map(p=>p[i]))];
  const [l,r]=limits(0),[t,b]=limits(1),scale=Math.min(388/(r-l),308/(b-t));
  const xy=([x,y])=>[240+(x-(l+r)/2)*scale,200+(y-(t+b)/2)*scale];
  const midpoint=(a,b)=>a.map((v,i)=>(v+b[i])/2);
  const sides=[],buttons=[];
  const panels=net.faces.map((face,i)=>{
    const pts=face.map(xy);
    const [x,y]=[0,1].map(k=>pts.reduce((s,p)=>s+p[k]/pts.length,0));
    for(const j of freeEdges(net,i)){
      const a=pts[j],b=pts[(j+1)%pts.length],m=midpoint(a,b);
      const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
      const label=Number((d/scale).toFixed(3))+' cm';
      buttons.push(`<g role="button" tabindex="0" aria-label="Tambah di bidang ${i+1}, rusuk ${j+1}, ${label}" data-parent="${i}" data-side="${j}" transform="translate(${m[0]+dy/d*19} ${m[1]-dx/d*19})"><title>Tambah bidang · ${label}</title><circle r="13" fill="#196ab1" stroke="white" stroke-width="2"/><text text-anchor="middle" y="6" font-size="19" fill="white">+</text></g>`);
    }
    for(const link of net.links.filter(link=>link.a===i)){
      const a=pts[link.side],b=pts[(link.side+1)%pts.length];
      sides.push(`<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#254b74" stroke-width="2" stroke-dasharray="6 4" pointer-events="none"/>`);
    }
    return `<g role="button" tabindex="0" aria-label="Pilih bidang ${i+1}" data-face="${i}"><polygon points="${pts.join(' ')}" fill="${color(i)}" stroke="#285c8a" stroke-width="${i===selected?2.5:1}"/><text text-anchor="middle" x="${x}" y="${y+5}" fill="#123557" font-size="15">${i+1}</text></g>`;
  });
  sheet.innerHTML=panels.join('')+sides.join('')+buttons.join('');
}
function choose(event){
  const g=event.target.closest('g[role=button]');
  if(!g)return;
  if(g.dataset.face!==undefined){selected=Number(g.dataset.face);refresh();}
  else insert(Number(g.dataset.parent),Number(g.dataset.side));
}
sheet.onclick=choose;
sheet.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(e);}};

const mount=el('Scene'),scene=new T.Scene();
const camera=new T.OrthographicCamera(-1,1,1,-1,.01,1000000);
camera.position.set(4,5,6);
const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
mount.append(renderer.domElement);
const orbit=new OrbitControls(camera,renderer.domElement);
orbit.enablePan=false;orbit.minZoom=.25;orbit.maxZoom=8;
orbit.addEventListener('change',()=>renderer.render(scene,camera));
scene.add(new T.HemisphereLight(0xffffff,0xd3e6ff,1.8));
const light=new T.DirectionalLight(0xffffff,2);light.position.set(4,7,2);scene.add(light);
const group=new T.Group();scene.add(group);
function rebuild(){
  for(const obj of [...group.children]){
    obj.geometry.dispose();obj.material.dispose();group.remove(obj);
  }
  net.faces.forEach((face,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(face.length*3),3));
    const indices=[];
    for(let j=1;j<face.length-1;j++)indices.push(0,j+1,j);
    g.setIndex(indices);
    const outline=new T.BufferGeometry();
    outline.setAttribute('position',g.attributes.position);
    group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:color(i),side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})),
      new T.LineLoop(outline,new T.LineBasicMaterial({color:0x17466d})));
  });
}
function drawModel(){
  const w=mount.clientWidth,h=mount.clientHeight;
  if(!w||!h)return;
  const faces=fold(net,progress/100);
  const box=new T.Box3();
  faces.forEach((poly,i)=>{
    const g=group.children[i*2].geometry;
    poly.forEach(([x,y,z],j)=>{
      g.attributes.position.setXYZ(j,x,z,y);
      box.expandByPoint(new T.Vector3(x,z,y));
    });
    g.attributes.position.needsUpdate=true;g.computeVertexNormals();g.computeBoundingSphere();
    group.children[i*2+1].geometry.computeBoundingSphere();
  });
  group.position.copy(box.getCenter(new T.Vector3())).negate();
  const radius=Math.max(.01,box.getSize(new T.Vector3()).length()*.55);
  const half=radius*Math.max(1,h/w);
  camera.position.setLength(3*radius+1);
  camera.left=-half*w/h;camera.right=-camera.left;
  camera.top=half;camera.bottom=-half;
  camera.updateProjectionMatrix();
  renderer.render(scene,camera);
  const status=el('Status');
  status.classList.remove('ok');
  if(!faces.length)status.textContent='Buat alas untuk memulai simulasi.';
  else if(progress===100){
    const result=inspect(faces);
    status.classList.toggle('ok',result.paired);
    status.textContent=result.collision?'Ada bidang berhimpit atau berpotongan. Periksa sudut dan arah.':result.paired?'Semua rusuk berpasangan.':result.open?result.open+' rusuk belum berpasangan. Periksa sudut dan arah.':'Bentuk masih datar.';
  }else status.textContent='Alas tetap di bidang '+(net.root+1)+'. Lipat hingga 100% untuk memeriksa rusuk.';
}
new ResizeObserver(()=>{
  if(mount.clientWidth){renderer.setSize(mount.clientWidth,mount.clientHeight,false);drawModel();}
}).observe(mount);
function stop(){
  cancelAnimationFrame(animation);animation=0;
  el('Play').textContent=progress===100?'Bentangkan':'Lipat';
}
function show(value){
  progress=value;el('Progress').value=value;
  el('Percent').value=Math.round(value)+'%';drawModel();
}
el('Play').onclick=()=>{
  if(animation){stop();return;}
  const start=progress,target=start===100?0:100,now=performance.now();
  el('Play').textContent='Jeda';
  function tick(time){
    const u=Math.min(1,Math.max(0,(time-now)/1800));
    show(u===1?target:start+(target-start)*u*u*(3-2*u));
    if(u<1)animation=requestAnimationFrame(tick);else stop();
  }
  animation=requestAnimationFrame(tick);
};
el('Progress').oninput=e=>{show(Number(e.target.value));stop();};
const hinge=()=>hierarchy(net).find(item=>item.child===selected)?.link;
function refresh(){
  stop();
  const count=net.faces.length,link=hinge();
  el('Count').textContent=count+' bidang · '+net.links.length+' engsel';
  el('Face').replaceChildren(...net.faces.map((_,i)=>new Option('Bidang '+(i+1)+(i===net.root?' · Alas':''),i)));
  el('Face').value=selected;
  el('SizeLabel').hidden=el('Start').hidden=!!count;
  el('HeightLabel').hidden=!['rectangle','triangle'].includes(el('Type').value);
  el('Angle').disabled=el('Direction').disabled=el('Root').disabled=!link;
  el('Angle').value=link?Math.abs(link.angle):0;
  el('Direction').value=link&&(link.angle<0||Object.is(link.angle,-0))?'-1':'1';
  el('Remove').disabled=!count||net.links.some(l=>l.a===selected);
  el('Remove').title=el('Remove').disabled?'Hapus bidang ujung terlebih dahulu.':'Hapus bidang yang dipilih';
  el('Undo').disabled=!history.length;
  el('Download').disabled=el('Face').disabled=!count;
  el('Progress').disabled=el('Play').disabled=count<2;
  message(count?'Klik + untuk menyambung bidang baru. Pilih bidang bernomor untuk mengatur engselnya.':'Pilih bentuk dan panjang rusuk pertama. Semua ukuran dalam cm.');
  drawSheet();rebuild();show(progress);
}
el('Type').onchange=refresh;
el('Start').onclick=()=>insert();
el('Face').onchange=e=>{selected=Number(e.target.value);refresh();};
el('Root').onclick=()=>{save();net.root=selected;refresh();};
el('Angle').onchange=el('Direction').onchange=()=>{
  const link=hinge(),angle=el('Angle').valueAsNumber;
  if(!link)return;
  if(!Number.isFinite(angle)||angle<0||angle>180){refresh();message('Gunakan sudut antara 0° dan 180°.',true);return;}
  save();link.angle=angle*Number(el('Direction').value);refresh();
};
el('Undo').onclick=()=>{if(history.length){({net,selected,progress}=history.pop());refresh();}};
el('New').onclick=()=>reset(false);
el('Example').onclick=()=>reset(true);
el('Remove').onclick=()=>{
  save();
  const id=selected,parent=net.steps[id].parent;
  net.faces.splice(id,1);net.steps.splice(id,1);
  net.links=net.links.filter(l=>l.b!==id);
  for(const l of net.links){if(l.a>id)l.a--;if(l.b>id)l.b--;}
  for(const step of net.steps)if(step.parent>id)step.parent--;
  if(net.root===id)net.root=parent;else if(net.root>id)net.root--;
  selected=parent;if(net.faces.length<2)progress=0;refresh();
};
el('Download').onclick=()=>{
  const steps=net.steps.map((step,i)=>({...step,angle:net.links[i-1]?.angle}));
  const data=JSON.stringify({format:'halaman-bentuk-net-v1',root:net.root,steps},null,2);
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([data],{type:'application/json'}));
  a.download='bentangan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
el('Upload').onclick=()=>el('File').click();
el('File').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  e.target.value='';
  try{
    if(file.size>100000)throw Error();
    const data=JSON.parse(await file.text()),next=empty();
    if(data.format!=='halaman-bentuk-net-v1'||!Array.isArray(data.steps)||data.steps.length>80)throw Error();
    for(const {parent,side,type,size,height,angle} of data.steps){
      if(!Number.isInteger(parent)||parent<0||parent>=Math.max(1,next.faces.length)||!Number.isInteger(side)||typeof type!=='string')throw Error();
      append(next,parent,side,type,size,height,angle);
    }
    if(!Number.isInteger(data.root)||!next.faces[data.root])throw Error();
    save();net=next;selected=net.root=data.root;progress=0;refresh();
  }catch{message('Gunakan file JSON yang diunduh dari 2D to 3D.',true);}
};
refresh();
