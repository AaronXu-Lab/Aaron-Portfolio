function c(n){return JSON.stringify(n.content.map(o=>{const e=[];for(const t of o.content??[])if(t.type==="resourceReference")e.push({resourceType:t.attrs.resourceType,resourceId:t.attrs.resourceId});else{const r=t.type==="hardBreak"?`
`:t.text,s=e.length-1;typeof e[s]=="string"?e[s]+=r:r&&e.push(r)}return e}))}export{c as m};
