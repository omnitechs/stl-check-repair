import {it,expect} from 'vitest';
import {cleanup} from '../clean';
import {repairStl} from '../stl-repair';
import {asciiStl,boxTriangles} from './fixtures';
it('removes an exact duplicate and checks the result',async()=>{
 const b=boxTriangles(20,30,40);
 const r=await repairStl(asciiStl([...b,...b.slice(0,9)]),cleanup,new AbortController().signal);
 expect(r.summary.after.triangles).toBe(12);
 expect(r.summary.after.volumeMm3).toBeCloseTo(24000);
});
it('refuses a missing face',async()=>{
 await expect(repairStl(asciiStl(boxTriangles(1,2,3).slice(9)),cleanup,new AbortController().signal)).rejects.toThrow();
});
