function s(t){if(!t)return null;const r=t.slice(0,20).map(e=>Array.from(e).slice(0,512).join("")),n=r.length===t.length&&r.every((e,o)=>e===t[o]);return{values:r,complete:n}}export{s};
