import{c}from"./flex-document-DptD6o5N.js";function a(s){return JSON.stringify(c(s).content.map(n=>{const e=[];for(const t of n.content??[])if(t.type==="resourceReference")e.push({resourceType:t.attrs.resourceType,resourceId:t.attrs.resourceId});else{const r=t.type==="hardBreak"?`
`:t.text,o=e.length-1;typeof e[o]=="string"?e[o]+=r:r&&e.push(r)}return e}))}export{a as m};
