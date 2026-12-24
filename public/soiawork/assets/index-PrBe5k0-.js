import{j as g}from"./base-DOV8LuHv.js";import{r as u}from"./index-B1K4JN5B.js";import{d as b,F as v}from"./index-BngI2MGh.js";import{g as h}from"./automation-file-input-KKLUBDMd.js";import{i as y}from"./files-display-11TWUIBF.js";import{t as w}from"./data-VbkYHoHd.js";import{p as d}from"./data-CswFpI0B.js";import{s as m,p as x}from"./store-CKLIQPUA.js";function $(t){if(m(x.getState()))return t==="gen_file_61"?d("files/brand-list.zip"):void 0}const p=[["周一",312,21840],["周二",286,20020],["周三",341,23870],["周四",365,25550],["周五",428,29960],["周六",516,36120],["周日",472,33040]];function l(t){return`<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360" font-family="system-ui, sans-serif">
<rect width="640" height="360" fill="#ffffff"/>
<text x="40" y="36" font-size="18" font-weight="600" fill="#151513">咖啡店周销量（杯）</text>
<text x="40" y="58" font-size="12" fill="#6d6c66">2026 第 51 周 · 门店 A2</text>
<line x1="40" y1="280" x2="620" y2="280" stroke="#e6e6e1"/>${p.map(([i,s],f)=>{const n=Math.round(s/520*220),r=60+f*80,a=t?`<animate attributeName="height" from="0" to="${n}" dur="1.2s" begin="${f*.15}s" fill="freeze" repeatCount="indefinite"/><animate attributeName="y" from="280" to="${280-n}" dur="1.2s" begin="${f*.15}s" fill="freeze" repeatCount="indefinite"/>`:"";return`<rect x="${r}" y="${280-n}" width="44" height="${n}" rx="6" fill="${f>=5?"#805a49":"#c9b3a8"}">${a}</rect><text x="${r+22}" y="${270-n}" text-anchor="middle" font-size="13" fill="#55554e">${s}</text><text x="${r+22}" y="304" text-anchor="middle" font-size="13" fill="#6d6c66">${i}</text>`}).join("")}</svg>`}const S=["日期,星期,杯数,销售额（元）,客单价（元）,热销单品",...p.map(([t,o,e],i)=>`2026-12-${String(14+i).padStart(2,"0")},${t},${o},${e},${(e/o).toFixed(1)},${i%2?"燕麦拿铁":"美式"}`)].join(`
`),k=`# 咖啡店周销量报告 · 第 51 周

## 结论

- 本周共售出 **2,720 杯**，销售额 **¥190,400**，环比上周 +8.6%。
- 周末两天贡献 36% 的杯量，燕麦拿铁连续三周位列第一。
- 周三午间新品试饮带动当日杯量 +19%。

## 每日明细

| 日期 | 杯数 | 销售额（元） |
| --- | ---: | ---: |
${p.map(([t,o,e])=>`| ${t} | ${o} | ${e.toLocaleString("en-US")} |`).join(`
`)}

## 下周建议

1. 周末早高峰加开一个出杯位。
2. 燕麦奶库存按 1.2 倍备货。
3. 周三继续做新品试饮，观察复购。
`,F=`咖啡店周销量摘要 · 2026 第 51 周

总杯数      2,720 杯（环比 +8.6%）
销售额      ¥190,400
客单价      ¥70.0
最佳单日    周六 516 杯
热销单品    燕麦拿铁 / 美式 / 生椰拿铁

备注：数据来自门店 A2 收银系统，已剔除退款与员工餐。`,z=JSON.stringify({week:51,store:"A2",currency:"CNY",totalCups:2720,revenue:190400,days:p.map(([t,o,e])=>({day:t,cups:o,revenue:e})),topItems:["燕麦拿铁","美式","生椰拿铁"]},null,2),A=`<?xml version="1.0" encoding="UTF-8"?>
<weeklySales week="51" store="A2" currency="CNY">
${p.map(([t,o,e])=>`  <day name="${t}" cups="${o}" revenue="${e}"/>`).join(`
`)}
  <total cups="2720" revenue="190400"/>
</weeklySales>`,C=`<!doctype html>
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
<div class="chart">${l(!1).replace("<svg ",'<svg style="width:100%;height:auto" ')}</div>
<button type="button" id="toggle">只看周末</button>
<script>
document.getElementById('toggle').addEventListener('click', e => {
  const on = e.target.textContent === '只看周末'
  document.querySelectorAll('.chart rect[rx]').forEach((r, i) => { r.style.opacity = on && i < 5 ? 0.2 : 1 })
  e.target.textContent = on ? '显示全部' : '只看周末'
})
<\/script></body></html>`,c={file_sp_coffee_01:{asset:"lightbox/report.pdf",type:"application/pdf"},file_sp_coffee_02:{asset:"lightbox/notes.docx",type:"application/vnd.openxmlformats-officedocument.wordprocessingml.document"},file_sp_coffee_03:{asset:"lightbox/workbook.xlsx",type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"},file_sp_coffee_04:{asset:"lightbox/slides.pptx",type:"application/vnd.openxmlformats-officedocument.presentationml.presentation"},file_sp_coffee_05:{text:C,type:"text/html"},file_sp_coffee_06:{text:k,type:"text/markdown"},file_sp_coffee_07:{text:F,type:"text/plain"},file_sp_coffee_08:{text:S,type:"text/csv"},file_sp_coffee_09:{text:z,type:"application/json"},file_sp_coffee_10:{text:A,type:"application/xml"},file_sp_coffee_11:{text:l(!1),type:"image/svg+xml"},file_sp_coffee_12:{blob:()=>new Blob([l(!1)],{type:"image/svg+xml"})},file_sp_coffee_13:{blob:()=>new Blob([l(!1)],{type:"image/svg+xml"})},file_sp_coffee_14:{blob:()=>new Blob([l(!1)],{type:"image/svg+xml"})},file_sp_coffee_15:{blob:()=>new Blob([l(!0)],{type:"image/svg+xml"})},file_sp_coffee_18:{asset:"lightbox/motion.mp4",type:"video/mp4"},file_sp_coffee_19:{asset:"files/brand-list.zip",type:"application/zip"}},E={pdf:"file_sp_coffee_01",doc:"file_sp_coffee_02",docx:"file_sp_coffee_02",xls:"file_sp_coffee_03",xlsx:"file_sp_coffee_03",ppt:"file_sp_coffee_04",pptx:"file_sp_coffee_04",svg:"file_sp_coffee_11",png:"file_sp_coffee_12",jpg:"file_sp_coffee_13",jpeg:"file_sp_coffee_13",webp:"file_sp_coffee_14",gif:"file_sp_coffee_15",mp4:"file_sp_coffee_18",mov:"file_sp_coffee_18",webm:"file_sp_coffee_18",zip:"file_sp_coffee_19"},_=new Map;function U(t,o){var a;if(!m(x.getState()))return;const e=c[t]?t:E[((a=o.split(".").pop())==null?void 0:a.toLowerCase())??""],i=e?c[e]:void 0;if(!e||!i)return;let s=_.get(e);s||(s="asset"in i?d(i.asset):URL.createObjectURL("text"in i?new Blob([i.text],{type:i.type}):i.blob()),_.set(e,s));const f="text"in i?i.text:void 0,{filename:n,...r}=b(o,null,(f==null?void 0:f.length)??0);return{...r,authorized:!0,text:f,previewUrl:s,downloadUrl:s,originalFilename:o,viewerFilename:n}}function j(t,o){const e=$(t.id);if(e)return e;const i=h(t.id);return i?`data:text/plain;charset=utf-8,${encodeURIComponent(o??i.content)}`:void 0}function B({sampleTextById:t,samplePreviewsById:o,...e}){const i=u.useMemo(()=>{const s=new Map(o);for(const f of e.items){if(s.has(f.id))continue;const n=U(f.id,f.name);n&&s.set(f.id,n)}return s},[o,e.items]);return g.jsx(v,{...e,samplePreviewsById:i,resolveSampleDownload:j,resolveSampleText:s=>y(s)?(t==null?void 0:t.get(s.id))??w(s):void 0})}export{B as F};
