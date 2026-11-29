import{i as k}from"./brand-C8nir3Cm.js";import{F as H}from"./data-BoPb_rCB.js";import{r as Y,a as A}from"./jobs-CMfq2tzN.js";import{c as T,E as w,a,b as i,m as X,s as l,d as f}from"./session-catalog-BE2n1QA3.js";import{s as j,p as E}from"./store-CR8l7Gv6.js";import{c as Z}from"./store-CtfkKgEF.js";import"./store-4IlISVzh.js";import"./index-DHhlCOSZ.js";import{n as L,l as G,c as ee}from"./workflow-demo-runtime-CEIG9puT.js";import{D as m}from"./constants-C5uPn9Y2.js";import{c as te}from"./vanilla-DtBHub2h.js";var n=(e=>(e.responding="responding",e.evaluating="evaluating",e.ready="ready",e.running="running",e.succeeded="succeeded",e.failed="failed",e.cancelled="cancelled",e.none="none",e.evaluationFailed="evaluationFailed",e))(n||{}),v=(e=>(e.allowed="allowed",e.noPermission="noPermission",e.archived="archived",e.noView="noView",e.cannotContinue="cannotContinue",e))(v||{});const R="adm-job-asset-conversation-v1";function se(){try{const e=JSON.parse(localStorage.getItem(R)??"null");return(e==null?void 0:e.schema)!==1||!Array.isArray(e.records)||!Array.isArray(e.messages)?{records:[],messages:[]}:{records:e.records.map(t=>({...t,stage:[n.running,n.responding].includes(t.stage)?n.cancelled:t.stage===n.evaluating?t.evaluationResult??n.ready:t.stage})),messages:e.messages.map(t=>t.type===w.Answer&&t.status===T.running?{...t,status:T.stopped}:t)}}catch{return{records:[],messages:[]}}}function $(e){try{e.records.length?localStorage.setItem(R,JSON.stringify({schema:1,records:e.records,messages:e.messages})):localStorage.removeItem(R)}catch{}}const c=te(()=>se()),z={id:"msg_conclusion_query_00000042",type:w.Query,sessionId:m,timestamp:1792546446951,sourceType:X.member,submittedByCurrentMember:!0,content:"制作一个20秒的短视频，主题是生活清洁用品（如厨房清洁剂、洗衣凝珠、除菌喷雾等）的带货推广，画面简洁有网感、适合小红书风格，然后发布到我的小红书账号。",attachments:[]},ne={id:"msg_conclusion_answer_00000042",type:w.Answer,sessionId:m,isMock:!0,replyTo:z.id,timestamp:1792546446951,completedAt:1792547617809,status:T.completed,pausedAt:null,reasonCode:null,error:null,segments:[{id:"seg_conclusion_00000042_0",type:i.Thinking,streamStatus:a.Completed,content:`用户要求：制作20秒短视频，主题生活清洁用品带货推广，小红书风格，然后发布到小红书账号。

这需要：1) 视频生成（media_gen）2) 发布到小红书（需要 Connector 或 Worker）。

先做能力发现：asset_search 查询小红书发布相关能力。同时可以先规划 todo。

按路由规则：视频生成是 media_gen（内建）；发布到小红书是外部服务动作，需要 asset_search 找 Connector。

先 asset_search 查"发布视频到小红书账号"。同时创建 todo。

注意：视频生成的内容——用户没给具体产品，我可以做通用风格。20秒短视频。media_gen 视频支持 4-15秒。20秒超出范围！当前视频适配器支持 4-15 秒。用户要求 20 秒。这需要处理：要么生成两段拼接？或者告知限制并生成15秒？

严格来说：不能静默改变用户明确要求的时长。但可以生成两段（例如 15s + 5s？不同片段拼接）来凑20秒。这是合理的做法：生成多个片段拼接。但短视频片段拼接需要 ffmpeg 后期合成，sandbox_bash 可做。

不过更简单：告知无法原生生成20秒，可用两段拼接。我可以直接做：生成两段视频（各10秒），拼接成20秒。这是保持用户要求的方案，只需在合成时说明。

先做发现和规划。

计划：
1. asset_search 小红书发布能力
2. media_gen 生成视频片段（2段 x 10秒，9:16 竖屏，小红书风格）
3. sandbox_bash 用 ffmpeg 拼接成20秒
4. 发布到小红书

先并行：asset_search + todo replace。等等 todo 与 asset_search 独立，可以同 patch。

asset_search query：描述目标，"将制作好的竖屏短视频发布到我的小红书账号，发布为笔记"。

video 分辨率只支持 480p/720p，竖屏 9:16。

先开始。`},{id:"seg_conclusion_00000042_1",type:i.Tool,streamStatus:a.Completed,content:"正在执行：asset_search",data:{toolName:"asset_search",toolCallId:"call_conclusion_00000042_1"}},{id:"seg_conclusion_00000042_2",type:i.Tool,streamStatus:a.Completed,content:"正在执行：todo",data:{toolName:"todo",toolCallId:"call_conclusion_00000042_2"}},{id:"seg_conclusion_00000042_3",type:i.Thinking,streamStatus:a.Completed,content:`有个小红书 Connector（platform 类型，connected）。但它是通过 worker 执行自动化操作。"通过 worker 执行小红书及创作服务平台的自动化操作" —— 需要 Worker 在线。

先生成视频，再发布。视频生成：20秒超限（4-15秒）。方案：生成两段（每段10秒）再拼接。

不过先想：两段拼接可能导致画面不连贯，但都是清洁用品主题，各段独立场景是可以的。且可以加字幕？ffmpeg 加字幕需要字体，可能麻烦。先拼两段。

风格要求：简洁有网感、小红书风格。9:16 竖屏，720p。生成音频？可以开启 generate_audio，但拼接后音频可能不连贯。保留生成音频吧，两段各自有声音，拼接播放没问题。

其实为了减少复杂度，也可以直接生成两段不同产品场景：段1 厨房清洁剂，段2 洗衣凝珠+除菌喷雾。

时长：每段10秒 → 共20秒，符合要求。

先调用 media_gen 两次？两个独立调用可以并行（无依赖）。但两段拼接需要连续感——我可以在第二段用第一段的末帧作首帧？那需要等第一段返回。会更有连续性，但也限制创作。考虑简单：并行生成两段独立场景，拼接时有轻微跳跃。小红书短视频分段转场很常见。选择并行生成两段（分别10秒）。

不过依赖：media_gen 依赖分别独立，可并行。但同一 patch 两个 media_gen 调用——规则允许并行无依赖调用。可行。

写 prompt：中文，明确指出无品牌侵权，风格。要求竖屏9:16、720p、10秒。

生成后 video 文件在 sandbox，用 ffmpeg 拼接。

先调用两次 media_gen。`},{id:"seg_conclusion_00000042_4",type:i.Text,streamStatus:a.Completed,content:"已找到小红书 Connector，连接状态正常。先生成视频素材；当前视频生成时长单段为 4–15 秒，所以按 20 秒总长拆成两段 10 秒镜头再拼接。"},{id:"seg_conclusion_00000042_5",type:i.Tool,streamStatus:a.Completed,content:"正在执行：media_gen",data:{toolName:"media_gen",toolCallId:"call_conclusion_00000042_5"}},{id:"seg_conclusion_00000042_6",type:i.Tool,streamStatus:a.Completed,content:"正在执行：media_gen",data:{toolName:"media_gen",toolCallId:"call_conclusion_00000042_6"}},{id:"seg_conclusion_00000042_7",type:i.Thinking,streamStatus:a.Completed,content:`两段视频生成好了，各10秒（理论）。现在拼接成20秒，输出到 files/outputs/。

先检查实际时长，检查 ffmpeg 是否可用。

用 sandbox_bash。命令：检查时长，然后拼接。

拼接方式：concat demuxer 需要相同编码参数。两段都是同一模型生成，参数应相同。用 concat filter 更稳妥但重编码耗时。先探测时长和参数。`},{id:"seg_conclusion_00000042_8",type:i.Text,streamStatus:a.Completed,content:"两段素材已生成，现在检查参数并拼接成 20 秒成片。"},{id:"seg_conclusion_00000042_9",type:i.Tool,streamStatus:a.Completed,content:"正在执行：sandbox_bash",data:{toolName:"sandbox_bash",toolCallId:"call_conclusion_00000042_9"}},{id:"seg_conclusion_00000042_10",type:i.Thinking,streamStatus:a.Completed,content:`两段各 10.08s，共 20.16s。用户要 20 秒。可以拼接后裁到 20.0s，或保留 20.16s。用户说20秒，精确裁到20秒更贴合。但裁掉0.16秒可能切掉结尾。合理做法：整段拼接，然后裁剪至 20.0 秒。我用 concat + trim 到 20 秒，重编码一次以保证精确。

命令：ffmpeg -i a -i b -filter_complex "[0:v][0:a][1:v][1:a]concat=n=2:v=1:a=1[v][a];[v]trim=0:20,setpts=PTS-STARTPTS[v2];[a]atrim=0:20,asetpts=PTS-STARTPTS[a2]" -map "[v2]" -map "[a2]" 输出。

输出到 files/outputs/clean-product-20s-xhs.mp4。

另外可选加文字贴片（网感），但字体可能缺失，中文需字体。不额外加，避免破坏。不加。

执行。`},{id:"seg_conclusion_00000042_11",type:i.Tool,streamStatus:a.Completed,content:"正在执行：sandbox_bash",data:{toolName:"sandbox_bash",toolCallId:"call_conclusion_00000042_11"}},{id:"seg_conclusion_00000042_12",type:i.Thinking,streamStatus:a.Completed,content:`成片 20.000 秒，720x1280，5.3MB。

现在发布到小红书。用 connector execute（conn_00000042_1）。它通过 worker 执行自动化操作，需要 Worker 在线。先检查连接（connection_check=not_checked 时建议先 mode=auth？规则说：before auth returns，只说中性进展。实际上可以直接 execute，execute 会做 use 检查。但规则建议对 disconnected 的才 auth。这里是 connected，catalog metadata。直接 execute 即可；若失败再 auth。

prompt 需要包含完整业务目标：发布视频为小红书笔记，包含视频文件、标题、正文、话题标签。

文件：需要 file_id。media_gen 返回的 file_id 是拼接前片段。成片在 sandbox files/outputs/clean-products-xhs-20s.mp4，connector 子代理可直接读取 files/outputs/... 路径。规则："Ordinary Connector children can read current Session uploads and published outputs directly"以及"Use files/uploads/... and files/outputs/... exactly as returned by file tools"。所以传 sandbox 路径即可。

写标题/正文：
标题："清洁好物三件套｜厨房油污30秒搞定🧼"（表情在正文 ok）
正文带话题：#家居清洁 #清洁好物 #厨房清洁 #洗衣凝珠 #除菌喷雾

要求告知用户内容。这是用户明确授权的发布动作，直接执行。

connector execute prompt 要自包含。`},{id:"seg_conclusion_00000042_13",type:i.Text,streamStatus:a.Completed,content:"成片已经完成，20.000 秒、720×1280、5.3MB。现在通过小红书 Connector 发布。"},{id:"seg_conclusion_00000042_14",type:i.Tool,streamStatus:a.Completed,content:"正在执行：connector",data:{toolName:"connector",toolCallId:"call_conclusion_00000042_14"}},{id:"seg_conclusion_00000042_15",type:i.Thinking,streamStatus:a.Completed,content:"发布成功。更新 todo 并给最终总结。"},{id:"seg_conclusion_00000042_16",type:i.Tool,streamStatus:a.Completed,content:"正在执行：todo",data:{toolName:"todo",toolCallId:"call_conclusion_00000042_16"}},{id:"seg_conclusion_00000042_17",type:i.Text,streamStatus:a.Completed,content:`视频已生成并成功发布到你的小红书账号。

**成片**
- 文件：\`clean-products-xhs-20s.mp4\`，720×1280 竖屏，H.264+AAC，时长 20.000 秒
- 结构：第一段是厨房清洁剂，特写喷头喷雾、油污溶解擦净；第二段是洗衣凝珠与除菌喷雾，顺序为凝珠入罐、白 T 清水漂浮、喷雾水雾。两段都是极简明亮浅色调，硬切衔接
- 说明：单次生成接口时长上限为 15 秒，所以按 10 秒+10 秒分两段生成、再无损拼接裁到整 20 秒；产品均无品牌标识与文字，避免侵权

**小红书发布结果**
- 标题：清洁好物三件套｜厨房油污10秒溶解
- 笔记 ID：\`000000000000000000000042\`
- 链接：https://example.com/reference/xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
- 发布时间：2026-10-21 09:47，视频笔记，公开可见，已通过只读复核确认为「已发布」
- 正文含 7 个话题标签（#家居好物 #清洁好物 #厨房清洁 #洗衣凝珠 #除菌喷雾 #居家好物分享 #打扫卫生）

一处需你补充：正文写了「链接放在评论区」，但商品链接没有随本次任务投放，评论区目前是空的。把商品链接发给我，我可以再补挂到评论区。`}],artifacts:[{artifactId:"art_conclusion_00000042_0",fileId:"file_conclusion_00000042_0",name:"video-05725e57-01.mp4",sourcePath:"",contentType:"video/mp4",sizeBytes:4320545,changeType:"registered",status:"available",lastModifiedAt:0},{artifactId:"art_conclusion_00000042_1",fileId:"file_conclusion_00000042_1",name:"video-67e9ecab-01.mp4",sourcePath:"",contentType:"video/mp4",sizeBytes:5649530,changeType:"registered",status:"available",lastModifiedAt:0},{artifactId:"art_conclusion_00000042_2",fileId:"file_conclusion_00000042_2",name:"clean-products-xhs-20s.mp4",sourcePath:"files/outputs/clean-products-xhs-20s.mp4",contentType:"video/mp4",sizeBytes:5313893,changeType:"created",status:"available",lastModifiedAt:1792546708751}]},oe={type:"workflow",action:"create",asset_name:"小红书清洁用品短视频制作与发布流程",reason:"创建可复用工作流：在生成接口单次时长受限时按10秒分段生成并无损拼接，发布前校验正文承诺（如评论区商品链接）与实际素材/链接一致，避免未兑现的CTA。",evidence:"m3、m4 两次 media_gen(video.generate) 均成功，m5、m6 sandbox_bash 成功完成拼接/裁剪，m7 connector.execute 成功发布；结果称成片20.000秒、笔记ID/链接可查且只读复核已发布。但正文写“链接放在评论区”而评论区为空，结果自述商品链接未随任务投放，暴露发布前一致性校验缺口。可将分段生成、品牌标识规避、发布后核验与正文承诺校验固化为流程。"};function ae(){return j(E.getState())?{query:z,answer:ne,assetRecommendation:oe}:null}function W(e){const t=ae();if(!t)return null;const s=Y({assetRecommendation:{...t.assetRecommendation,action:e,...e===A.update?{target_id:"wf_00000042"}:{}}});return s?{...t,recommendation:s}:null}const _=new Set;let p;const g=()=>j(E.getState());function C(e,t){g()&&c.setState(s=>({records:s.records.map(r=>r.id===e?{...r,...t}:r)}))}function he(e){const t=c.getState().records.find(s=>s.id===e);!g()||!t||l.getState().sessionId!==m||(c.setState(s=>({records:s.records.map(r=>({...r,selected:r.id===e,queueOnPrefill:r.id===e?!1:r.queueOnPrefill}))})),t.queueOnPrefill&&ce())}function ye(e){!g()||e!==m||c.setState(t=>({records:t.records.map(s=>({...s,accepted:!0}))}))}function ie(e){!g()||!c.getState().records.length||c.setState({messages:JSON.parse(JSON.stringify(e))})}function ce(){if(!g()||l.getState().sessionId!==m)return;p&&(clearTimeout(p),_.delete(p)),l.getState().modifySession(t=>{t.chatStatus=f.running});const e=setTimeout(()=>{p=void 0,_.delete(e),g()&&l.getState().sessionId===m&&l.getState().modifySession(t=>{t.chatStatus=f.idle})},15e3);p=e,_.add(e)}function Ie(e){g()&&l.getState().sessionId===m&&c.setState({nextAction:e})}function ve(e,t){if(!g()||l.getState().sessionId!==m)return!1;const s=/^(?:触发资产卡完整流程|Start asset card flow|アセットカードのフローを開始)(?:\s+(.*))?$/i.exec(e.trim()),r=c.getState().nextAction;if(s||r){const o=(s==null?void 0:s[1])??"",h=r===A.update||/优化|Improve|改善|归档/.test(o),y=W(h?A.update:A.create),V=/无权限/.test(o)?v.noPermission:/归档/.test(o)?v.archived:/无查看权限/.test(o)?v.noView:/不可续聊/.test(o)?v.cannotContinue:v.allowed,K=/执行失败/.test(o)?n.failed:/取消/.test(o)?n.cancelled:n.succeeded,B=/无建议/.test(o)?n.none:/评估失败/.test(o)?n.evaluationFailed:n.ready;if(!y)return!1;const b=L(),q=L(),D=`msg_asset_flow_00000042_${b}`,Q={...G(q),id:D};c.setState({nextAction:void 0}),t(u=>{u.msgList.push({...y.query,id:q,content:e,timestamp:Date.now()},Q)}),l.getState().modifySession(u=>{u.chatStatus=f.running}),c.setState(u=>({records:[...u.records.map(I=>({...I,selected:!1})),{id:b,sourceMessageId:D,queryMessageIds:[q],resultMessageIds:[],jobId:`${H.ids.job}_${b}`,recommendation:y.recommendation,evaluationResult:B,stage:n.responding,guard:V,accepted:!1,selected:!1,failSend:/发送失败/.test(o),queueOnPrefill:/排队/.test(o),outcome:K}]})),t(u=>ie(u.msgList));const O=structuredClone(y.answer.segments);let M=0;const J=()=>{let u=!1;if(t(I=>{const x=I.msgList.find(U=>U.id===D);(x==null?void 0:x.type)!==w.Answer||x.status!==T.running||(u=!0,M+=1,x.segments=O.slice(0,M),M===O.length&&(x.status=T.completed,x.artifacts=structuredClone(y.answer.artifacts)))}),!u){C(b,{stage:n.none});return}M<O.length?P(J,180):(C(b,{stage:n.evaluating}),l.getState().modifySession(I=>{I.chatStatus=f.idle}),P(()=>C(b,{stage:B}),1e3))},P=(u,I)=>{const x=setTimeout(()=>{_.delete(x),u()},I);_.add(x)};return P(J,800),!0}const d=[...c.getState().records].reverse().find(o=>o.selected);if(!d)return!1;if(d.failSend)throw C(d.id,{failSend:!1}),new Error(k.t("session.jobAssetFlow.sendFailed"));if(d.guard!==v.allowed)throw new Error(k.t("session.jobAssetFlow.accessChanged"));const F=L(),S=d.outcome,N=ee(F,k.t(`session.jobAssetFlow.results.${S}`,{name:d.recommendation.assetName,jobId:d.jobId}),t,()=>{C(d.id,{stage:S,selected:S!==n.succeeded,outcome:n.succeeded,...S===n.succeeded?{draft:{id:d.recommendation.targetId??W(A.update).recommendation.targetId,name:d.recommendation.assetName,input:e}}:{}}),S!==n.succeeded&&t(o=>{const h=o.msgList.find(y=>y.id===N.id);(h==null?void 0:h.type)===w.Answer&&(h.status=S===n.failed?T.failed:T.stopped,S===n.failed&&(h.error={code:"ASSET_RESULT_VALIDATION_FAILED",message:k.t("session.jobAssetFlow.validationFailed")}))}),l.getState().modifySession(o=>{o.chatStatus=f.idle})},void 0,4e3);return C(d.id,{accepted:!0,lastInput:e,stage:n.running,queryMessageIds:[...d.queryMessageIds,F],resultMessageIds:[...d.resultMessageIds,N.id]}),l.getState().modifySession(o=>{o.chatStatus=f.running}),t(o=>{o.msgList.push({id:F,type:w.Query,sessionId:m,content:e,timestamp:Date.now(),attachments:[]},N)}),!0}E.subscribe(e=>{if(j(e))return;const t=new Set(c.getState().records.flatMap(s=>[s.sourceMessageId,...s.queryMessageIds,...s.resultMessageIds]));l.getState().sessionId===m&&t.size&&Z.getState().modifyChatData(s=>{s.msgList=s.msgList.filter(r=>!t.has(r.id))});for(const s of _)clearTimeout(s);_.clear(),p=void 0,c.setState({records:[],messages:[],nextAction:void 0}),$(c.getState())});c.subscribe(e=>{g()&&$(e)});l.subscribe((e,t)=>{if(p&&t.chatStatus===f.running&&e.chatStatus!==f.running&&(clearTimeout(p),_.delete(p),p=void 0),!(t.sessionId!==m||e.sessionId===m)){for(const s of _)clearTimeout(s);_.clear(),p=void 0,c.setState({records:[],messages:[],nextAction:void 0})}});export{v as E,ye as a,c as b,Ie as c,n as d,ve as i,he as p,ie as s};
