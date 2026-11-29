function n(e){return e.replace(/\r\n?/g,`
`)}function c(e){return{type:"doc",content:n(e).split(`
`).map(t=>({type:"paragraph",...t?{content:[{type:"text",text:t}]}:{}}))}}function p(e){var t;if(e.type==="text")return e.text??"";if(e.type==="resourceReference")return String(((t=e.attrs)==null?void 0:t.label)??"");if(e.type==="hardBreak")return`
`;const r=e.type==="doc"?`
`:"";return(e.content??[]).map(p).join(r)}export{c,n,p};
