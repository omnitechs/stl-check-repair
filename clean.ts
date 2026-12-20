import {parseStl,toBinaryStl} from './mesh';
import type {StlRepairEngine} from './stl-repair';
export const cleanup: StlRepairEngine = {
 async repair(bytes,signal){
  signal.throwIfAborted();
  const mesh=parseStl(bytes);
  if(!mesh.ok) throw Error(mesh.problem);
  const a=mesh.value.positions, seen=new Set<string>(),out:number[]=[];
  for(let i=0;i<a.length;i+=9){
   const face=a.slice(i,i+9);
   const points=[0,3,6].map(k=>face.slice(k,k+3).join(','));
   if(new Set(points).size!==3) continue;
   const key=points.sort().join('|');
   if(seen.has(key))continue;
   seen.add(key);out.push(...face);
  }
  return toBinaryStl({positions:Float32Array.from(out)});
 }
};
