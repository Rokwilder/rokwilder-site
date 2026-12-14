// Find Your Hunt: visible step numbers always run 1, 2, 3... with no gaps when steps are hidden.
// Runs after the page shows or hides any step, so each state page keeps its own show/hide logic.
(function(){
 const root=document.querySelector('.dox'); if(!root) return;
 const shown=e=>{for(let x=e;x&&x.nodeType===1;x=x.parentElement){if(x.hidden)return false;const s=getComputedStyle(x);if(s.display==='none'||s.visibility==='hidden')return false}return true};
 let busy=false;
 function run(){
  if(busy) return; busy=true;
  try{
   let n=0;
   root.querySelectorAll('.lbl').forEach(l=>{
    const t=l.textContent, m=t.match(/^(\d+)\.\s*([\s\S]*)$/);
    if(!m||!shown(l)) return;
    n++;
    const want=n+'. '+m[2];
    if(t!==want) l.textContent=want;
   });
  } finally { busy=false; }
 }
 // Number shown on a step label right now (used by notes that point to a step).
 window.RWStepNo=function(el,fallback){run();const l=typeof el==='string'?document.querySelector(el):el;const m=l&&l.textContent.match(/^(\d+)\./);return m?+m[1]:fallback};
 new MutationObserver(run).observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['hidden','style','class']});
 run();
 addEventListener('load',run);
})();
