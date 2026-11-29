import{p as g,i as x,h as b,e as V,j as P}from"./LightboxDocument-jBU15UNj.js";import{t as Ue,k as Me,l as He,w as $e,m as je}from"./LightboxDocument-jBU15UNj.js";import{n as D,b as U,a as M,F as H}from"./printMask-DVTXy0CI.js";import"./useTranslation-CiOO24qS.js";import"./_commonjsHelpers-BosuxZz1.js";import"./i18nInstance-C81hCH34.js";import"./main-DI2_r1BU.js";import"./index-DjDTzJwo.js";import"./WarningCircle.es-CjCZYdRN.js";import"./index-uXjuXg3A.js";import"./CaretLeft.es-CeNxP26l.js";import"./Code.es-N4GGsSeK.js";import"./DownloadSimple.es-DtNJmLqn.js";import"./index-BDQWEy7p.js";import"./index-BXWPRJJz.js";import"./DialogRoot-BZgTUIu_.js";import"./Notches.es-Cf-V6JeE.js";import"./index-Bb7RpcZZ.js";import"./index-BzWszXwk.js";import"./index-BDErINcE.js";import"./useRegisterFieldControl-B6Nbm0Ni.js";import"./FieldItemContext-C7hxA0eH.js";import"./clipboard-B42_t_iI.js";import"./index-DIa3eAhp.js";import"./index-BTg5M67m.js";import"./index-DtkFWcKf.js";import"./MagnifyingGlass.es-BNtx0B26.js";import"./index-CgZyqkWY.js";import"./index-DR5ChPwV.js";import"./index-xpmPj70v.js";const k=e=>e.replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;"),S={WHOLE_DOCUMENT:!0,USE_PROFILES:{html:!0,svg:!0,svgFilters:!0,mathMl:!0},ADD_TAGS:["use"],ADD_ATTR:["target","rel","download"],FORBID_TAGS:["script","iframe","object","embed","base","form","link"],FORBID_ATTR:["srcdoc"]},h=e=>e||globalThis.document||null,u=e=>/[A-Za-z0-9_-]/.test(e),$=(e,i)=>{let t=i+1;const o=e[t]||"";if(!o)return{value:"",nextIndex:t};if(o==="\r"||o===`
`||o==="\f")return o==="\r"&&e[t+1]===`
`&&(t+=1),{value:"",nextIndex:t+1};let r="";for(;t<e.length&&r.length<6&&/[0-9a-f]/i.test(e[t]||"");)r+=e[t],t+=1;if(r){/\s/.test(e[t]||"")&&(t+=1);const a=Number.parseInt(r,16);return{value:a===0||a>1114111?"�":String.fromCodePoint(a),nextIndex:t}}return{value:o,nextIndex:t+1}},j=e=>{let i="",t="",o=0;for(;o<e.length;){const r=e[o]||"";if(t){if(i+=r,r==="\\"){i+=e[o+1]||"",o+=2;continue}r===t&&(t=""),o+=1;continue}if(r==="/"&&e[o+1]==="*"){const n=e.indexOf("*/",o+2);o=n<0?e.length:n+2;continue}if(r==='"'||r==="'"){t=r,i+=r,o+=1;continue}if(r==="\\"){const n=$(e,o);i+=n.value,o=n.nextIndex;continue}const a=r.charCodeAt(0);i+=a<32&&r!=="	"&&r!==`
`&&r!=="\r"?" ":r,o+=1}return i},F=/^data:(?:image\/(?:avif|bmp|gif|jpeg|png|webp|x-icon)|font\/(?:collection|otf|sfnt|ttf|woff2?)|application\/(?:font-sfnt|font-woff|vnd\.ms-fontobject|x-font-opentype|x-font-ttf|x-font-woff));/i,L=e=>{const i=/^data:image\/svg\+xml(?:;charset=[A-Za-z0-9._-]+)?,([\s\S]*)$/i.exec(e);if(!i||i[1].length>1024*1024)return!1;let t;try{t=decodeURIComponent(i[1])}catch{return!1}if(!/^\s*<svg(?:\s|>)/i.test(t)||/<\/?(?:script|style|foreignObject|iframe|object|embed|form|link)\b/i.test(t)||/<!\s*(?:doctype|entity)\b/i.test(t)||/\son[a-z0-9_-]+\s*=/i.test(t)||/@import\b/i.test(t)||/url\s*\(\s*(?!["']?#)/i.test(t))return!1;for(const o of t.matchAll(/\s(?:href|xlink:href|src)\s*=\s*(["'])([\s\S]*?)\1/gi)){const r=q(o[2]||"");if(!/^#[A-Za-z0-9_.:-]+$/.test(r)&&!F.test(r))return!1}return!0},w=e=>{let i="";for(const t of e){const o=t.charCodeAt(0);o<=32||o>=127&&o<=159||(i+=t)}return i.trim()},q=w,N=/^data:(?:image\/(?:avif|bmp|gif|jpeg|png|webp|x-icon)|audio\/[a-z0-9.+-]+|video\/[a-z0-9.+-]+|text\/vtt)(?:;[^,]*)?,/i,B=e=>{const i=w(e);return i?i.startsWith("#")||/^blob:/i.test(i)?!0:N.test(i):!1},m=(e,i,t={})=>{if(!e.hasAttribute(i))return;const o=w(e.getAttribute(i)||"");(t.fragmentOnly?/^#[A-Za-z0-9_.:-]+$/.test(o):B(o))?e.setAttribute(i,o):e.removeAttribute(i)},W=e=>{let i=e.trim();const t=i[0];return(t==='"'||t==="'")&&i[i.length-1]===t&&(i=i.slice(1,-1).trim()),w(i)},Z=e=>{const i=W(e);return i?i.startsWith("#")||/^blob:/i.test(i)?!0:F.test(i)||L(i):!1},X=(e,i)=>{let t="";for(let o=i;o<e.length;o+=1){const r=e[o]||"";if(t){r==="\\"?o+=1:r===t&&(t="");continue}if(r==='"'||r==="'")t=r;else if(r===")")return o}return-1},y=e=>{let i=!1,t=!1,o="",r=0;for(;r<e.length;){const a=e[r]||"";if(o){if(a==="\\"){r+=2;continue}a===o&&(o=""),r+=1;continue}if(a==="/"&&e[r+1]==="*"){const n=e.indexOf("*/",r+2);r=n<0?e.length:n+2;continue}if(a==='"'||a==="'"){o=a,r+=1;continue}if(a==="\\"){r+=2;continue}if(a==="@"&&e.slice(r+1,r+7).toLowerCase()==="import"){const n=e[r+7]||"";(!n||!u(n))&&(i=!0)}if(e.slice(r,r+3).toLowerCase()==="url"&&!u(e[r-1]||"")){let n=r+3;for(;/\s/.test(e[n]||"");)n+=1;e[n]==="("&&(t=!0)}r+=1}return{hasImport:i,hasUrl:t}},E=e=>{const i=j(e),t=y(i),o=y(e);if(t.hasImport||t.hasUrl&&!o.hasUrl)return"";if(!o.hasUrl)return e;let r="",a="",n=0;for(;n<e.length;){const p=e[n]||"";if(a){if(r+=p,p==="\\"){r+=e[n+1]||"",n+=2;continue}p===a&&(a=""),n+=1;continue}if(p==='"'||p==="'"){a=p,r+=p,n+=1;continue}if(p==="/"&&e[n+1]==="*"){const s=e.indexOf("*/",n+2);if(s<0){r+=e.slice(n);break}r+=e.slice(n,s+2),n=s+2;continue}if(p==="\\"){r+=p,r+=e[n+1]||"",n+=2;continue}if(e.slice(n,n+3).toLowerCase()==="url"&&!u(e[n-1]||"")){let s=n+3;for(;/\s/.test(e[s]||"");)s+=1;if(e[s]==="("){const c=X(e,s+1);if(c<0)return"";const l=e.slice(s+1,c);r+=Z(l)?e.slice(n,c+1):"none",n=c+1;continue}}r+=p,n+=1}return r},C=e=>{const i=e.defaultView;if(!i)return null;const t=P(i);return t.isSupported?(t.addHook("afterSanitizeElements",o=>{var r;const a=o;if(((r=a.localName)===null||r===void 0?void 0:r.toLowerCase())!=="style")return;const n=E(a.textContent||"");n?a.textContent=n:a.remove()}),t.addHook("afterSanitizeAttributes",o=>{var r;const a=o,n=(r=a.localName)===null||r===void 0?void 0:r.toLowerCase();if(n==="a"&&(a.getAttribute("target")||"").trim().toLowerCase()==="_blank"&&a.setAttribute("rel","noopener noreferrer"),(n==="a"||n==="area")&&a.removeAttribute("ping"),a.hasAttribute("srcset")&&a.removeAttribute("srcset"),["img","audio","video","source","track","input"].includes(n||"")&&m(a,"src"),n==="video"&&m(a,"poster"),a.hasAttribute("background")&&m(a,"background"),a.namespaceURI==="http://www.w3.org/2000/svg"&&n!=="a"){const p=n==="use"||n==="mpath";m(a,"href",{fragmentOnly:p}),m(a,"xlink:href",{fragmentOnly:p})}if(a.hasAttribute("style")){const p=E(a.getAttribute("style")||"");p?a.setAttribute("style",p):a.removeAttribute("style")}}),t):null},Y=['<meta charset="utf-8" />','<meta name="viewport" content="width=device-width,initial-scale=1" />'].join(`
  `),G=(e,i)=>{const t=h(i),o=t?C(t):null;return o?`<!doctype html>
