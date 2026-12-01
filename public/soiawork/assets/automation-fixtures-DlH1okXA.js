import{s as h,p as m}from"./store-Dy7Te025.js";var l=(r=>(r.running="running",r.waiting="waiting",r.suspended="suspended",r.succeeded="succeeded",r.notStarted="not_started",r.failed="failed",r.cancelled="cancelled",r.queued="queued",r.unknown="unknown",r))(l||{});const t=`

执行前检查数据源是否完整，并记录本次使用的数据范围、筛选条件和统计口径。遇到字段缺失、权限不足、连接中断或结果冲突时，不要猜测或修改原始数据，应停止受影响的步骤并在结果中说明原因、影响范围和建议处理方式。所有输出都要保留来源链接与生成时间，涉及金额时统一保留人民币两位小数，涉及个人信息时仅展示完成任务所需的最少字段。`,n=6e4,s=60*n,a=24*s;function e(r,o){return new Date(Date.now()-r*o).toISOString()}function u(r,o,d){const c=new Date;return c.setDate(c.getDate()+r),c.setHours(o,d,0,0),c.toISOString()}function i(r,o){const d=new Date;return d.setHours(r,o,0,0),d.getTime()<=Date.now()&&d.setDate(d.getDate()+1),d.toISOString()}const _=String.raw`# Arena.ai 榜单监控助手指令

## 任务目标
检查 Arena.ai 各分类榜单前 20 名排名变动和新上榜/下榜情况：
- **有变化**：生成精简日报发送至飞书群。
- **每日存档**：保存快照历史并更新对比基准。

---

## 绝对禁令（所有路径均适用）
- **严禁**使用 \`Get-CimInstance Win32_Process\` 配合 \`Where-Object { $_.CommandLine -like '*edge_debug_profile*' }\` 批量查找并清理进程。
- **严禁**使用 \`taskkill /F /IM msedge.exe\` 杀掉所有 Edge 进程。
- **严禁**删除 \`edge_debug_profile\` 目录（保留供后续运行复用）。
- **必须**只通过启动时记录的 PID 精准关闭自己启动的 Headless Edge 实例。

---

## 执行步骤

### 步骤 1：抓取当天 Arena.ai 实时数据
优先使用 **方案 A（Edge 直采）**。若被 Cloudflare 拦截导致失败，自动降级至 **方案 B（GitHub 镜像）**。两条路径最终均生成统一格式文件 \`tmp/current_snapshot.json\`。

#### 方案 A（首选）：Windows Robot Edge Headless 直采
1. 调用 \`env_check(include=["time","workers"])\` 获取可用 \`worker_id\` 与当前时间。
2. 在 Robot 上使用 \`worker_shell(shell="powershell")\` 分步操作（严禁合成单条长命令）：
   - **启动 Edge**：使用 \`-PassThru\`，不等待，记录返回的 PID（后续仅关闭该 PID）：
     \`\`\`powershell
     $p = Start-Process -FilePath 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe' -ArgumentList @('--headless=new', '--disable-blink-features=AutomationControlled', '--disable-gpu', '--no-sandbox', '--remote-debugging-port=9222', '--user-data-dir=C:\Users\Administrator\edge_debug_profile', '--window-size=1920,1080', 'https://example.com/model-evaluation') -PassThru; Write-Output "PID: $($p.Id)"
     \`\`\`
   - **获取 WebSocket URL**（设置 \`yield_time_ms=40000\`）：
     \`\`\`powershell
     Start-Sleep -Seconds 30; try { $r = Invoke-RestMethod -Uri 'http://localhost:9222/json' -TimeoutSec 5; $page = $r | Where-Object { $_.type -eq 'page' } | Select-Object -First 1; Write-Output $page.webSocketDebuggerUrl } catch { Write-Output "ERROR: $_" }
     \`\`\`
3. 在沙箱编写 Python 脚本 \`tmp/fetch_arena.py\`，利用 \`websockets\` 通过 CDP 获取状态与 HTML：
   - 使用上一步得到的 \`webSocketDebuggerUrl\`。
   - 发送 \`Runtime.enable\` 后发送 \`Runtime.evaluate\`（\`expression="JSON.stringify({url:window.location.href,title:document.title,hasNext:typeof self.__next_f!=='undefined'})"\`）。
   - 若 \`title\` 包含 \`cloudflare\`、\`blocked\` 或 \`hasNext\` 为 \`false\`，输出 \`CF_BLOCKED\` 并退出。
   - 若页面正常（\`hasNext\` 为 \`true\`），发送 \`Runtime.evaluate\`（\`expression="document.documentElement.outerHTML"\`, \`returnByValue=True\`）获取完整 HTML。
   - 循环 \`recv\` 直至接收到对应 ID 响应（设置 \`max_size = 100 * 1024 * 1024\`）。
   - 保存文件至 \`C:\Users\Administrator\arena_source.html\`。
4. 使用 \`transfer_file\` 将脚本分发至 Robot（\`sandbox_to_file_service\` → \`file_service_to_robot\`，\`robotBase='user'\`，\`robotPath='fetch_arena.py'\`，\`robotWriteMode='overwrite'\`）。
5. 使用 \`worker_shell\` 在 Robot 执行脚本：
   \`\`\`cmd
   python C:\Users\Administrator\fetch_arena.py "<ws_url>"
   \`\`\`
6. 无论抓取成功或失败，都在 \`finally\` 清理阶段仅使用步骤 2 记录的 PID 执行 \`Stop-Process -Id <recorded_pid>\`。PID 缺失或已退出时只记录状态，不扫描、不批量结束其他 Edge 进程。
7. 抓取成功后，将 \`arena_source.html\` 传回沙箱并解析页面中的榜单数据；若脚本输出 \`CF_BLOCKED\`、页面结构不可解析或文件为空，立即进入方案 B。

#### 方案 B（降级）：GitHub 镜像
1. 在 GitHub 中查找 Arena.ai 官方或可信同步仓库内最新的 leaderboard 数据文件，优先选择带明确更新时间与提交记录的 JSON、CSV 或 Parquet 数据。
2. 记录镜像仓库、文件路径、commit SHA 和数据更新时间。若存在多个候选，以数据更新时间最新且字段最完整者为准。
3. 将镜像数据转换为与方案 A 完全一致的快照结构；不得把不同日期或不同来源的数据拼接成一份当日快照。
4. 若镜像数据也不可用，生成失败记录并保留上一份对比基准，不发送“无变化”结论。

### 步骤 2：标准化当天快照
1. 提取页面中所有可见分类榜单，每个分类只保留前 20 名。
2. 每条记录至少包含：\`category\`、\`rank\`、\`model\`、\`organization\`、\`score\`、\`votes\`；页面未提供的字段写 \`null\`，不得猜测。
3. 快照根节点必须包含：\`snapshot_date\`、\`captured_at\`、\`timezone\`、\`source_type\`、\`source_url\`、\`source_revision\`、\`categories\`。
4. 时间统一使用 \`Asia/Shanghai\`，按 \`rank\` 升序输出，保存为 \`tmp/current_snapshot.json\`。

### 步骤 3：读取基准并计算变动
1. 从历史存档读取最近一次成功快照作为基准；首次运行没有基准时，只建立基线，不生成排名变动日报。
2. 以“分类 + 模型名称”为匹配键，逐分类比较前 20 名：
   - **排名上升/下降**：模型两次都在榜，且名次发生变化。
   - **新上榜**：本次进入前 20，上次不在前 20。
   - **下榜**：上次在前 20，本次不在前 20。
   - **更名或别名疑似变化**：只列为待确认，不擅自合并。
3. 分数或票数变化不单独视为排名变动，但可作为变动条目的补充信息。
4. 输出机器可读差异到 \`tmp/leaderboard_diff.json\`，包含基准日期、当前日期、各分类变动项与汇总数量。

### 步骤 4：生成并发送飞书日报
1. 仅当至少一个分类存在排名变动、新上榜或下榜时发送飞书群消息。
2. 日报保持精简，格式如下：
   - 标题：\`Arena.ai 榜单变动日报｜YYYY-MM-DD\`
   - 概览：变化分类数、上升数、下降数、新上榜数、下榜数。
   - 分类明细：按分类列出“模型：旧名次 → 新名次”；新上榜和下榜使用明确标签。
   - 数据来源：Arena.ai 直采或 GitHub 镜像，并附抓取时间。
3. 若无变化，不发送群消息，只在执行结果中记录“今日前 20 名无变化”。
4. 若抓取或对比失败，发送失败告警而不是日报；告警只说明失败阶段、错误摘要、已采取的降级路径和建议处理方式，不得伪造榜单结论。

### 步骤 5：每日存档与基准更新
1. 无论是否有排名变化，只要当天快照校验成功，就保存至 \`history/YYYY-MM-DD/arena_leaderboard.json\`。
2. 同一天重复成功运行时保留最新快照，并把前一版本移动到该日期目录的 \`revisions\` 子目录，避免静默覆盖。
3. 只有当前快照解析成功、分类非空且每个分类名次无重复时，才更新 \`history/latest.json\` 作为下次对比基准。
4. 保存本次差异文件和执行元数据，包括抓取路径、源地址、commit SHA（如有）、开始时间、结束时间、Edge PID 与清理结果。

### 步骤 6：结束前自检
- 已生成且校验 \`tmp/current_snapshot.json\`。
- 已对比最近一次成功快照，首次运行则明确标记为基线。
- 有变化才发送日报，无变化不打扰群聊。
- 当天快照与差异已存档，成功后才更新基准。
- 自己启动的 Edge PID 已精准关闭；未扫描、未终止其他 Edge 进程，未删除 \`edge_debug_profile\`。`.split("\\`").join("`"),g=[{id:"auto_price_watch",name:"Arena.ai 榜单监控助手指令",summary:_,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,9,0)} · 最近成功 ${e(8,n)}`,triggerSummary:"每天 09:00",triggerType:"scheduled",source:"从 Job 创建",sourceType:"job",recentRun:`成功 · ${e(8,n)} · 生成价格异常表`,recentJobId:"job_001",permissionSummary:{read:"商品价格表",generate:"价格异常报告",deliver:"飞书「经营日报」群",schedule:"每天 09:00"}},{id:"auto_invoice_report",name:"发票识别汇总",summary:`手动触发后读取本次上传的发票图片和 PDF，识别发票代码、号码、开票日期、销售方、购买方、未税金额、税额和价税合计。对电子普票、专票、卷票和行程单分别标记类型，并根据发票代码与号码检测重复记录。

