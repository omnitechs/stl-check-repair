import {readFileSync,statSync,writeFileSync} from 'node:fs';
import {parseStl} from './mesh';
import {repairStl,checkStlMesh,STL_REPAIR_LIMITS,stlChecksPassed} from './stl-repair';
import {cleanup} from './clean';
import {asciiStl,boxTriangles} from './tests/fixtures';
const [file,out]=process.argv.slice(2);
if(file && statSync(file).size>STL_REPAIR_LIMITS.fileBytes)throw Error('limit');
const bytes=file?readFileSync(file):asciiStl(boxTriangles(40,20,10));
const mesh=parseStl(bytes);
if(!mesh.ok) throw Error(mesh.problem);
if(mesh.value.positions.length/9>STL_REPAIR_LIMITS.triangles)throw Error('limit');
const report=checkStlMesh(mesh.value);
console.log(JSON.stringify(report,null,2));
if(out){
 const result=await repairStl(bytes,cleanup,new AbortController().signal);
 writeFileSync(out,result.bytes,{flag:'wx'});
 console.log(result.summary);
} else if(!stlChecksPassed(report))process.exitCode=1;
