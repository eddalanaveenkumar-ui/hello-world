// Opt-in only. Never await a GPU fence or keep more than eight outstanding queries.
export function monitor(renderer, capacity=600) {
  const gl=renderer.getContext()
  const timer=gl.getExtension('EXT_disjoint_timer_query_webgl2')
  const samples=[], pending=[]
  let previous, active
  function collect(){
    const invalid=timer && gl.getParameter(timer.GPU_DISJOINT_EXT)
    while(pending.length){
      const {query,row}=pending[0]
      if(!invalid && !gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE))break
      if(!invalid)row.gpuMs=gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6
      gl.deleteQuery(query)
      pending.shift()
    }
  }
  function begin(){
    collect()
    if(timer && pending.length<8 && !gl.getQuery(timer.TIME_ELAPSED_EXT,gl.CURRENT_QUERY)){
      active=gl.createQuery()
      if(active)gl.beginQuery(timer.TIME_ELAPSED_EXT,active)
    }
  }
  function end(start,profile,flight){
    if(active)gl.endQuery(timer.TIME_ELAPSED_EXT)
    const {calls,triangles}=renderer.info.render
    const row={frameMs:previous===undefined?null:start-previous, ...profile,calls,triangles,
      ...renderer.info.memory,heap:performance.memory?.usedJSHeapSize??null,
      scale:renderer.getPixelRatio(),flight,gpuMs:null}
    previous=start
    if(active){pending.push({query:active,row});active=null}
    samples.push(row)
    if(samples.length>capacity)samples.shift()
  }
  function report(){
    collect()
    return {...summary(samples),samples:samples.map(s=>({...s}))}
  }
  function dispose(){
    if(active){gl.endQuery(timer.TIME_ELAPSED_EXT);gl.deleteQuery(active);active=null}
    for(const {query} of pending)gl.deleteQuery(query)
    pending.length=0
  }
  return {begin,end,report,dispose}
}
export function summary(samples){
  const times=samples.map(r=>r.frameMs).filter(t=>t>0).sort((a,b)=>a-b)
  const fps=a=>a.length?1000*a.length/a.reduce((x,y)=>x+y,0):null
  const pct=q=>times[Math.ceil(times.length*q)-1]??null
  return {intervals:times.length,averageFPS:fps(times),low1FPS:fps(times.slice(-Math.ceil(times.length*.01))),
    p50:pct(.5),p95:pct(.95),p99:pct(.99),overBudget:times.filter(t=>t>16.67).length,
    gpuSamples:samples.filter(s=>s.gpuMs!=null).length}
}
