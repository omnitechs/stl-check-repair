export const PRINT_ESTIMATE_LIMITS = {maxTriangles: 4000000};
export interface Dimensions { readonly x:number; readonly y:number; readonly z:number }
export type UploadProblem = "empty"|"no_geometry"|"too_many_triangles"|"malformed"|"content_mismatch";
export type Result<T,P> = {ok:true,value:T}|{ok:false,problem:P};
