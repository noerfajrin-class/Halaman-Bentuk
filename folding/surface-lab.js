import { createSurfaceFoldState } from './surface-fold-engine.js';
import { createPanelState } from './panel-state.js';
import { createProfileState } from './profile-state.js';

export function createSurfaceLabState(T,object){
  const analytic=createSurfaceFoldState(T,object);
  if(analytic){
    analytic.method='Selimut analitik';
    const p=object.mesh.geometry.parameters;
    const s=object.mesh.getWorldScale(new T.Vector3());
    const a=(p.radiusBottom??p.radius)*s.x,b=(p.radiusTop??0)*s.x;
    analytic.area=Math.PI*(a*a+b*b+(a+b)*Math.hypot(a-b,p.height*s.y));
    return analytic;
  }
  if(['half-cylinder','quarter-cylinder','elliptic-cylinder','pipe'].includes(object.kind))
    return createProfileState(T,object);
  const panels=createPanelState(T,object);
  if(['cone','cylinder','frustum'].includes(object.kind))
    panels.method='Penampang berubah · aproksimasi panel';
  return panels;
}
