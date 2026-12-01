const h="/soiawork/assets/sheet.worker-xgQkhiaa.js";function g(o,i,p){function r(s){const e=s.replace(/^#/,"");if(/^[\da-f]{6}$/i.test(e))return[0,2,4].map(t=>parseInt(e.slice(t,t+2),16));if(/^[\da-f]{3}$/i.test(e))return[...e].map(t=>parseInt(t+t,16));const n=s.match(/^rgba?\(\s*(\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)/);return n?n.slice(1,4).map(Number):void 0}function f(s){return s.map(e=>e/255).map(e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4).reduce((e,n,t)=>e+n*[.2126,.7152,.0722][t],0)}function c(s,e){const n=f(s),t=f(e);return(Math.max(n,t)+.05)/(Math.min(n,t)+.05)}function u(s,e){const n=r(s),t=r(e);if(!n||!t||c(n,t)>=4.5)return s;const a=c([255,255,255],t)>c([0,0,0],t)?255:0;for(let d=1;d<=100;d++){const m=n.map(l=>Math.round(l+(a-l)*d/100));if(c(m,t)>=4.5)return`#${m.map(l=>l.toString(16).padStart(2,"0")).join("")}`}return s}for(const s of Object.values(o)){const e=s.style??(s.style={}),n=e.backgroundColor||i,t=!e.backgroundColor&&(!e.color||/^#(?:000000|000|202124)$/i.test(e.color))?p:e.color||"#202124";e.color=u(t,n);for(const a of s.richText??[])a.color=u(a.color||e.color,n)}}function b(o){const i=new URL(h,document.baseURI).href,p=o==="dark"||o==="system"&&matchMedia("(prefers-color-scheme: dark)").matches,r=`
    const adaptCells = ${g.toString()};
    const send = self.postMessage.bind(self);
    self.postMessage = (response, ...rest) => {
      const cells = response?.payload?.sheetData?.cell;
      if (cells && ${p}) adaptCells(cells, '#111827', '#e5e7eb');
      send(response, ...rest);
    };
    const pending = [];
    self.onmessage = event => pending.push(event);
    import(${JSON.stringify(i)}).then(() => {
      for (const event of pending) self.onmessage(event);
    });
  `;return URL.createObjectURL(new Blob([r],{type:"text/javascript"}))}export{b as createSpreadsheetWorkerUrl};