${String(o.sanitize(e,S)).replace("<head>",`<head>
  ${Y}`)}`:`<!doctype html>
<html lang="en"><head><meta charset="utf-8" /></head><body></body></html>`},A=e=>{const i=e.createElement("html");i.lang="en";const t=e.createElement("head"),o=e.createElement("meta");return o.setAttribute("charset","utf-8"),t.append(o),i.append(t,e.createElement("body")),i},K=e=>{const i=e.querySelector(":scope > head");if(!i)return e;if(!i.querySelector("meta[charset]")){const t=e.ownerDocument.createElement("meta");t.setAttribute("charset","utf-8"),i.prepend(t)}if(!i.querySelector('meta[name="viewport"]')){const t=e.ownerDocument.createElement("meta");t.setAttribute("name","viewport"),t.setAttribute("content","width=device-width,initial-scale=1");const o=i.querySelector("meta[charset]");o==null||o.after(t)}return e},J=(e,i)=>{const t=h(i);if(!t)throw new Error("A browser document is required to build printable DOM.");const o=C(t);if(!o)return A(t);const r=o.sanitize(e,{...S,RETURN_DOM:!0});return!r||r.nodeType!==1||r.localName.toLowerCase()!=="html"?A(t):K(r)},Q=`
  * { box-sizing: border-box; }
  html, body { margin: 0; min-height: 100%; background: #f2f4f7; color: #172033; font-family: Aptos, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  body { padding: 24px; }
  .viewer-export-shell { position: relative; min-height: calc(100vh - 48px); overflow: visible; background: #f2f4f7; }
  .viewer-export-content { position: relative; z-index: 1; contain: none; width: 100%; min-height: 100%; overflow: visible; }
  .viewer-export-watermark { position: absolute; inset: 0; pointer-events: none; z-index: 20; background-repeat: repeat; print-color-adjust: exact; -webkit-print-color-adjust: exact; }
  .viewer-export-content .file-render,
  .viewer-export-content .file-viewer,
  .viewer-export-content .viewer-stage,
  .viewer-export-content .content,
  .viewer-export-content .pdf-shell,
  .viewer-export-content .pdf-content,
  .viewer-export-content .pdf-viewport,
  .viewer-export-content .pdf-wrapper,
  .viewer-export-content .docx-fit-viewer,
  .viewer-export-content .docx-wrapper,
  .viewer-export-content .docx-canvas-wrapper,
  .viewer-export-content .msdoc-stage,
  .viewer-export-content .msdoc-paged-view,
  .viewer-export-content .code-viewer,
  .viewer-export-content .markdown-viewer,
  .viewer-export-content .email-shell,
  .viewer-export-content .archive-shell,
  .viewer-export-content .eda-shell,
  .viewer-export-content .ebook-shell,
  .viewer-export-content .umd-shell,
  .viewer-export-content .drawing-shell,
  .viewer-export-content .audio-shell,
  .viewer-export-content .cad-shell,
  .viewer-export-content .cad-body,
  .viewer-export-content .cad-canvas-wrap,
  .viewer-export-content .dwg-preview-frame {
    position: relative !important;
    inset: auto !important;
    contain: none !important;
    width: 100% !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: none !important;
    overflow: visible !important;
  }
  .viewer-export-content .docx-wrapper {
    display: block !important;
    padding: 0 !important;
    background: transparent !important;
  }
  .viewer-export-content .docx-canvas-wrapper {
    display: block !important;
    padding: 0 !important;
    background: transparent !important;
  }
  .viewer-export-content .docx-print-document {
    display: block !important;
    width: fit-content !important;
    max-width: 100% !important;
    height: auto !important;
    overflow: visible !important;
    margin: 0 auto !important;
  }
  .viewer-export-content .docx-page-frame {
    position: relative !important;
    width: var(--viewer-print-page-width, fit-content) !important;
    height: var(--viewer-print-page-height, auto) !important;
    min-height: var(--viewer-print-page-height, 0) !important;
    max-width: 100% !important;
    margin: 0 auto 18px !important;
    overflow: hidden !important;
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
  }
  .viewer-export-content .docx-canvas-sheet {
    position: relative !important;
    contain: none !important;
    width: var(--viewer-print-page-width, 794px) !important;
    height: var(--viewer-print-page-height, 1123px) !important;
    min-height: var(--viewer-print-page-height, 1123px) !important;
    max-width: 100% !important;
    margin: 0 auto 18px !important;
    overflow: hidden !important;
    box-shadow: none !important;
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
  }
  .viewer-export-content .docx-canvas-sheet > img {
    display: block !important;
    width: 100% !important;
    height: 100% !important;
    max-width: none !important;
    object-fit: fill;
  }
  .viewer-export-content .msdoc-page {
    position: relative !important;
    width: var(--viewer-print-page-width, 794px) !important;
    min-height: var(--viewer-print-page-height, 1123px) !important;
    max-width: 100% !important;
    height: auto !important;
    margin: 0 auto 18px !important;
    overflow: visible !important;
    break-after: page;
    page-break-after: always;
  }
  .viewer-export-content .docx-page-frame:last-child,
  .viewer-export-content .docx-canvas-sheet:last-child,
  .viewer-export-content .msdoc-page:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .viewer-export-content .docx-page-frame > section.docx {
    position: relative !important;
    top: auto !important;
    left: auto !important;
    width: var(--viewer-print-page-width, auto) !important;
    min-height: var(--viewer-print-page-height, auto) !important;
    max-width: none !important;
    margin: 0 auto !important;
    overflow: visible !important;
    transform: none !important;
    box-shadow: none !important;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .viewer-export-content .msdoc-stage {
    display: block !important;
    padding: 0 !important;
    background: transparent !important;
  }
  .viewer-export-content .msdoc-paged-view {
    display: block !important;
    gap: 0 !important;
    padding: 0 !important;
    background: transparent !important;
  }
  .viewer-export-content .msdoc-page > .msdoc-root {
    margin: 0 auto !important;
    box-shadow: none !important;
    overflow: visible !important;
  }
  .viewer-export-content .pdf-toolbar,
  .viewer-export-content .pdf-nav-pane,
  .viewer-export-content .viewer-actions,
  .viewer-export-content .code-toolbar,
  .viewer-export-content .umd-toolbar,
  .viewer-export-content .drawing-toolbar,
  .viewer-export-content .cad-toolbar {
    display: none !important;
  }
  .viewer-export-content .pdf-content,
  .viewer-export-content .pdf-shell--nav-hidden .pdf-content,
  .viewer-export-content .cad-body.without-layers {
    display: block !important;
    grid-template-columns: none !important;
  }
  .viewer-export-content .pdfViewer { padding: 0 !important; }
  .viewer-export-content .pdfViewer .page {
    margin: 0 auto 16px !important;
    border: 0 !important;
    box-shadow: none !important;
    break-after: page;
    page-break-after: always;
  }
  .viewer-export-content .pdfViewer .page:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .viewer-export-content .pdf-export-document {
    display: grid;
    justify-items: center;
    gap: 18px;
    padding: 4px 0;
  }
  .viewer-export-content .pdf-export-page {
    width: var(--viewer-print-page-width, auto);
    height: var(--viewer-print-page-height, auto);
    max-width: 100%;
    overflow: hidden;
    background: #ffffff;
    box-shadow: 0 12px 32px rgba(15, 23, 42, 0.12);
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
  }
  .viewer-export-content .pdf-export-page:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .viewer-export-content .pdf-export-page img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }
  .viewer-export-content .pptx-wrapper {
    width: 100% !important;
    max-width: 100% !important;
    height: auto !important;
    overflow: visible !important;
    transform: none !important;
  }
  .viewer-export-content .pptx-wrapper .slide {
    margin: 0 auto 18px !important;
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
    box-shadow: none !important;
  }
  .viewer-export-content .pptx-wrapper .slide:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .viewer-export-content .ofd-stage {
    padding: 0 !important;
    overflow: visible !important;
  }
  .viewer-export-content .ofd-page,
  .viewer-export-content .drawing-svg,
  .viewer-export-content .cad-canvas-wrap,
  .viewer-export-content .dwg-preview-frame {
    break-inside: avoid;
    page-break-inside: avoid;
    break-after: page;
    page-break-after: always;
    box-shadow: none !important;
  }
  .viewer-export-content .ofd-page:last-child,
  .viewer-export-content .drawing-svg:last-child,
  .viewer-export-content .cad-canvas-wrap:last-child,
  .viewer-export-content .dwg-preview-frame:last-child {
    break-after: auto;
    page-break-after: auto;
  }
  .viewer-export-content .code-area {
    overflow: visible !important;
    white-space: pre-wrap !important;
    word-break: break-word !important;
  }
  .viewer-export-content .umd-body,
  .viewer-export-content .umd-stage-wrap,
  .viewer-export-content .umd-stage {
    display: block !important;
    height: auto !important;
    max-height: none !important;
    overflow: visible !important;
  }
  .viewer-export-content .umd-toc {
    display: none !important;
  }
  img, canvas, svg, video { max-width: 100%; }
  @media print {
    @page { margin: 12mm; }
    html, body { min-height: auto; background: #ffffff; }
    body { padding: 0; }
    .viewer-export-shell,
    .viewer-export-content {
      min-height: 0;
      overflow: visible;
      background: #ffffff;
    }
    .viewer-export-content .pdf-export-document {
      display: block;
      padding: 0;
    }
    .viewer-export-content .pdf-export-page {
      width: var(--viewer-print-page-width, auto) !important;
      height: var(--viewer-print-page-height, auto) !important;
      max-width: none !important;
      margin: 0;
      overflow: hidden;
      box-shadow: none;
    }
    .viewer-export-content .docx-page-frame {
      width: var(--viewer-print-page-width, auto) !important;
      height: var(--viewer-print-page-height, auto) !important;
      min-height: var(--viewer-print-page-height, 0) !important;
      max-width: none !important;
      margin: 0 !important;
      overflow: hidden !important;
    }
    .viewer-export-content .docx-canvas-sheet {
      contain: none !important;
      width: var(--viewer-print-page-width, 794px) !important;
      height: var(--viewer-print-page-height, 1123px) !important;
      min-height: var(--viewer-print-page-height, 1123px) !important;
      max-width: none !important;
      margin: 0 !important;
      overflow: hidden !important;
      box-shadow: none !important;
    }
    .viewer-export-content .msdoc-page {
      width: var(--viewer-print-page-width, 794px) !important;
      min-height: var(--viewer-print-page-height, 1123px) !important;
      max-width: none !important;
      margin: 0 !important;
      overflow: visible !important;
    }
    .viewer-export-content .docx-page-frame > section.docx,
    .viewer-export-content .msdoc-page > .msdoc-root {
      width: var(--viewer-print-page-width, 100%) !important;
      max-width: none !important;
      border: 0 !important;
    }
    .viewer-export-content .pptx-wrapper .slide,
    .viewer-export-content .ofd-page,
    .viewer-export-content .drawing-svg,
    .viewer-export-content .cad-canvas-wrap,
    .viewer-export-content .dwg-preview-frame {
      box-shadow: none !important;
    }
  }
`,ee=e=>{const i=h(e);return i?Array.from(i.querySelectorAll('style, link[rel="stylesheet"]')).map(t=>{var o;if(t.localName.toLowerCase()==="style")return`<style>${t.textContent||""}</style>`;const r=t;try{const a=Array.from(((o=r.sheet)===null||o===void 0?void 0:o.cssRules)||[]).map(n=>n.cssText).join(`
`);return a?`<style data-viewer-inlined-stylesheet>${a}</style>`:""}catch{return""}}).filter(Boolean).join(`
`):""},_=({contentHtml:e,includeDocumentStyles:i=!0,printStyle:t="",title:o,watermarkInlineStyle:r="",mask:a=null,documentRef:n})=>{var p,s;const c=r?`<div class="viewer-export-watermark" style="${k(r)}"></div>`:"",l=D(a),d=l?{...l,regions:(p=l.regions)===null||p===void 0?void 0:p.filter(v=>v.pageIndex===void 0),stamps:(s=l.stamps)===null||s===void 0?void 0:s.filter(v=>v.pageIndex===void 0)}:null,f=U(d),T=M(e,l),R=i?ee(n):"",I=t?`<style data-viewer-print-style>${t}</style>`:"",O=l?`<style data-viewer-print-mask-style>${H}</style>`:"";return`<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${k(o)}</title>
  ${R}
  <style>${Q}</style>
  ${O}
</head>
<body>
  <main class="viewer-export-shell">
    <div class="viewer-export-content">${T}</div>
    ${f}
    ${c}
  </main>
  ${I}
</body>
</html>`},te=e=>G(_(e),e.documentRef),re=e=>J(_(e),e.documentRef),z=async({source:e,mode:i="export",title:t,adapter:o=null,watermarkInlineStyle:r="",mask:a=null})=>{const n={mode:i,title:t},p=o==null?void 0:o.toHtml,s=D(a);if(p){await g(e,o);const d=await x(await p(n)),f=await b(o,n);return{contentHtml:d,includeDocumentStyles:o.includeDocumentStyles!==!1,printStyle:f,title:t,watermarkInlineStyle:r,mask:s,documentRef:e.ownerDocument}}await g(e,o);const c=e.cloneNode(!0);c.querySelectorAll(".viewer-watermark").forEach(d=>d.remove()),V(e,c);const l=await b(o,n);return{contentHtml:await x(c.innerHTML),printStyle:l,title:t,watermarkInlineStyle:r,mask:s,documentRef:e.ownerDocument}},Ie=async e=>te(await z(e)),Oe=async e=>re(await z(e));export{re as buildExportDomDocument,te as buildExportHtmlDocument,Oe as buildFileViewerRenderedDomDocument,Ie as buildFileViewerRenderedHtmlDocument,ee as collectDocumentStyles,x as inlineFileViewerBlobUrlsInHtml,g as prepareFileViewerRenderedContentForSnapshot,V as replaceFileViewerCanvasWithImages,b as resolveFileViewerPrintStyle,J as sanitizeFileViewerExportDocumentDom,G as sanitizeFileViewerExportDocumentHtml,Ue as triggerFileViewerBlobDownload,Me as triggerFileViewerUrlDownload,He as waitForFileViewerImages,$e as waitForFileViewerNextPaint,je as waitForFileViewerPrintWindowReady};
