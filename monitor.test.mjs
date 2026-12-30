import assert from 'node:assert/strict'
import {summary,monitor} from './src/performance.js'
const sample=summary(Array.from({length:100},(_,i)=>({frameMs:i+1})))
assert.deepEqual([sample.low1FPS,sample.p50,sample.p95,sample.p99,sample.overBudget],[10,50,95,99,84])
let live=0,ready=false,disjoint=false
const gl={getExtension:()=>({}),getParameter:()=>disjoint,getQuery:()=>null,
 createQuery:()=>++live,beginQuery(){},endQuery(){},deleteQuery(){live--},
 QUERY_RESULT_AVAILABLE:1,getQueryParameter:(q,t)=>t===1?ready:4500000}
const m=monitor({getContext:()=>gl,getPixelRatio:()=>1,info:{render:{},memory:{}}},12)
for(let i=0;i<100;i++){m.begin();m.end(i*16,{},false)}
assert.equal(live,8)
disjoint=true
assert.equal(m.report().gpuSamples,0)
assert.equal(live,0)
disjoint=false
ready=true
m.begin();m.end(1600,{},true)
assert.equal(m.report().samples.at(-1).gpuMs,4.5)
assert.equal(m.report().samples.length,12)
m.begin();m.dispose()
assert.equal(live,0)
console.log('Synthetic timer conversion, disjoint rejection, sample cap, query disposal and percentile tests passed')
