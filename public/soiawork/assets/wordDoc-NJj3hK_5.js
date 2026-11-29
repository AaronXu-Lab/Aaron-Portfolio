import{d as W,u as Z,f as R,g as $}from"./LightboxDocument-jBU15UNj.js";import{b as L,a as T,f as D}from"./printLayout-DsaPjbUX.js";import{p as V,s as I,d as N}from"./viewer-ByAq47pn.js";import"./useTranslation-CiOO24qS.js";import"./_commonjsHelpers-BosuxZz1.js";import"./i18nInstance-C81hCH34.js";import"./main-DI2_r1BU.js";import"./index-DjDTzJwo.js";import"./WarningCircle.es-CjCZYdRN.js";import"./index-uXjuXg3A.js";import"./CaretLeft.es-CeNxP26l.js";import"./Code.es-N4GGsSeK.js";import"./DownloadSimple.es-DtNJmLqn.js";import"./index-BDQWEy7p.js";import"./index-BXWPRJJz.js";import"./DialogRoot-BZgTUIu_.js";import"./Notches.es-Cf-V6JeE.js";import"./index-Bb7RpcZZ.js";import"./index-BzWszXwk.js";import"./index-BDErINcE.js";import"./useRegisterFieldControl-B6Nbm0Ni.js";import"./FieldItemContext-C7hxA0eH.js";import"./clipboard-B42_t_iI.js";import"./index-DIa3eAhp.js";import"./index-BTg5M67m.js";import"./index-DtkFWcKf.js";import"./MagnifyingGlass.es-BNtx0B26.js";import"./index-CgZyqkWY.js";import"./index-DR5ChPwV.js";import"./index-xpmPj70v.js";const F='<span class="msdoc-page-break"></span>',G='<p class="msdoc-paragraph"><br></p>',l={width:794,height:1123},z=.24,P=3,O=.15,j=`
.msdoc-stage{
  box-sizing:border-box;
  min-height:100%;
  padding:32px 24px 48px;
  background:var(--file-viewer-render-surface-background,#ececec);
  display:flex;
  flex-direction:column;
  align-items:center;
  gap:24px;
}
.msdoc-page{
  width:min(100%,794px);
  box-sizing:border-box;
}
.msdoc-page > .msdoc-root{
  box-sizing:border-box;
  width:100%;
  max-width:none;
  min-height:1123px;
  padding:clamp(24px,7%,96px) clamp(20px,6%,88px);
  background:#fff;
  border:1px solid #d9d9d9;
  box-shadow:0 1px 3px rgba(0,0,0,0.08), 0 12px 32px rgba(0,0,0,0.12);
  overflow-wrap:anywhere;
}
/* 表格不能沿用正文的 anywhere 断词，否则旧 DOC 的列宽和单元格内容会被过度压缩。 */
.msdoc-page .msdoc-table{
  display:table;
  width:auto;
  max-width:100%;
  table-layout:auto!important;
  border-collapse:collapse;
  border-spacing:0;
}
.msdoc-page .msdoc-table tbody,
.msdoc-page .msdoc-table tr{
  width:auto;
}
.msdoc-page .msdoc-cell{
  min-width:1.5em;
  padding:4px 6px;
  vertical-align:top;
  word-break:normal;
  overflow-wrap:normal;
  white-space:normal;
}
.msdoc-page .msdoc-cell .msdoc-paragraph{
  margin:0 0 4px;
  word-break:normal;
  overflow-wrap:break-word;
}
.msdoc-page .msdoc-cell .msdoc-paragraph:last-child{
  margin-bottom:0;
}
.msdoc-page .msdoc-cell span{
  white-space:normal!important;
}
.msdoc-page .msdoc-page-break{
  display:none;
}
[data-viewer-theme='dark'] .msdoc-stage{
  background:var(--file-viewer-render-surface-background,#111827);
}
[data-viewer-theme='dark'] .msdoc-page > .msdoc-root{
  color-scheme:dark;
  background:#161b22;
  border-color:rgba(139,148,158,.24);
  color:#e6edf3;
  box-shadow:0 18px 44px rgba(0,0,0,.36);
}
[data-viewer-theme='dark'] .msdoc-page > .msdoc-root span[style*='color:#000000']{
  color:#e6edf3!important;
}
[data-viewer-theme='dark'] .msdoc-page .msdoc-link{
  color:#58a6ff;
}
[data-viewer-theme='dark'] .msdoc-page .msdoc-attachment{
  border-color:rgba(139,148,158,.3);
  background:#21262d;
  color:#58a6ff;
}
@media (prefers-color-scheme:dark){
  [data-viewer-theme='system'] .msdoc-stage{
    background:var(--file-viewer-render-surface-background,#111827);
  }
  [data-viewer-theme='system'] .msdoc-page > .msdoc-root{
    color-scheme:dark;
    background:#161b22;
    border-color:rgba(139,148,158,.24);
    color:#e6edf3;
    box-shadow:0 18px 44px rgba(0,0,0,.36);
  }
  [data-viewer-theme='system'] .msdoc-page > .msdoc-root span[style*='color:#000000']{
    color:#e6edf3!important;
  }
  [data-viewer-theme='system'] .msdoc-page .msdoc-link{
    color:#58a6ff;
  }
  [data-viewer-theme='system'] .msdoc-page .msdoc-attachment{
    border-color:rgba(139,148,158,.3);
    background:#21262d;
    color:#58a6ff;
  }
}
@media (max-width: 860px){
  .msdoc-stage{
    padding:16px 12px 24px;
    gap:16px;
  }
  .msdoc-page{
    width:100%;
  }
  .msdoc-page > .msdoc-root{
    min-height:auto;
    padding:24px 20px;
    box-shadow:none;
  }
}
`,B=`
.msdoc-zoom-viewer{
  box-sizing:border-box;
  height:100%;
  overflow:auto;
  background:var(--file-viewer-render-surface-background,#ececec);
}
[data-viewer-theme='dark'] .msdoc-zoom-viewer{
  background:var(--file-viewer-render-surface-background,#111827);
}
@media (prefers-color-scheme:dark){
  [data-viewer-theme='system'] .msdoc-zoom-viewer{
    background:var(--file-viewer-render-surface-background,#111827);
  }
}
.msdoc-zoom-viewer .msdoc-stage{
  min-width:max-content;
}
.msdoc-zoom-viewer .msdoc-page{
  position:relative;
  max-width:none;
  overflow:visible;
}
.msdoc-zoom-viewer .msdoc-page > .msdoc-root{
  position:absolute;
  top:0;
  left:50%;
  width:${l.width}px;
  max-width:none;
  margin:0;
  transform-origin:top center;
}
`,K=t=>t.ownerDocument.defaultView;function X(t){return t.replace(/<(p|table|section)([^>]*?)style="([^"]*?\bbreak-before\s*:\s*page;?[^"]*?)"([^>]*)>/gi,r=>`${F}${r}`)}function U(t){return`<div class="msdoc-stage">${X(t).split(F).map(n=>`<section class="msdoc-page"><div class="msdoc-root">${n||G}</div></section>`).join("")}</div>`}function Y(t){const r=t.cloneNode(!0);return r.classList.remove("msdoc-zoom-viewer"),r.querySelectorAll("style[data-msdoc-zoom]").forEach(e=>e.remove()),r.querySelectorAll(".msdoc-stage, .msdoc-page, .msdoc-root").forEach(e=>{e.style.height="auto",e.style.maxHeight="none",e.style.overflow="visible",e.style.transform="none"}),r.querySelectorAll(".msdoc-page").forEach((e,n)=>{e.dataset.viewerPrintPageIndex=String(n),T(e,l,{heightMode:"min"}),e.style.position="relative",e.style.width=D(l.width),e.style.maxWidth="none",e.style.margin="0 auto 18px";const i=e.querySelector(".msdoc-root");i&&(i.style.position="relative",i.style.top="auto",i.style.left="auto",i.style.width=D(l.width),i.style.maxWidth="none",i.style.minHeight=D(l.height),i.style.height="auto",i.style.transform="none",i.style.transformOrigin="top left",i.style.boxShadow="none",i.style.border="0",i.style.overflow="visible")}),r.innerHTML}function q(){return L({selector:".viewer-export-content .msdoc-page",width:l.width,height:l.height,heightMode:"min"})}function J(t){const r=Array.from(t.querySelectorAll(".msdoc-page"));if(!r.length)return()=>{};t.classList.add("msdoc-zoom-viewer");const e=K(t),n=e==null?void 0:e.ResizeObserver,i=t.ownerDocument.createElement("style");i.dataset.msdocZoom="true",i.textContent=B,t.prepend(i);const w=R();let m=0,h=1,s=1,c=1;const y=o=>Math.min(P,Math.max(z,Number(o.toFixed(2)))),p=()=>{let o=s,a=c,v=!1;r.forEach(f=>{const g=f.querySelector(".msdoc-root");if(!g)return;const M=g.offsetWidth||l.width,E=Math.max(g.scrollHeight,g.offsetHeight,l.height),H=Math.max(t.clientWidth-48,120),C=Math.min(1,Math.max(z,H/M)),A=y(C*h);v||(o=A,a=C,v=!0),g.style.transform=`translateX(-50%) scale(${A})`,f.style.width=`${Math.ceil(Math.max(M*A,120))}px`,f.style.height=`${Math.ceil(E*A)}px`}),v&&(s=o,c=a,w.emit())},x=()=>{if(!e){p();return}e.cancelAnimationFrame(m),m=e.requestAnimationFrame(()=>{p()})},b=()=>({scale:s,label:`${Math.round(s*100)}%`,canZoomIn:s<P,canZoomOut:s>z,canReset:h!==1,minScale:z,maxScale:P}),u=o=>(h=Math.min(6,Math.max(.2,Number(o.toFixed(2)))),e==null||e.cancelAnimationFrame(m),p(),b()),S=o=>u(o/Math.max(c,.01)),k=()=>{var o;const a=(o=r[0])===null||o===void 0?void 0:o.querySelector(".msdoc-root");return{width:(a==null?void 0:a.offsetWidth)||l.width,height:l.height}},_=o=>{var a,v;const f=k(),g=o.mode==="auto"?"width":o.mode,M=$({mode:g,viewportWidth:Math.max(1,o.viewportWidth||t.clientWidth||0),viewportHeight:Math.max(1,o.viewportHeight||t.clientHeight||0),contentWidth:f.width,contentHeight:f.height,minScale:(a=o.minScale)!==null&&a!==void 0?a:z,maxScale:(v=o.maxScale)!==null&&v!==void 0?v:P});if(!M)return{applied:!1,mode:o.mode,resize:o.resize,source:o.source,reason:"unmeasurable",provider:"zoom"};const E=S(M);return{applied:!0,mode:o.mode,resize:o.resize,scale:E.scale,source:o.source,provider:"zoom"}};t.dataset.viewerZoomProvider="doc",W(t,{zoomIn:()=>u((s+O)/Math.max(c,.01)),zoomOut:()=>u((s-O)/Math.max(c,.01)),resetZoom:()=>u(1),setZoom:S,fit:_,getState:b,subscribe:w.subscribe});const d=n?new n(x):null;return d==null||d.observe(t),r.forEach(o=>{const a=o.querySelector(".msdoc-root");a&&(d==null||d.observe(a))}),p(),()=>{e==null||e.cancelAnimationFrame(m),d==null||d.disconnect(),Z(t),i.remove(),t.classList.remove("msdoc-zoom-viewer")}}async function Ee(t,r,e){var n,i,w,m,h,s,c,y,p,x,b;const u=await V(t,{renderOptions:{reviewMode:(w=(i=(n=e==null?void 0:e.options)===null||n===void 0?void 0:n.docx)===null||i===void 0?void 0:i.reviewMode)!==null&&w!==void 0?w:"all",css:`${N()}
${j}`,externalLinkPolicy:(s=(h=(m=e==null?void 0:e.options)===null||m===void 0?void 0:m.docx)===null||h===void 0?void 0:h.externalLinkPolicy)!==null&&s!==void 0?s:"block",externalResourcePolicy:(p=(y=(c=e==null?void 0:e.options)===null||c===void 0?void 0:c.docx)===null||y===void 0?void 0:y.externalResourcePolicy)!==null&&p!==void 0?p:"block"}}),S=r.ownerDocument.defaultView;if(!S)throw new Error("The DOC target must belong to a browser document");const k=r.ownerDocument.createElement("style");k.dataset.msdoc="",k.textContent=u.css;const _=r.ownerDocument.createElement("div");_.append(I(U(u.html),S)),r.replaceChildren(k,...Array.from(_.childNodes));const d=J(r);return(x=e==null?void 0:e.registerExportAdapter)===null||x===void 0||x.call(e,{includeDocumentStyles:!1,getPrintMaskPages:()=>Array.from(r.querySelectorAll(".msdoc-page")),printStyle:q,toHtml:()=>Y(r)}),(b=e==null?void 0:e.registerThumbnailAdapter)===null||b===void 0||b.call(e,{getTarget:()=>r.querySelector(".msdoc-page")||r}),{$el:r,unmount(){var o,a;(o=e==null?void 0:e.registerExportAdapter)===null||o===void 0||o.call(e,null),(a=e==null?void 0:e.registerThumbnailAdapter)===null||a===void 0||a.call(e,null),d(),r.replaceChildren()}}}export{Ee as default};
