function p(o){const t=[],a=n=>{if(n.type==="paragraph"||n.type==="heading")t.push(...n.content??[]);else for(const e of n.content??[])a(e)};return a(o),t}function c(o){return p(o).flatMap(t=>t.type==="flexImage"||t.type==="flexFile"?[t.attrs.id]:[])}function r(o){const t=[],a=n=>{if(n.type==="paragraph"||n.type==="heading")t.push((n.content??[]).map(e=>e.type==="text"?e.text:e.type==="hardBreak"?`
`:e.type==="resourceReference"?e.attrs.quoteText??e.attrs.label:"").join(""));else for(const e of n.content??[])a(e)};return a(o),t.join(`
`)}export{r as a,p,c as s};
