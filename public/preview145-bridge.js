/* A preview is an isolated, read-only client renderer. Never creates a socket. */
(function(){
 if(!new URLSearchParams(location.search).has('preview145'))return;
 const listeners=new Map(),api={connected:true,id:'preview145',on(n,fn){if(!listeners.has(n))listeners.set(n,new Set());listeners.get(n).add(fn);return api;},off(n,fn){listeners.get(n)?.delete(fn);return api;},once(n,fn){const cb=(...a)=>{api.off(n,cb);fn(...a);};return api.on(n,cb);},timeout(){return api;},emit(){return api;},connect(){return api;},disconnect(){return api;}};
 window.io=()=>api;
 window.showlexStorage=()=>{const store=new Map();return {getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};};
 window.preview145Dispatch=(event,value)=>{for(const fn of listeners.get(event)||[])fn(value);};
 window.isPreview145=true;
})();
