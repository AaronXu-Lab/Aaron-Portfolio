import{j as w}from"./base-7ARoYoYY.js";import{r as $}from"./index-B1K4JN5B.js";import{F as S}from"./index--QPaEenP.js";import{g as k}from"./automation-file-input-CMBMKwgt.js";import{i as U}from"./files-display-O1C6UNB4.js";import{t as A}from"./data-D9Vhv_e5.js";import{p as u}from"./data-BR_ExEvn.js";import{s as b,p as h}from"./store-3lKua5dr.js";import{d as E}from"./preview-formats-CHVMjvyP.js";function F(o){if(b(h.getState()))return o==="gen_file_61"?u("files/brand-list.zip"):void 0}const l=[["周一",312,21840],["周二",286,20020],["周三",341,23870],["周四",365,25550],["周五",428,29960],["周六",516,36120],["周日",472,33040]];function c(o){return`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" font-family="system-ui, sans-serif">
<rect width="640" height="360" fill="#ffffff"/>
<text x="40" y="36" font-size="18" font-weight="600" fill="#151513">咖啡店周销量（杯）</text>
<text x="40" y="58" font-size="12" fill="#6d6c66">2026 第 51 周 · 门店 A2</text>
<line x1="40" y1="280" x2="620" y2="280" stroke="#e6e6e1"/>${l.map(([i,n],e)=>{const f=Math.round(n/520*220),r=60+e*80,a=o?`<animate attributeName="height" from="0" to="${f}" dur="1.2s" begin="${e*.15}s" fill="freeze" repeatCount="indefinite"/><animate attributeName="y" from="280" to="${280-f}" dur="1.2s" begin="${e*.15}s" fill="freeze" repeatCount="indefinite"/>`:"";return`<rect x="${r}" y="${280-f}" width="44" height="${f}" rx="6" fill="${e>=5?"#805a49":"#c9b3a8"}">${a}</rect><text x="${r+22}" y="${270-f}" text-anchor="middle" font-size="13" fill="#55554e">${n}</text><text x="${r+22}" y="304" text-anchor="middle" font-size="13" fill="#6d6c66">${i}</text>`}).join("")}</svg>`}const C=["日期,星期,杯数,销售额（元）,客单价（元）,热销单品",...l.map(([o,s,t],i)=>`2026-12-${String(14+i).padStart(2,"0")},${o},${s},${t},${(t/s).toFixed(1)},${i%2?"燕麦拿铁":"美式"}`)].join(`
`),M=`# 咖啡店周销量报告 · 第 51 周

## 结论

- 本周共售出 **2,720 杯**，销售额 **¥190,400**，环比上周 +8.6%。
- 周末两天贡献 36% 的杯量，燕麦拿铁连续三周位列第一。
- 周三午间新品试饮带动当日杯量 +19%。

## 每日明细

| 日期 | 杯数 | 销售额（元） |
| --- | ---: | ---: |
${l.map(([o,s,t])=>`| ${o} | ${s} | ${t.toLocaleString("en-US")} |`).join(`
`)}

## 下周建议

1. 周末早高峰加开一个出杯位。
2. 燕麦奶库存按 1.2 倍备货。
3. 周三继续做新品试饮，观察复购。
`,L=`咖啡店周销量摘要 · 2026 第 51 周

总杯数      2,720 杯（环比 +8.6%）
销售额      ¥190,400
客单价      ¥70.0
最佳单日    周六 516 杯
热销单品    燕麦拿铁 / 美式 / 生椰拿铁

备注：数据来自门店 A2 收银系统，已剔除退款与员工餐。`,z=JSON.stringify({week:51,store:"A2",currency:"CNY",totalCups:2720,revenue:190400,days:l.map(([o,s,t])=>({day:o,cups:s,revenue:t})),topItems:["燕麦拿铁","美式","生椰拿铁"]},null,2),P=`<?xml version="1.0" encoding="UTF-8"?>
<weeklySales week="51" store="A2" currency="CNY">
${l.map(([o,s,t])=>`  <day name="${o}" cups="${s}" revenue="${t}"/>`).join(`
`)}
  <total cups="2720" revenue="190400"/>
</weeklySales>`,j=`<!doctype html>
<html lang="zh-Hans"><head><meta charset="utf-8"><title>咖啡店周销量看板</title>
<style>
body{margin:0;padding:32px;font:14px/1.6 system-ui,'PingFang SC',sans-serif;color:#151513;background:#fbfbf9}
h1{margin:0 0 4px;font-size:22px;font-weight:600}p{margin:0 0 24px;color:#6d6c66}
.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-bottom:24px}
.kpi{padding:16px;border-radius:12px;background:#fff;border:1px solid #e6e6e1}.kpi b{display:block;font-size:24px;font-weight:600}
.chart{padding:16px;border-radius:12px;background:#fff;border:1px solid #e6e6e1}
button{margin-top:16px;padding:8px 14px;border-radius:999px;border:1px solid #e6e6e1;background:#fff;font:inherit;cursor:pointer}
</style></head><body>
<h1>咖啡店周销量看板</h1><p>2026 第 51 周 · 门店 A2</p>
<div class="kpis"><div class="kpi">总杯数<b>2,720</b></div><div class="kpi">销售额<b>¥190,400</b></div><div class="kpi">环比<b>+8.6%</b></div></div>
<div class="chart">${c(!1).replace("<svg ",'<svg style="width:100%;height:auto" ')}</div>
<button type="button" id="toggle">只看周末</button>
<script>
document.getElementById('toggle').addEventListener('click', e => {
  const on = e.target.textContent === '只看周末'
  document.querySelectorAll('.chart rect[rx]').forEach((r, i) => { r.style.opacity = on && i < 5 ? 0.2 : 1 })
  e.target.textContent = on ? '显示全部' : '只看周末'
})
<\/script></body></html>`;function m(){const t=[261.63,293.66,329.63,392,440,523.25,587.33],i=l.map(([,r])=>r).sort((r,a)=>r-a),n=new Int16Array(11025*l.length);l.forEach(([,r],a)=>{const _=t[i.indexOf(r)];for(let p=0;p<11025;p++){const d=p/22050,v=Math.min(1,d/.01)*Math.exp(-5*d)*(1-p/11025),y=Math.sin(2*Math.PI*_*d)+.3*Math.sin(4*Math.PI*_*d);n[a*11025+p]=y*v*14e3}});const e=new DataView(new ArrayBuffer(44)),f=(r,a)=>[...a].forEach((_,p)=>e.setUint8(r+p,_.charCodeAt(0)));return f(0,"RIFF"),e.setUint32(4,36+n.byteLength,!0),f(8,"WAVEfmt "),e.setUint32(16,16,!0),e.setUint16(20,1,!0),e.setUint16(22,1,!0),e.setUint32(24,22050,!0),e.setUint32(28,22050*2,!0),e.setUint16(32,2,!0),e.setUint16(34,16,!0),f(36,"data"),e.setUint32(40,n.byteLength,!0),new Blob([e,n],{type:"audio/wav"})}const g={file_sp_coffee_01:{asset:"lightbox/report.pdf",type:"application/pdf"},file_sp_coffee_02:{asset:"lightbox/notes.docx",type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},file_sp_coffee_03:{asset:"lightbox/workbook.xlsx",type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"},file_sp_coffee_04:{asset:"lightbox/slides.pptx",type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"},file_sp_coffee_05:{text:j,type:"text/html"},file_sp_coffee_06:{text:M,type:"text/markdown"},file_sp_coffee_07:{text:L,type:"text/plain"},file_sp_coffee_08:{text:C,type:"text/csv"},file_sp_coffee_09:{text:z,type:"application/json"},file_sp_coffee_10:{text:P,type:"application/xml"},file_sp_coffee_11:{text:c(!1),type:"image/svg+xml"},file_sp_coffee_12:{blob:()=>new Blob([c(!1)],{type:"image/svg+xml"})},file_sp_coffee_13:{blob:()=>new Blob([c(!1)],{type:"image/svg+xml"})},file_sp_coffee_14:{blob:()=>new Blob([c(!1)],{type:"image/svg+xml"})},file_sp_coffee_15:{blob:()=>new Blob([c(!0)],{type:"image/svg+xml"})},file_sp_coffee_16:{blob:m},file_sp_coffee_17:{blob:m},file_sp_coffee_18:{asset:"lightbox/motion.mp4",type:"video/mp4"},file_sp_coffee_19:{asset:"files/brand-list.zip",type:"application/zip"}},R={pdf:"file_sp_coffee_01",doc:"file_sp_coffee_02",docx:"file_sp_coffee_02",xls:"file_sp_coffee_03",xlsx:"file_sp_coffee_03",ppt:"file_sp_coffee_04",pptx:"file_sp_coffee_04",svg:"file_sp_coffee_11",png:"file_sp_coffee_12",jpg:"file_sp_coffee_13",jpeg:"file_sp_coffee_13",webp:"file_sp_coffee_14",gif:"file_sp_coffee_15",mp4:"file_sp_coffee_18",mov:"file_sp_coffee_18",webm:"file_sp_coffee_18",zip:"file_sp_coffee_19"},x=new Map;function D(o,s){var a;if(!b(h.getState()))return;const t=g[o]?o:R[((a=s.split(".").pop())==null?void 0:a.toLowerCase())??""],i=t?g[t]:void 0;if(!t||!i)return;let n=x.get(t);n||(n="asset"in i?u(i.asset):URL.createObjectURL("text"in i?new Blob([i.text],{type:i.type}):i.blob()),x.set(t,n));const e="text"in i?i.text:void 0,{filename:f,...r}=E(s,null,(e==null?void 0:e.length)??0);return{...r,authorized:!0,text:e,previewUrl:n,downloadUrl:n,originalFilename:s,viewerFilename:f}}function O(o,s){const t=F(o.id);if(t)return t;const i=k(o.id);return i?`data:text/plain;charset=utf-8,${encodeURIComponent(s??i.content)}`:void 0}function J({sampleTextById:o,samplePreviewsById:s,...t}){const i=$.useMemo(()=>{const n=new Map(s);for(const e of t.items){if(n.has(e.id))continue;const f=D(e.id,e.name);f&&n.set(e.id,f)}return n},[s,t.items]);return w.jsx(S,{...t,samplePreviewsById:i,resolveSampleDownload:O,resolveSampleText:n=>U(n)?(o==null?void 0:o.get(n.id))??A(n):void 0})}export{J as F,D as a,F as g};