将识别结果写入 Excel 汇总表，保留原始文件链接和识别置信度。置信度低于 90%、金额校验不一致、缺少必填字段或疑似重复的发票放入「待复核」分页，不要自行补全内容。按部门、费用类型和月份生成汇总，金额使用人民币两位小数，最后输出成功数、待复核数和重复数。`,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`已启用 · 可手动执行 · 最近成功 ${u(-1,18,20)}`,triggerSummary:"手动触发",triggerType:"manual",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${u(-1,18,20)} · 生成发票汇总表`,permissionSummary:{read:"上传的发票文件",generate:"发票汇总表",deliver:"文件空间",schedule:"手动触发"}},{id:"auto_ad_spend",name:"广告消耗监控",summary:`每小时读取所有广告账户的实时消耗、曝光、点击、转化与余额，并与当日预算进度、过去七天同时段均值进行对比。如果小时消耗超出预算进度 20%、转化成本连续两小时高于目标值或账户余额不足两小时，列出异常计划、关键指标、可能原因和建议动作。

将高风险提醒发送至飞书「投放监控」群，附上平台、账户、计划、素材和落地页层级的异常定位。对同一计划连续出现的问题合并通知，避免一小时内重复提醒；若指标已恢复正常，在原提醒中追加恢复时间和恢复后指标。不要自动暂停广告或修改预算，仅提供建议动作与预估影响。如果任一平台取数失败，明确标记缺失平台和最后成功取数时间，不得将部分数据表述为全量结果。`,status:"enabled",healthStatus:"failed",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:"失败 · 设备离线 · 需要恢复设备",triggerSummary:"每 1 小时",triggerType:"scheduled",blockType:"worker",source:"从 Desk 创建",sourceType:"desk",recentRun:`失败 · ${e(23,n)} · 设备离线`,recentJobId:"job_002",permissionSummary:{read:"广告账户消耗",generate:"消耗异常提醒",deliver:"飞书「投放监控」群",schedule:"每 1 小时"}},{id:"auto_inventory_restock",name:"库存补货提醒",summary:"每天读取各仓库的可售库存、近 14 天销量、在途数量和安全库存，识别预计七天内缺货的商品。按预计缺货时间和销售贡献排序，生成补货建议清单，并将高优先级商品发送到飞书「供应链协同」群。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,8,30)} · 最近成功 ${e(18,n)}`,triggerSummary:"每天 08:30",triggerType:"scheduled",source:"从 Job 创建",sourceType:"job",recentRun:`成功 · ${e(18,n)} · 生成补货建议清单`},{id:"auto_contract_expiry",name:"合同到期检查",summary:"每天检查合同台账中的结束日期、自动续约条款、责任人和未完成事项，筛选未来 30 天内到期的合同。按剩余天数生成跟进列表，并向合同负责人发送续签或终止确认提醒。"+t,status:"enabled",healthStatus:"waiting",targetType:"agent",targetId:"agent_00000042",projectId:"proj_growth",runMode:"full_access",health:"待处理 · 合同台账权限不足 · 需要重新授权",triggerSummary:"每天 10:00",triggerType:"scheduled",blockType:"credential",source:"从 Desk 创建",sourceType:"desk",recentRun:`等待处理 · ${e(34,n)} · 合同台账权限不足`},{id:"auto_review_sentiment",name:"商品评价舆情汇总",summary:"每天汇总各电商平台的新评价，按商品、评分、问题类型和情绪倾向分类，识别集中出现的质量、包装与配送问题。生成评价趋势摘要，并将需要立即响应的差评交给客服负责人。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,7,30)} · 最近成功 ${e(2,s)}`,triggerSummary:"每天 07:30",triggerType:"scheduled",source:"从 Desk 创建",sourceType:"desk",recentRun:`成功 · ${e(2,s)} · 汇总 186 条新评价`},{id:"auto_competitor_price",name:"竞品价格跟踪",summary:"每天采集指定竞品的公开价格、促销活动、库存状态和套餐变化，与自有商品价格策略进行对照。标记明显降价、新增赠品和缺货机会，生成竞品动态日报供运营评估。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,6,0)} · 最近成功 ${e(3,s)}`,triggerSummary:"每天 06:00",triggerType:"scheduled",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(3,s)} · 更新竞品价格日报`},{id:"auto_security_alert",name:"安全告警分级",summary:"当监控平台产生新安全告警时，读取告警类型、影响资产、严重等级、相关日志和历史处置记录，合并重复告警并给出处置优先级。高风险告警立即通知安全值班群，其他告警进入每日汇总。"+t,status:"enabled",healthStatus:"waiting",targetType:"agent",targetId:"agent_00000042",projectId:"proj_growth",runMode:"full_access",health:"待处理 · 告警输入格式发生变化 · 需要确认字段映射",triggerSummary:"监控平台 · 新告警",triggerType:"connector_event",blockType:"input",source:"从 Desk 创建",sourceType:"desk",recentRun:`等待处理 · ${e(5,s)} · 告警字段映射失效`},{id:"auto_meeting_followup",name:"会议行动项跟进",summary:"手动选择会议纪要后，提取明确的行动项、负责人、截止时间和依赖事项，合并重复任务并标记缺少负责人的内容。生成待确认清单，确认后再写入团队任务系统。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`已启用 · 可手动执行 · 最近成功 ${e(4,a)}`,triggerSummary:"手动触发",triggerType:"manual",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(4,a)} · 提取 9 个行动项`},{id:"auto_candidate_screening",name:"候选人简历初筛",summary:"手动上传岗位说明与候选人简历后，按必备条件、相关经验和技能证据生成结构化对照表。不得根据年龄、性别、照片、婚育状态或其他与岗位无关的信息给出判断，最终决定由招聘人员完成。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`已启用 · 可手动执行 · 最近成功 ${e(6,a)}`,triggerSummary:"手动触发",triggerType:"manual",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(6,a)} · 生成候选人对照表`},{id:"auto_monthly_content",name:"月度内容表现复盘",summary:"每月汇总各内容渠道的发布数量、曝光、互动、转化和获客成本，按主题、形式与受众拆解表现差异。生成内容复盘和下月选题建议，所有结论都需附带对应数据。"+t,status:"archived",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`已归档 · 最近成功 ${e(32,a)}`,triggerSummary:"每月 1 日 09:00",triggerType:"scheduled",source:"从 Desk 创建",sourceType:"desk",recentRun:`成功 · ${e(32,a)} · 生成月度内容复盘`},{id:"auto_churn_analysis",name:"流失客户分析",summary:"手动选择分析周期后，汇总流失客户的产品使用、付费变化、服务工单和沟通记录，按可验证的行为信号归纳流失原因。输出客户分组和改进机会，不对个人动机进行推测。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`已启用 · 可手动执行 · 最近成功 ${e(45,a)}`,triggerSummary:"手动触发",triggerType:"manual",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(45,a)} · 生成流失客户分析`},{id:"auto_stock_transfer",name:"跨仓调拨建议",summary:"根据仓库库存、区域销量与在途商品，生成跨仓调拨建议清单。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`启用中 · 下次运行 ${i(13,0)} · 最近成功 ${e(42,n)}`,triggerSummary:"每天 13:00",triggerType:"scheduled",source:"从 Desk 创建",sourceType:"desk",recentRun:`成功 · ${e(42,n)} · 生成调拨建议`},{id:"auto_vip_followup",name:"VIP 客户跟进提醒",summary:"识别近期未跟进的 VIP 客户，生成包含风险与建议话术的提醒清单。"+t,status:"enabled",healthStatus:"waiting",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:"待处理 · CRM 授权即将过期 · 需要重新授权",triggerSummary:"每天 10:30",triggerType:"scheduled",blockType:"credential",source:"从 Desk 创建",sourceType:"desk",recentRun:`等待处理 · ${e(1,s)} · CRM 授权即将过期`},{id:"auto_service_sla",name:"客服 SLA 预警",summary:"监测工单响应与解决时长，在临近 SLA 时通知对应负责人。"+t,status:"enabled",healthStatus:"failed",targetType:"agent",targetId:"agent_00000042",projectId:"proj_growth",runMode:"full_access",health:"失败 · 工单连接器连接中断 · 需要恢复连接",triggerSummary:"每 15 分钟",triggerType:"scheduled",blockType:"connector",source:"从 Job 创建",sourceType:"job",recentRun:`失败 · ${e(3,s)} · 工单连接器连接中断`},{id:"auto_expense_review",name:"费用报销初审",summary:"按报销政策检查票据、金额、预算与审批链，生成待人工确认项。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`启用中 · 下次运行 ${i(16,0)} · 最近成功 ${e(3,s)}`,triggerSummary:"每天 16:00",triggerType:"scheduled",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(3,s)} · 完成 18 笔费用初审`},{id:"auto_catalog_quality",name:"商品信息质检",summary:"检查商品标题、图片、属性与价格字段完整性，生成修正建议。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_growth",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,5,0)} · 最近成功 ${e(5,s)}`,triggerSummary:"每天 05:00",triggerType:"scheduled",source:"从 Job 创建",sourceType:"job",recentRun:`成功 · ${e(5,s)} · 发现 12 个信息缺失商品`},{id:"auto_supplier_risk",name:"供应风险预警",summary:"结合交付、质量、价格与沟通记录，标记存在履约风险的供应商。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`启用中 · 下次运行 ${u(1,9,30)} · 最近成功 ${e(7,s)}`,triggerSummary:"每天 09:30",triggerType:"scheduled",source:"从 Job 创建",sourceType:"job",recentRun:`成功 · ${e(7,s)} · 更新供应风险清单`},{id:"auto_daily_briefing",name:"管理层晨报",summary:"汇总经营、销售、交付与风险指标，生成面向管理层的每日晨报。"+t,status:"paused",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`已停用 · 最近成功 ${e(9,a)}`,triggerSummary:"每天 08:30",triggerType:"scheduled",source:"从 Desk 创建",sourceType:"desk",recentRun:`成功 · ${e(9,a)} · 生成管理层晨报`},{id:"auto_budget_forecast",name:"预算滚动预测",summary:"根据历史消耗、已签合同与项目计划，生成下季度预算滚动预测。"+t,status:"paused",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_growth",runMode:"full_access",health:`已停用 · 最近成功 ${e(13,a)}`,triggerSummary:"每周五 17:00",triggerType:"scheduled",source:"从 Job 创建",sourceType:"job",recentRun:`成功 · ${e(13,a)} · 生成预算预测`},{id:"auto_market_scan",name:"行业动态扫描",summary:"扫描公开行业资讯、竞品动态与政策变化，汇总可信来源和影响判断。"+t,status:"archived",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_ops",runMode:"full_access",health:`已归档 · 最近成功 ${e(70,a)}`,triggerSummary:"每天 07:30",triggerType:"scheduled",source:"从 Desk 创建",sourceType:"desk",recentRun:`成功 · ${e(70,a)} · 生成行业动态摘要`},{id:"auto_annual_plan",name:"年度经营计划汇总",summary:"归集各部门年度目标、预算与关键项目，生成经营计划汇总草案。"+t,status:"enabled",healthStatus:"healthy",targetType:"agent",targetId:"agent_00000042",projectId:"proj_fin",runMode:"full_access",health:`已启用 · 可手动执行 · 最近成功 ${e(90,a)}`,triggerSummary:"手动触发",triggerType:"manual",source:"手动新建",sourceType:"manual",recentRun:`成功 · ${e(90,a)} · 生成年度计划草案`}],y=[{id:"job_001",time:"2026-07-08 09:00",source:"automation",trigger:"每天 09:00",status:l.succeeded,duration:"2 分 18 秒",input:"商品价格表",output:"价格异常报告",artifact:"price-alerts.xlsx",creditCost:18,inputFileIds:["file_sp_channel"],handoffCount:1},{id:"job_002",time:"2026-07-08 10:00",source:"automation",trigger:"每 1 小时",status:l.failed,duration:"34 秒",input:"广告账户消耗",output:"-",errorCategory:"worker_unavailable",error:"Worker 离线",creditCost:3,inputFileIds:["file_sp_weekly"],handoffCount:0},{id:"job_003",time:"2026-07-08 10:12",source:"automation",trigger:"飞书 · 新消息",status:l.running,duration:"运行中",input:"客服日报群消息",output:"生成中",creditCost:5,handoffCount:0}],T=[],f=[],p=()=>h(m.getState());function b(){return p()?g:T}function I(r){return g.some(o=>o.id===r)}function j(){return p()?y:f}export{l as E,b as a,j as g,I as i};
