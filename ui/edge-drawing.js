import {edgeFrame} from '../folding/drawn-face.js';

export function setupDrawing({sheet,el,render,submit,readPreset,finish}){
  let draft=null,tool='square',pointer=null,xy,world;
  const fmt=n=>Number(n.toFixed(3));
  const lock=el('Lock');
  const info=(msg,error=false)=>{
    lock.classList.toggle('error',error);
    lock.textContent='Rusuk terkunci · '+fmt(draft.frame.size)+' cm · '+msg;
  };
  function args(){
    const {frame,path}=draft;
    const size=Math.min(1000,Math.max(.1,frame.size));
    if(tool==='preset')return readPreset();
    if(tool==='square')return ['4',size,size];
    if(tool==='rectangle')return ['rectangle',size,path[0]?.[1]??size];
    return ['pen',size,size,90,130,path];
  }
  function preview(hover){
    if(!draft)return;
    const {frame,path}=draft;
    const points=[xy(frame.a),xy(frame.b)];
    const [a,b]=points;
    let valid=true;
    const contour=tool==='pen'?path.concat(hover?[hover]:[]):path;
    if(tool==='pen'||tool==='apex'){
      points.push(...contour.map(p=>xy(frame.world(p))));
    }else{
      try{
        const face=submit(draft,...args());
        points.push(...face.slice(2).map(xy));
      }catch(e){valid=false;info(e.message,true);}
    }
    const markers=points.map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="4" fill="#fff" stroke="#074e89" stroke-width="2"/>`+(i<2?`<text x="${x+7}" y="${y-7}" fill="#074e89" font-size="13">${i?'B':'A'}</text>`:'')).join('');
    el('Overlay').innerHTML=`<polygon points="${points.join(' ')}" fill="#ffbd6477" stroke="#c97816" stroke-dasharray="6 4" stroke-width="2"/>
      <line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="#07599e" stroke-width="4"/>${markers}`;
    el('Apply').disabled=!valid||(['pen','apex'].includes(tool)&&!path.length);
    el('Back').disabled=!path.length;
    if(!valid)return;
    if(tool==='pen')info('Klik titik dari B menuju A, lalu Pasang. '+path.length+' titik.');
    else if(tool==='apex')info(path.length?'Tinggi '+fmt(path[0][1])+' cm':'Klik atau tarik puncak segitiga di luar rusuk.');
    else if(tool==='rectangle')info('Tarik ke luar lalu lepas. Tinggi '+fmt(path[0]?.[1]??frame.size)+' cm.');
    else info('Periksa bentuk lalu klik Pasang.');
  }
  function select(next){
    tool=next;draft.path=[];pointer=null;
    for(const button of el('Draw').querySelectorAll('[data-tool]'))
      button.setAttribute('aria-pressed',button.dataset.tool===tool);
    el('Form').hidden=tool!=='preset';
    el('Back').hidden=tool!=='pen';
    preview();
  }
  function cancel(){
    draft=null;pointer=null;el('Form').hidden=false;el('Draw').hidden=true;
    sheet.classList.remove('drawing');
  }
  function apply(){
    if(!draft||el('Apply').disabled)return;
    try{finish(draft,...args());}catch(e){info(e.message,true);}
  }
  function local(e){
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(sheet.getScreenCTM().inverse());
    const [u,v]=draft.frame.local(world(p.x,p.y));
    const snap=n=>Math.round(n*100)/100;
    return [snap(u),snap(v)];
  }
  sheet.addEventListener('pointerdown',e=>{
    if(!draft||!e.isPrimary||e.button!==0)return;
    if(tool==='square'||tool==='preset')return;
    e.preventDefault();
    if(tool==='pen'){
      const p=local(e);
      if(draft.path.length<64)draft.path.push(p);
      preview();return;
    }
    pointer=e.pointerId;
    if(sheet.hasPointerCapture(pointer)===false&&e.isTrusted)sheet.setPointerCapture(pointer);
    move(e);
  });
  function move(e){
    if(!draft)return;
    if(tool==='pen'){preview(local(e));return;}
    if(pointer!==e.pointerId)return;
    const p=local(e);
    draft.path=p[1]>=.1?[p]:[];
    preview();
    if(!draft.path.length){info('Tarik ke sisi luar bidang minimal 0,1 cm.',true);el('Apply').disabled=true;}
  }
  sheet.addEventListener('pointermove',move);
  sheet.addEventListener('pointerleave',()=>{if(draft&&tool==='pen')preview();});
  sheet.addEventListener('pointerup',e=>{
    if(!draft||pointer!==e.pointerId)return;
    move(e);pointer=null;
    if(draft.path.length)apply();
  });
  sheet.addEventListener('pointercancel',()=>{pointer=null;});
  el('Draw').querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>select(b.dataset.tool));
  el('Apply').onclick=apply;
  el('Back').onclick=()=>{draft.path.pop();preview();};
  el('Cancel').onclick=()=>{cancel();render();};
  document.addEventListener('keydown',e=>{
    if(!draft||!sheet.clientWidth)return;
    if(e.key==='Escape')el('Cancel').click();
    if(e.key==='Enter'&&e.target===sheet)apply();
  });
  el('Form').addEventListener('input',()=>{if(draft)preview();});
  return {
    cancel,
    get active(){return !!draft;},
    begin(face,parent,side){
      const frame=edgeFrame(face,side);
      draft={frame,parent,side,path:[]};
      el('Draw').hidden=false;
      sheet.classList.add('drawing');
      const view=render(frame);
      xy=view.xy;world=view.world;
      select('square');
    }
  };
}
