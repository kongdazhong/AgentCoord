window.__ModuleLoader__.load({
  id: 'agentcoord',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const createPortal = ReactDOM && (ReactDOM.createPortal || (ReactDOM.default && ReactDOM.default.createPortal))
    const h0 = React.createElement
    const { useState, useEffect, useRef } = React

    // ---- i18n (中文 / English) ----
    const LANG_KEY = 'agentcoord.lang'
    const I18N = { lang: 'en' }
    const EN = {
      "取消": "Cancel",
      "进行 ": "Active ",
      "删除": "Delete",
      "保存中…": "Saving…",
      "进行中": "In progress",
      "已归档": "Archived",
      "就绪": "Ready",
      "待创建": "Pending",
      "创建中": "Creating",
      "忙碌": "Busy",
      "执行中": "Running",
      "失败": "Failed",
      "交付": "Delivery",
      "会话 ": "Session ",
      "交付 #": "Delivery #",
      "产出：": "Produced by: ",
      "（无）": "(none)",
      "交付链 ": "Delivery chain ",
      "角色": "Role",
      "完成 ": "Done ",
      "编辑": "Edit",
      "确认删除": "Confirm delete",
      "请填写团队目标": "Please enter a team goal",
      "团队总人数不能超过 50": "A team can have at most 50 members",
      "团队目标": "Team goal",
      " 人数": " members",
      "人": "people",
      " 人）": " people)",
      "暂停": "Pause",
      "重试 ": "Retry ",
      "岗位名称": "Role name",
      "AgentCoord 3.2": "AgentCoord 3.2",
      "全部": "All",
      "待处理": "Needs attention",
      "草稿": "Draft",
      "已结束": "Finished",
      "高优先": "High",
      "普通": "Normal",
      "低优先": "Low",
      "准备中": "Preparing",
      "部分就绪": "Partially ready",
      "已完成": "Completed",
      "已暂停": "Paused",
      "预建": "Pre-provision",
      "按需": "On demand",
      "空闲": "Idle",
      "已释放": "Released",
      "结果未知": "Unknown result",
      "已取消": "Cancelled",
      "代码": "Code",
      "报告": "Report",
      "当前锁": "Current locks",
      "工作区写锁：任务 ": "Workspace write lock: task ",
      "资源锁：": "Resource locks: ",
      "资源": "Resource",
      "报告内容": "Report content",
      "（未提供报告内容）": "(No report content)",
      "报告证据（": "Report evidence (",
      "宿主检测到的真实变更文件（": "Real changed files detected by Host (",
      "宿主测试：": "Host tests: ",
      "（未记录命令）": "(no command recorded)",
      "通过": "Passed",
      "未通过": "Failed",
      " · 退出码 ": " · exit code ",
      " · 超时": " · timed out",
      "（无输出）": "(no output)",
      "宿主测试：未配置测试命令（仅校验真实文件变更与写入范围）": "Host tests: no test command configured (only real file changes and write scopes are verified)",
      " 项": " item(s)",
      "未标注类型": "Untyped",
      "（无摘要）": "(No summary)",
      "未命名团队": "Unnamed team",
      "补员暂停": "Provisioning paused",
      "目标：": "Goal: ",
      "验收：": "Acceptance: ",
      "阻塞 ": "Blocked ",
      "等待 ": "Waiting ",
      " · 已就绪 ": " · ready ",
      " · 准备中 ": " · preparing ",
      " · 失败 ": " · failed ",
      " · 缺口 ": " · gap ",
      "确认删除团队；任务需已全部结束，删除后会归档其任务": "Confirm team deletion; all tasks must be finished and will be archived",
      "删除团队（有进行中的任务时需先取消任务）": "Delete team (cancel active tasks first)",
      "恢复自动补齐会话": "Resume automatic provisioning",
      "暂停自动补齐会话（不会释放已有会话）": "Pause automatic provisioning (existing sessions are kept)",
      "恢复补员": "Resume provisioning",
      "暂停补员": "Pause provisioning",
      "补齐 ": "Fill ",
      " 个缺口": " gaps",
      "当前没有缺口": "No gaps",
      "补齐缺口": "Fill gaps",
      "成员 / 会话（": "Members / sessions (",
      "未知": "Unknown",
      "错误：": "Error: ",
      "忙碌中不能释放，请等待当前阶段结束": "This session is busy; release it after the current stage finishes",
      "再次点击确认释放（不会删除用户会话）": "Click again to confirm release (the session itself is not deleted)",
      "释放这个空闲会话": "Release this idle session",
      "确认释放": "Confirm release",
      "释放": "Release",
      "团队名称不能为空": "Team name is required",
      "团队至少需要一个岗位和 1 名成员": "A team needs at least one role and one member",
      "编辑团队": "Edit team",
      "可改名称、目标、验收标准，以及岗位人数": "Edit name, goal, acceptance and headcount",
      "团队名称": "Team name",
      "验收标准": "Acceptance criteria",
      "岗位与人数（0 表示从团队移除；任务流程仍在使用的岗位不能移除，可保留并设为至少 1 人）": "Roles and headcount (0 removes a role; roles used by task flows cannot be removed — keep at least 1 member)",
      "修改人数只对未结束的团队生效；减少人数会释放多余的团队槽位，已创建的会话会保留在 DSH 中。": "Headcount changes apply to active teams only; reducing headcount releases excess slots, but created sessions remain in DSH.",
      "保存修改": "Save changes",
      "还没有团队。在上面「岗位设置」完善岗位后，于下面「组队」选择岗位和人数并启动。": "No teams yet. Define roles in Role presets, then choose roles and headcount in Team builder to start one.",
      "请至少给一个岗位分配人数": "Assign at least one member to a role",
      "请选择执行岗位": "Choose an executor role",
      "审核岗位没有分配人数": "The reviewer role has no members assigned",
      "同一岗位既执行又审核时至少需要 2 人": "A role doing both execution and review needs at least 2 members",
      "完成目标并提交可验证的结果。": "Complete the goal and submit verifiable results.",
      "主控": "Controller",
      "还没有岗位。请先在「岗位设置」里添加岗位和职责。": "No roles yet. Add a role and its duties under Role presets first.",
      "选择岗位和人数，一键组建团队。AgentCoord 会自动创建所需会话并开始第一个任务；岗位本身不绑定会话和人数。": "Choose roles and headcount, then build the team in one click. AgentCoord creates the needed sessions and starts the first task; roles themselves are not bound to sessions or headcount.",
      "团队名称（可选）": "Team name (optional)",
      "例如：新功能开发小组": "e.g. New feature squad",
      "这个团队要做成什么事": "What should this team accomplish?",
      "验收标准（可选）": "Acceptance criteria (optional)",
      "默认：完成目标并提交可验证的结果。": "Default: complete the goal and submit verifiable results.",
      "每个岗位需要几个人（0 表示不加入这个团队）": "Members per role (0 = not in this team)",
      "（未填写岗位职责）": "(No role duties provided)",
      "执行岗位（先干活并交付）": "Executor role (does the work and delivers)",
      "请先分配人数": "Assign members first",
      "审核岗位（可选）": "Reviewer role (optional)",
      "不设审核（交付后人工验收）": "No review (manual acceptance after delivery)",
      "执行 → 审核通过即完成；审核提出整改时会退回执行岗位继续修改。同一岗位兼任执行与审核时至少需要 2 人，审核由另一名会话独立进行。": "Execution → completion on review PASS; FIX sends the task back to the executor for revision. A role doing both needs at least 2 members so review runs in an independent session.",
      "正在组建…": "Building team…",
      "组建并启动": "Build & start",
      "将创建 ": "Will create ",
      " 个团队会话": " team sessions",
      "加入队列": "Queue",
      "退回草稿": "Back to draft",
      "将在回合后暂停…": "Pausing after this turn…",
      "本回合后暂停": "Pause after this turn",
      "继续": "Resume",
      "答复并继续": "Reply & continue",
      "人工重试": "Manual retry",
      "确认未执行，重新入队": "Confirmed not executed — requeue",
      "返回": "Back",
      "核查后处理…": "Review & resolve…",
      "将在回合后取消…": "Cancelling after this turn…",
      "本回合后取消": "Cancel after this turn",
      "归档": "Archive",
      "排队": "Queued",
      "执行": "Executing",
      "交付已漂移作废": "Delivery drifted — invalidated",
      "交付已漂移": "Delivery drifted",
      " · 交付 ": " · deliveries ",
      " 次 · 整改 ": " · revisions ",
      "所属团队": "Team",
      "团队：": "Team: ",
      "已漂移作废": "Drifted / invalidated",
      " 项（展开详情查看）": " items (expand details)",
      "挂起原因：": "On hold: ",
      "未知原因：": "Unknown: ",
      "失败原因：": "Failure: ",
      "上次审核意见：": "Last review feedback: ",
      "审核反馈：": "Review feedback: ",
      "阻塞：": "Blocked: ",
      "派发结果未知：消息可能已送达并执行。请先到角色会话核查；只有确认未执行时才可重新入队。": "Dispatch outcome unknown: the message may already have been delivered and executed. Check the role session first; requeue only after confirming it was not executed.",
      "本回合已提交 ": "Submitted this turn: ",
      "，等待回合结束后推进…": "; waiting for the turn to end…",
      "人工备注/答复（可选；HOLD 时填写答复）": "Human note/reply (optional; reply on HOLD)",
      "详情": "Details",
      " · 第 ": " · delivery #",
      " 次交付": "",
      "创建 ": "Created ",
      "更新 ": "Updated ",
      "依赖：": "Depends on: ",
      "无依赖": "No dependencies",
      "写入范围：": "Write scopes: ",
      "写入范围：未指定": "Write scopes: unspecified",
      "任务原文": "Task prompt",
      "审核反馈": "Review feedback",
      "人工备注/答复": "Human note/reply",
      "交付证据": "Delivery evidence",
      "审核记录": "Review history",
      "第 ": "#",
      " 轮 ": " round ",
      "流程：": "Flow: ",
      "当前租约：": "Current lease: ",
      " · 会话 ": " · session ",
      " · 回合 ": " · turn ",
      "等待开始": "Waiting to start",
      " · 发送状态 ": " · send state ",
      "岗位名称不能为空": "Role name is required",
      "岗位只描述「这个岗位是干什么的」，不绑定会话或人数；组队时才决定每个岗位需要几个人。": "Roles only describe what the job is — not bound to sessions or headcount. Headcount is chosen in Team builder.",
      "还没有岗位，先添加一个。": "No roles yet. Add one first.",
      "删除岗位（仍被团队或任务引用时不可删除）": "Delete role (unavailable while used by a team or task)",
      "岗位职责描述": "Role duties",
      "这个岗位负责什么、产出什么、如何协作与验收": "What the role owns, delivers, and how it collaborates and is accepted",
      "保存": "Save",
      "（尚未填写岗位职责）": "(No role duties yet)",
      "编辑职责": "Edit duties",
      "添加新岗位": "Add a new role",
      "岗位名称，例如 技术负责人 / 数据工程师": "Role name, e.g. Tech Lead / Data Engineer",
      "这个岗位是干什么的：职责、产出、协作与验收": "What this role does: duties, outputs, collaboration and acceptance",
      "新增中…": "Adding…",
      "新增岗位": "Add role",
      "无法连接 AgentCoord 后台通道（网络错误）": "Cannot reach the AgentCoord backend (network error)",
      "无法连接 AgentCoord 后台通道（HTTP ": "Cannot reach the AgentCoord backend (HTTP ",
      "操作失败（HTTP ": "Operation failed (HTTP ",
      "操作失败": "Operation failed",
      "已更新": "Updated",
      "连接失败": "Connection failed",
      "正在连接…": "Connecting…",
      " · 完成 ": " · done ",
      " · 待处理 ": " · attention ",
      "收起": "Collapse",
      "任务台": "Task console",
      "关闭": "Close",
      "⚠ 与 AgentCoord 的连接异常：": "⚠ AgentCoord connection issue: ",
      "知道了": "Got it",
      "等待连接恢复…": "Waiting for connection…",
      "正在读取 AgentCoord 状态…": "Loading AgentCoord state…",
      "状态不可用": "Status unavailable",
      "待处理 ": "Needs attention ",
      "熔断：": "Breaker: ",
      "（连续失败 ": " (consecutive failures ",
      "重置": "Reset",
      "岗位设置": "Role presets",
      " 个岗位": " roles",
      "未配置": "Not configured",
      "高级设置": "Advanced settings",
      "最大修改轮数（1-20）": "Max revision rounds (1–20)",
      "自动重试上限（0-10）": "Max auto retries (0–10)",
      "熔断阈值": "Breaker threshold",
      "熔断冷却（秒，5-3600）": "Breaker cooldown (sec, 5–3600)",
      "最大并发（1-32）": "Max concurrency (1–32)",
      "启动恢复": "Startup recovery",
      "自动恢复可安全重放的任务": "Automatically recover tasks that can be safely replayed",
      "测试命令（可选）": "Test command (optional)",
      "例如：npm test": "e.g. npm test",
      "并发 >1 时，无写入范围或范围重叠的任务不会同时执行。": "With concurrency >1, tasks without write scopes or with overlapping scopes never run together.",
      "保存设置 *": "Save settings *",
      "保存设置": "Save settings",
      "还原": "Revert",
      "组队": "Team builder",
      " 个团队": " teams",
      "暂无团队": "No teams",
      "还没有任务。在上方「组队」里组建团队并启动任务。": "No tasks yet. Build a team and start a task above.",
      "这个筛选下没有任务": "No tasks in this filter",
      "最近事件": "Recent events",
      " 条": " entries",
      "暂无事件": "No events",
      "宿主错误：": "Host error: ",
      "排队中": "Queued",
      "开发中": "Developing",
      "修改中": "Revising",
      "待审核": "Pending review",
      "审核中": "Reviewing",
      "待修改": "Needs revision",
      "等待重试": "Retry wait",
      "已阻塞": "Blocked",
      "等待人工": "On hold",
      "投递状态未知": "Delivery unknown",
      "暂停中": "Pausing",
      "取消中": "Cancelling",
      "半开探针中": "Half-open probe",
      "熔断冷却中": "Breaker cooling down",
      "等待半开探针": "Waiting for half-open probe",
      "正常": "Normal",
      "团队已完成": "Team completed",
      "团队已暂停": "Team paused",
      "团队会话准备中": "Team sessions provisioning",
      "团队会话部分创建失败，请补齐缺口": "Some team sessions failed to provision; fill the gaps",
      "团队会话创建中": "Team sessions creating",
      "等待按需创建会话": "Waiting for an on-demand session",
      "等待评审独立会话": "Waiting for an independent review session",
      "等待团队恢复": "Waiting for team recovery",
      " 轮": " round"
}
    // English display for built-in role presets. Stored role names/descriptions
    // stay untouched so existing teams and task flows keep referencing the same
    // role records. User-created roles are shown verbatim.
    const ROLE_NAMES_EN = {
      "开发": "Developer",
      "审核": "Reviewer",
      "产品负责人": "Product Owner",
      "技术负责人": "Tech Lead",
      "用户体验设计师": "UX Designer",
      "测试工程师": "QA Engineer",
      "安全工程师": "Security Engineer",
      "运维 / SRE": "DevOps / SRE",
      "技术文档工程师": "Technical Writer",
      "交付经理": "Delivery Manager"
    }
    const ROLE_DESCS_EN = {
      "负责实现需求、修改代码并提交可验证的交付。": "Implements requirements, modifies code, and submits verifiable delivery.",
      "负责独立审查交付、核对证据并给出通过或整改意见。": "Independently reviews delivery, verifies evidence, and gives a pass or revision decision.",
      "负责按验收标准进行独立测试与验收，提交测试结论和证据，不直接修改产品代码。": "Independently tests and accepts work against acceptance criteria, reports conclusions and evidence, and does not modify product code.",
      "产品负责人（Product Owner / PM）：定义用户问题、目标、范围与优先级，编写可验证的产品需求与验收标准；协调设计、研发、测试和交付，对业务结果和最终验收负责。避免空泛需求，不越过技术评审直接承诺实现细节。": "Product Owner / PM: Defines user problems, goals, scope, and priorities, and writes verifiable requirements and acceptance criteria. Coordinates design, engineering, testing, and delivery; owns business outcomes and final acceptance. Avoids vague requests and does not bypass technical review to prescribe implementation details.",
      "技术负责人 / 架构师：把需求拆成技术方案、模块边界和接口契约，评估可行性与技术风险，制定编码、测试和发布质量门禁；指导实现并参与关键代码评审，关注可维护性、安全、性能与扩展性。对技术决策负责，但不替代业务目标与独立验收。": "Tech Lead / Architect: Turns requirements into technical designs, module boundaries, and interface contracts; assesses feasibility and technical risk; sets coding, testing, and release quality gates; guides implementation and participates in key code reviews with focus on maintainability, security, performance, and scalability. Owns technical decisions without replacing business goals or independent acceptance.",
      "用户体验 / UI 设计师：理解用户与场景，产出用户流程、线框图、原型、交互与视觉规范；保证可用性、一致性和可访问性，与开发协作落地并做设计验收。交付需包含可验证的界面说明或素材，同时考虑不同屏幕和状态。": "UX / UI Designer: Understands users and scenarios; produces user flows, wireframes, prototypes, interaction and visual guidelines; ensures usability, consistency, and accessibility; collaborates with engineering through delivery and design acceptance. Deliverables include verifiable UI specs or assets across different screens and states.",
      "测试工程师（QA / SDET）：尽早参与需求与设计评审，识别风险并编写验收标准和测试用例；准备自动化或手工检查，独立验证功能、边界、回归与兼容性，记录可复现的缺陷和证据，给出质量结论。原则上不直接修改产品代码，质量问题由开发修复后复测。": "QA Engineer (QA / SDET): Engages early in requirements and design reviews, identifies risks, and writes acceptance criteria and test cases; prepares automated or manual checks; independently verifies functionality, edge cases, regression, and compatibility; records reproducible defects and evidence; gives a quality verdict. Generally does not modify product code; engineering fixes issues before retesting.",
      "安全工程师：在设计和开发阶段做威胁建模与安全评审，检查认证授权、输入处理、密钥与依赖；执行漏洞或风险验证，给出风险等级与整改建议并复核修复。涉及安全的发布需经过安全评审；不泄露密钥，也不代替功能测试。": "Security Engineer: Performs threat modeling and security reviews during design and development; checks authentication, authorization, input handling, secrets, and dependencies; validates vulnerabilities or risks, assigns severity and remediation guidance, and verifies fixes. Security-relevant releases require security review. Never leaks secrets and does not replace functional testing.",
      "运维 / SRE / 构建发布工程师：维护构建、CI/CD、环境与配置、监控告警和容量，评估发布、回滚与故障恢复方案；排查部署或运行问题，提供可重复的操作步骤与验证证据。保障交付稳定可靠，不擅自改变未约定的产品范围。": "DevOps / SRE / Build & Release Engineer: Maintains builds, CI/CD, environments, configuration, monitoring, alerting, and capacity; evaluates release, rollback, and recovery plans; troubleshoots deployment or runtime issues; provides repeatable procedures and verification evidence. Keeps delivery stable and reliable without changing agreed product scope.",
      "技术文档工程师：依据功能、变更和交付物编写或更新用户指南、API 与开发文档、示例和发布说明；核对术语、步骤和可读性，保证文档与实际版本一致，并随代码变更一起提交和验收。": "Technical Writer: Creates or updates user guides, API and developer docs, examples, and release notes based on features, changes, and deliverables; checks terminology, steps, and readability; keeps documentation consistent with the actual version and submits it for acceptance alongside code changes.",
      "交付经理 / 项目经理：规划里程碑、依赖、资源和风险，跟踪进度并保持信息透明；组织评审与验收、清理跨角色阻塞并协调交付节奏。负责流程与协调，不替代技术判断，也不替代独立审核和产品验收。": "Delivery Manager / Project Manager: Plans milestones, dependencies, resources, and risks; tracks progress and keeps communication transparent; organizes reviews and acceptance, resolves cross-role blockers, and coordinates delivery cadence. Owns process and coordination without replacing technical judgment, independent review, or product acceptance."
    }
    function trRoleName(name) {
      if (I18N.lang !== 'en' || typeof name !== 'string') return name
      return Object.prototype.hasOwnProperty.call(ROLE_NAMES_EN, name) ? ROLE_NAMES_EN[name] : name
    }
    function trRoleDesc(text) {
      if (I18N.lang !== 'en' || typeof text !== 'string') return text
      if (Object.prototype.hasOwnProperty.call(ROLE_DESCS_EN, text)) return ROLE_DESCS_EN[text]
      if (Object.prototype.hasOwnProperty.call(EN, text)) return EN[text]
      return text
    }
    function trRoleInline(s) {
      if (I18N.lang !== 'en' || typeof s !== 'string') return s
      return s.replace(/([「"])([^」"]+)([」"])/g, (m, a, name, b) =>
        Object.prototype.hasOwnProperty.call(ROLE_NAMES_EN, name) ? a + ROLE_NAMES_EN[name] + b : m)
    }
    function L(zh, enText) { return I18N.lang === 'en' ? enText : zh }
    function trExact(s) {
      if (I18N.lang !== 'en' || typeof s !== 'string') return s
      return Object.prototype.hasOwnProperty.call(EN, s) ? EN[s] : s
    }
    function trUi(s) {
      if (I18N.lang !== 'en' || typeof s !== 'string') return s
      if (Object.prototype.hasOwnProperty.call(EN, s)) return EN[s]
      if (Object.prototype.hasOwnProperty.call(ROLE_NAMES_EN, s)) return ROLE_NAMES_EN[s]
      if (Object.prototype.hasOwnProperty.call(ROLE_DESCS_EN, s)) return ROLE_DESCS_EN[s]
      let m
      const LABELS = {
        '新增': 'Add', '编辑': 'Edit', '删除': 'Delete', '归档': 'Archive', '清除归档': 'Purge archived', '入队': 'Queue', '退回草稿': 'Back to draft', '暂停': 'Pause',
        '将暂停': 'Pausing', '继续': 'Resume', '重试': 'Retry', '取消': 'Cancel', '将取消': 'Cancelling', '新增岗位': 'Add role', '更新岗位': 'Update role',
        '重命名岗位': 'Rename role', '删除岗位': 'Remove role', '绑定会话': 'Bind session', '解除绑定': 'Unbind session', '提交': 'Submit', '派发': 'Dispatch',
        '发送限流': 'Send rate limited', '回合结束': 'Turn ended', '回合失败': 'Turn failed', '重试唤醒': 'Retry wake', '投递未知': 'Delivery unknown',
        '启动重排': 'Startup requeue', '启动待确认': 'Startup confirmation', '启动补完': 'Startup finalize', '启动暂停': 'Startup pause', '配置': 'Configure',
        '重置熔断': 'Reset breaker', '已暂停': 'Paused', '阻塞': 'Blocked', '待重试': 'Retry scheduled', '确认重排': 'Confirmed requeue', '新增团队': 'Add team',
        '编辑团队': 'Edit team', '删除团队': 'Delete team', '团队暂停': 'Pause team', '准备创建会话': 'Preparing sessions', '会话就绪': 'Session ready',
        '创建会话失败': 'Session creation failed', '释放会话': 'Release session', '退回重做': 'Reject for revision', '交付漂移': 'Delivery drift', '审核作废': 'Review invalidated',
      }
      if (LABELS[s]) return LABELS[s]
      // ---- dynamically composed UI strings ----
      if ((m = /^交付 #(\d+) · (.+)$/.exec(s))) return 'Delivery #' + m[1] + ' · ' + ({ '代码': 'Code', '报告': 'Report', '交付': 'Delivery', '未标注类型': 'Untyped' }[m[2]] || m[2])
      if ((m = /^产出：([\s\S]+)$/.exec(s))) return 'Produced by: ' + m[1]
      if ((m = /^报告证据（(\d+)）$/.exec(s))) return 'Report evidence (' + m[1] + ')'
      if ((m = /^宿主检测到的真实变更文件（(\d+)）$/.exec(s))) return 'Real changed files detected by Host (' + m[1] + ')'
      if ((m = /^交付链 (\d+) 项（展开详情查看）$/.exec(s))) return 'Delivery chain ' + m[1] + ' items (expand for details)'
      if ((m = /^交付链 (\d+) 项$/.exec(s))) return 'Delivery chain ' + m[1] + ' items'
      if (s.startsWith('宿主测试：')) {
        return s.replace('宿主测试：', 'Host tests: ')
          .replace('（未记录命令）', '(no command recorded)').replace('（无输出）', '(no output)')
          .replace(' · 通过', ' · Passed').replace(' · 未通过', ' · Failed')
          .replace(' · 退出码 ', ' · exit code ').replace(' · 超时', ' · timed out')
      }
      if ((m = /^进行 (\d+) · 完成 (\d+)(?: · 待处理 (\d+))?$/.exec(s))) return 'Active ' + m[1] + ' · Done ' + m[2] + (m[3] ? ' · Attention ' + m[3] : '')
      if ((m = /^全部 (\d+)$/.exec(s))) return 'All ' + m[1]
      if ((m = /^进行中 (\d+)$/.exec(s))) return 'In progress ' + m[1]
      if ((m = /^草稿 (\d+)$/.exec(s))) return 'Draft ' + m[1]
      if ((m = /^已结束 (\d+)$/.exec(s))) return 'Finished ' + m[1]
      if ((m = /^已归档 (\d+)$/.exec(s))) return 'Archived ' + m[1]
      if ((m = /^进行 (\d+)$/.exec(s))) return 'Active ' + m[1]
      if ((m = /^完成 (\d+)$/.exec(s))) return 'Done ' + m[1]
      if ((m = /^待处理 (\d+)$/.exec(s))) return 'Needs attention ' + m[1]
      if ((m = /^阻塞 (\d+)$/.exec(s))) return 'Blocked ' + m[1]
      if ((m = /^等待 (\d+)$/.exec(s))) return 'Waiting ' + m[1]
      if ((m = /^重试 (\d+)\/(\d+)$/.exec(s))) return 'Retry ' + m[1] + '/' + m[2]
      if ((m = /^重试 (.+)$/.exec(s))) return 'Retry ' + m[1]
      if ((m = /^(\d+) 个岗位$/.exec(s))) return m[1] + ' roles'
      if ((m = /^(\d+) 个团队$/.exec(s))) return m[1] + ' teams'
      if ((m = /^(\d+) 条$/.exec(s))) return m[1] + ' entries'
      if ((m = /^(\d+) 项$/.exec(s))) return m[1] + ' items'
      if ((m = /^(\d+) 人$/.exec(s))) return m[1] + ' members'
      if ((m = /^(.+?)×(\d+) · 已就绪 (\d+)(.*)$/.exec(s))) {
        return trRoleName(m[1]) + '×' + m[2] + ' · ready ' + m[3] + m[4].replace(' · 准备中 ', ' · preparing ').replace(' · 失败 ', ' · failed ').replace(' · 缺口 ', ' · gap ')
      }
      if ((m = /^(.+?) 人数$/.exec(s))) return trRoleName(m[1]) + ' headcount'
      if ((m = /^成员 \/ 会话（(\d+)）$/.exec(s))) return 'Members / sessions (' + m[1] + ')'
      if ((m = /^错误：([\s\S]+)$/.exec(s))) return 'Error: ' + trErrorAndEvent(m[1])
      if ((m = /^取消 (.+)$/.exec(s))) return 'Cancel ' + m[1]
      if ((m = /^恢复 (.+)$/.exec(s))) return 'Resume ' + m[1]
      if (s === '清理归档') return 'Purge archived'
      if (s === '确认清理（不可恢复）') return 'Confirm purge (irreversible)'
      if ((m = /^(\d+) 项已归档$/.exec(s))) return m[1] + ' archived items'
      if ((m = /^补齐 (\d+) 个缺口$/.exec(s))) return 'Fill ' + m[1] + ' gap(s)'
      if ((m = /^熔断：(.+?)（连续失败 (\d+)\/(\d+)）$/.exec(s))) return 'Breaker: ' + m[1] + ' (consecutive failures ' + m[2] + '/' + m[3] + ')'
      if ((m = /^第 (\d+) 轮 ([A-Z]+) · ([\s\S]+)$/.exec(s))) return 'Round ' + m[1] + ' ' + m[2] + ' · ' + m[3]
      if ((m = /^详情 · 第 (\d+) 次交付$/.exec(s))) return 'Details · delivery #' + m[1]
      if ((m = /^创建 (.+)$/.exec(s))) return 'Created ' + m[1]
      if ((m = /^更新 (.+)$/.exec(s))) return 'Updated ' + m[1]
      if ((m = /^依赖：(.+)$/.exec(s))) return 'Depends on: ' + m[1]
      if (s.startsWith('写入范围：')) return 'Write scopes: ' + s.slice('写入范围：'.length)
      if ((m = /^流程：(.+)$/.exec(s))) return 'Flow: ' + m[1].split(' → ').map((part) => {
        const idx = part.indexOf(':')
        return idx > 0 ? trRoleName(part.slice(0, idx)) + part.slice(idx) : trRoleName(part)
      }).join(' → ')
      if ((m = /^当前租约：([\s\S]+)$/.exec(s))) {
        const rest = m[1].replace(' · 会话 ', ' · session ').replace(' · 回合 ', ' · turn ').replaceAll('等待开始', 'Waiting to start').replace(' · 发送状态 ', ' · send state ')
        const slash = rest.indexOf(' / ')
        return 'Current lease: ' + (slash > 0 ? trRoleName(rest.slice(0, slash)) + rest.slice(slash) : rest)
      }
      if ((m = /^挂起原因：([\s\S]+)$/.exec(s))) return 'On hold: ' + trErrorAndEvent(m[1])
      if ((m = /^未知原因：([\s\S]+)$/.exec(s))) return 'Unknown: ' + trErrorAndEvent(m[1])
      if ((m = /^失败原因：([\s\S]+)$/.exec(s))) return 'Failure: ' + trErrorAndEvent(m[1])
      if ((m = /^阻塞：([\s\S]+)$/.exec(s))) return 'Blocked: ' + trErrorAndEvent(m[1])
      if ((m = /^审核反馈：([\s\S]+)$/.exec(s))) return 'Review feedback: ' + m[1]
      if ((m = /^上次审核意见：([\s\S]+)$/.exec(s))) return 'Last review feedback: ' + m[1]
      if ((m = /^团队：([\s\S]+)$/.exec(s))) return 'Team: ' + m[1]
      if ((m = /^所属团队$/.exec(s))) return 'Team'
      if ((m = /^⚠ (交付已漂移作废|交付已漂移)([\s\S]*)$/.exec(s))) return '⚠ ' + (m[1] === '交付已漂移作废' ? 'Delivery drifted — invalidated' : 'Delivery drifted') + trErrorAndEvent(m[2].replace('：', ': '))
      if ((m = /^本回合已提交 ([\s\S]+?)，等待回合结束后推进…$/.exec(s))) return 'Submitted this turn: ' + m[1] + '; waiting for the turn to end…'
      if ((m = /^(.+?) · 交付 (\d+) 次 · 整改 (\d+)\/(\d+)$/.exec(s))) return trStage(m[1]) + ' · deliveries ' + m[2] + ' · revisions ' + m[3] + '/' + m[4]
      if ((m = /^(.+?) · (\d+)\/(\d+) 轮$/.exec(s))) return trStage(m[1]) + ' · ' + m[2] + '/' + m[3] + ' rounds'
      if ((m = /^宿主错误：([\s\S]+)$/.exec(s))) return 'Host error: ' + trErrorAndEvent(m[1])
      if ((m = /^⚠ 与 AgentCoord 的连接异常：([\s\S]+)$/.exec(s))) return '⚠ AgentCoord connection issue: ' + trErrorAndEvent(m[1])
      if ((m = /^⚠ ([\s\S]+)$/.exec(s))) return '⚠ ' + trErrorAndEvent(m[1])
      if ((m = /^无法连接 AgentCoord 后台通道（HTTP (\d+)）$/.exec(s))) return 'Cannot reach the AgentCoord backend (HTTP ' + m[1] + ')'
      if ((m = /^操作失败（HTTP (\d+)）$/.exec(s))) return 'Operation failed (HTTP ' + m[1] + ')'
      if ((m = /^(.+?)（(\d+) 人）$/.exec(s))) return trRoleName(m[1]) + ' (' + m[2] + ' members)'
      if ((m = /^将创建 (\d+) 个团队会话$/.exec(s))) return 'Will create ' + m[1] + ' team sessions'
      if ((m = /^团队「(.+?)」已完成$/.exec(s))) return 'Team "' + m[1] + '" completed'
      if ((m = /^(.+) 轮$/.exec(s))) return m[1] + ' rounds'
      return trRoleInline(trErrorAndEvent(s))
    }
    function trStage(s) {
      if (I18N.lang !== 'en') return s
      const p = { '排队': 'Queued', '等待开始': 'Waiting to start' }
      if (p[s]) return p[s]
      const parts = s.split(' · ')
      if (parts.length === 2) {
        const mode = { '审核': 'Review', '执行': 'Execute', '报告': 'Report' }[parts[1]] || parts[1]
        return trRoleName(parts[0]) + ' · ' + mode
      }
      return s
    }
    function trErrorAndEvent(s) {
      if (I18N.lang === 'en' && typeof s === 'string' && Object.prototype.hasOwnProperty.call(EN, s)) return EN[s]
      const pairs = [
        ['检测到超出任务写入范围的改动：', 'Out-of-scope changes detected: '],
        ['。请撤销范围外改动后再次提交 READY。', ' Undo out-of-scope changes and submit READY again.'],
        ['（含测试运行产生的改动）。', ' (including changes produced by test runs).'],
        ['测试命令未通过（退出码 ', 'Test command failed (exit code '],
        ['交付文件在审核前发生变化：', 'Delivery file changed before review: '],
        ['无法确认交付内容未被改动：', 'Cannot verify delivery is unchanged: '],
        ['交付核对异常：', 'Delivery verification error: '],
        ['交付校验异常：', 'Delivery validation error: '],
        ['模型限流：', 'Model rate limited: '],
        ['模型容量不足：', 'Model capacity exceeded: '],
        ['不可重试错误 ', 'Non-retryable error '],
        ['上游错误 ', 'Upstream error '],
        ['临时容量错误：', 'Temporary capacity error: '],
        ['回合未正常完成：', 'Turn did not complete normally: '],
        ['无法启动测试命令：', 'Failed to start test command: '],
        ['测试命令超过 ', 'Test command exceeded '],
        [' 秒，已终止', 's and was terminated'],
        ['自动创建会话失败：', 'Failed to auto-create session: '],
        ['恢复团队会话失败：', 'Failed to restore team sessions: '],
        ['设置团队会话权限失败：', 'Failed to set team session permissions: '],
        ['状态保存失败：', 'Failed to save state: '],
        ['状态文件损坏或无法读取（', 'State file damaged or unreadable ('], ['）。已保留 .corrupt 副本，未覆盖原文件。', '). A .corrupt copy was kept; the original file was not overwritten.'],
        ['无法注册 AgentCoord 后台通道：', 'Cannot register AgentCoord channel: '],
        ['无法注册 agentcoord_submit 工具：', 'Cannot register agentcoord_submit tool: '],
        ['无法注册 agentcoord_team 工具：', 'Cannot register agentcoord_team tool: '],
        ['未知操作：', 'Unknown action: '],
        ['无法识别阶段类型：', 'Unrecognized stage type: '],
        ['（只支持 work / review）', ' (only work / review supported)'],
        ['流程引用了不存在的角色：', 'Flow references a missing role: '],
        ['依赖任务不存在：', 'Dependency task does not exist: '],
        ['任务被其他任务依赖：', 'Task is depended on by: '],
        ['未归档任务仍依赖已归档任务：', 'Active tasks still depend on archived tasks: '],
        ['；请先解除依赖', '; remove the dependencies first'],
        ['角色名称已存在：', 'Role name already exists: '],
        ['角色名称重复：', 'Duplicate role name: '],
        ['会话已属于角色「', 'Session already belongs to role "'],
        ['同一会话只能属于一个角色', 'A session can belong to only one role'],
        ['会话不存在或不在当前工作区', 'Session does not exist or is not in this workspace'],
        ['会话不在当前工作区', 'Session is not in this workspace'],
        ['仍被任务流程引用，不能删除', 'is still referenced by a task flow and cannot be removed'],
        ['仍被团队引用，不能删除', 'is still referenced by a team and cannot be removed'],
        ['团队计划无效', 'Team plan is invalid'],
        ['已用于不同的团队计划，不能覆盖', 'was already used for a different team plan and cannot be overwritten'],
        ['不支持的团队更新字段：', 'Unsupported team update fields: '],
        ['岗位「', 'Role "'], ['」重复', '" is duplicated'],
        ['岗位人数必须是 ', 'role headcount must be in '], [' 的整数', ''],
        ['有成员正在执行任务，不能减少人数；请等待当前任务结束后再修改', 'has members running tasks and cannot be reduced; wait for their tasks to finish'],
        ['有成员正在创建中，请稍后再试', 'has members being created; try again later'],
        ['仍不空闲，不能减少人数', 'is still busy and cannot reduce headcount'],
        ['团队仍有未结束的任务（', 'Team still has unfinished tasks ('], ['），请先在任务列表中取消这些任务，再删除团队', '); cancel them in the task list before deleting the team'],
        ['其他团队的任务（', 'Tasks of other teams ('], ['）依赖本团队任务，不能删除', ') depend on this team\'s tasks; the team cannot be deleted'],
        ['请先在任务列表中取消', 'Cancel tasks first'],
        ['岗位不能移除', 'role cannot be removed'],
      ]
      let t = s
      for (const [a, b] of pairs) t = t.split(a).join(b)
      if (t.startsWith('更新团队「')) {
        t = t.replace('岗位人数（-', 'headcount (-').replace(' 槽位，+', ' slot(s), +').replace(' 槽位）', ' slot(s))')
          .replaceAll('名称', 'name').replaceAll('目标/验收', 'goal/acceptance')
      }
      // ---- engine / host / plan validation messages ----
      const rules = [
        [/^回合结束但未收到结构化提交$/, 'Turn ended without a structured submission'],
        [/^自动重试已用尽（(\d+) 次）：([\s\S]+)$/, (_, n, rest) => 'Automatic retries exhausted (' + n + '): ' + trErrorAndEvent(rest)],
        [/^已达到最大修改轮数（(\d+)），需要人工确认后再继续$/, (_, n) => 'Reached max revision rounds (' + n + '); manual confirmation is required to continue'],
        [/^审核给出 FIX，但流程中没有前置执行阶段可以修改$/, 'Review returned FIX but no preceding work stage exists to revise it'],
        [/^审核阶段缺少上游交付物$/, 'Review stage has no upstream delivery'],
        [/^无法建立工作区基线：([\s\S]+)$/, (_, e) => 'Could not create a workspace baseline: ' + trErrorAndEvent(e)],
        [/^等待人工答复后继续$/, 'Waiting for a manual reply before continuing'],
        [/^投递结果未知，需要人工核查$/, 'Delivery outcome unknown; manual verification required'],
        [/^发送被限流\/拒绝（明确未送达）$/, 'Send was rate limited/rejected (confirmed not delivered)'],
        [/^没有可审核的已接受交付$/, 'No accepted delivery is available to review'],
        [/^交付内容自审核派发起已发生变化$/, 'Delivery content changed after the review dispatch began'],
        [/^报告交付内容与接受时不一致$/, 'Report delivery does not match the accepted content'],
        [/^交付内容已漂移$/, 'Delivery content has drifted'],
        [/^任务状态已变化，本次提交无效$/, 'Task state changed; this submission is invalid'],
        [/^角色绑定已变更，本次提交无效$/, 'Role bindings changed; this submission is invalid'],
        [/^角色绑定或流程阶段已变更，本次提交无效$/, 'Role bindings or the flow stage changed; this submission is invalid'],
        [/^审核对象已变化，请等待新的派发$/, 'The review target changed; wait for a new dispatch'],
        [/^同一会话不能审核自己的交付，需要独立审核角色会话$/, 'A session cannot review its own delivery; a separate review-role session is required'],
        [/^本次审核作废，已退回重新取证。?$/, 'this review is invalid and the task was returned to collect fresh evidence'],
        [/^交付内容在审核前已发生变化，([\s\S]+)$/, (_, rest) => 'Delivery content changed before review; ' + trErrorAndEvent(rest)],
        [/^FIX 必须给出结论与依据$/, 'FIX must include a verdict and supporting findings'],
        [/^summary 不能为空$/, 'summary cannot be empty'],
        [/^执行阶段只能提交 READY \/ HOLD \/ BLOCKED$/, 'A work stage may submit only READY / HOLD / BLOCKED'],
        [/^审核阶段只能提交 PASS \/ FIX \/ HOLD \/ BLOCKED$/, 'A review stage may submit only PASS / FIX / HOLD / BLOCKED'],
        [/^已记录 (HOLD|BLOCKED)，等待人工处理$/, (_, kind) => 'Recorded ' + kind + '; awaiting manual handling'],
        [/^已接收 READY，回合结束后自动推进流程$/, 'READY accepted; the flow advances after the turn ends'],
        [/^已记录 (PASS|FIX|HOLD|BLOCKED)，回合结束后生效$/, (_, kind) => 'Recorded ' + kind + '; effective after the turn ends'],
        [/^未知角色$/, 'Unknown role'],
        [/^当前没有派发给本会话的任务，或任务已不属于本会话$/, 'No task is currently dispatched to this session, or it no longer belongs to it'],
        [/^本回合已提交过，不能重复提交$/, 'This turn already has a submission; duplicate submissions are not allowed'],
        [/^任务正在取消，不要继续操作$/, 'The task is being cancelled; do not continue'],
        [/^派发标识已过期，本次提交无效$/, 'Dispatch ID is stale; this submission is invalid'],
        [/^参数必须是对象$/, 'Arguments must be an object'],
        [/^报告交付校验未通过$/, 'Report delivery validation failed'],
        [/^交付校验未通过$/, 'Delivery validation failed'],
        [/^交付报告结构校验失败：?([\s\S]*)$/, (_, rest) => 'Report delivery structure validation failed: ' + trErrorAndEvent(rest)],
        [/^交付报告摘要与审核对象不一致$/, 'Report digest does not match the review target'],
        [/^没有派发时的代码变更基线，无法验证交付$/, 'No change baseline from dispatch; delivery cannot be verified'],
        [/^任务期间 Git HEAD 发生变化（出现提交\/重置\/切换）。AgentCoord 只接受工作区中的未提交改动；请保持原 HEAD，用 git reset --soft 等方式恢复为未提交状态后重新提交。$/, 'Git HEAD changed during the task (commit/reset/checkout). AgentCoord accepts only uncommitted workspace changes; restore the original HEAD and turn the changes back into uncommitted changes (e.g. git reset --soft) before submitting again.'],
        [/^未检测到真实代码变更（派发基线以来没有文件内容变化）；仅提交文字摘要不能进入审核。$/, 'No real code changes detected (no file contents changed since dispatch baseline); a text summary alone cannot enter review.'],
        [/^校验期间 Git HEAD 发生变化，本次提交无效。$/, 'Git HEAD changed during validation; this submission is invalid.'],
        [/^未检测到真实代码变更，不能进入审核。$/, 'No real code changes detected; cannot enter review.'],
        [/^交付后 Git HEAD 发生变化$/, 'Git HEAD changed after delivery'],
        [/^交付文件在审核前发生变化：([\s\S]+)$/, (_, p) => 'Delivery file changed before review: ' + p],
        [/^报告证据项 ([\s\S]+)$/, 'Report evidence item $1'],
        [/^任务不存在$/, 'Task not found'],
        [/^只有草稿任务可以编辑$/, 'Only draft tasks can be edited'],
        [/^只有草稿任务可以删除；其他状态请使用取消$/, 'Only draft tasks can be deleted; use Cancel for other states'],
        [/^只有已结束（已完成或已取消）的任务可以归档$/, 'Only finished (completed or cancelled) tasks can be archived'],
        [/^只有草稿任务可以加入队列$/, 'Only draft tasks can be queued'],
        [/^只有等待中的队列任务可以退回草稿$/, 'Only queued waiting tasks can be returned to draft'],
        [/^只有已暂停或等待人工的任务可以继续$/, 'Only paused or on-hold tasks can be resumed'],
        [/^只有已阻塞的任务可以重试$/, 'Only blocked tasks can be retried'],
        [/^只有投递状态未知的任务需要人工确认$/, 'Only delivery-unknown tasks need manual confirmation'],
        [/^已完成的任务不能取消$/, 'Completed tasks cannot be cancelled'],
        [/^任务标题不能为空$/, 'Task title cannot be empty'],
        [/^任务描述不能为空$/, 'Task description cannot be empty'],
        [/^优先级只能是 high \/ normal \/ low$/, 'Priority must be high / normal / low'],
        [/^优先级无效$/, 'Invalid priority'],
        [/^任务不能依赖自身$/, 'A task cannot depend on itself'],
        [/^任务依赖关系不能成环$/, 'Task dependencies cannot form a cycle'],
        [/^依赖任务 ID 无效$/, 'Invalid dependency task ID'],
        [/^dependsOn 必须是任务 ID 数组$/, 'dependsOn must be an array of task IDs'],
        [/^团队任务的流程阶段只能引用其团队角色$/, 'Team task flow stages may reference only roles in that team'],
        [/^角色名称不能为空$/, 'Role name cannot be empty'],
        [/^角色不存在$/, 'Role not found'],
        [/^角色更新内容无效$/, 'Role update is invalid'],
        [/^岗位描述必须是字符串$/, 'Role description must be a string'],
        [/^岗位描述不能超过 (\d+) 个字符$/, 'Role description cannot exceed $1 characters'],
        [/^内置角色不能删除，可以重命名$/, 'Built-in roles cannot be removed; they can be renamed'],
        [/^角色 ID 重复$/, 'Duplicate role ID'],
        [/^角色定义无效$/, 'Role definition is invalid'],
        [/^角色名称重复：([\s\S]+)$/, 'Duplicate role name: $1'],
        [/^至少需要一个角色$/, 'At least one role is required'],
        [/^roles 必须是角色数组$/, 'roles must be an array of roles'],
        [/^同一个会话只能属于一个角色$/, 'A session can belong to only one role'],
        [/^该会话不属于此角色$/, 'That session does not belong to this role'],
        [/^该会话正在执行任务，不能移出角色$/, 'That session is executing a task and cannot be removed from the role'],
        [/^开发与审核必须是不同的会话$/, 'Development and review must use different sessions'],
        [/^会话列表必须是数组$/, 'Session list must be an array'],
        [/^团队不存在$/, 'Team not found'],
        [/^团队更新内容无效$/, 'Team update is invalid'],
        [/^团队名称必须是字符串$/, 'Team name must be a string'],
        [/^团队名称不能为空$/, 'Team name cannot be empty'],
        [/^团队简介格式无效$/, 'Invalid team brief format'],
        [/^团队目标不能为空$/, 'Team goal cannot be empty'],
        [/^团队至少需要一个岗位$/, 'A team needs at least one role'],
        [/^团队岗位配置无效$/, 'Invalid team roster'],
        [/^岗位不存在$/, 'Role not found'],
        [/^团队总人数不能超过 (\d+)$/, (_, n) => 'Total team headcount cannot exceed ' + n],
        [/^团队有成员正在创建中，请稍后再删除$/, 'Team members are being created; try deleting again later'],
        [/^只能释放空闲的受管会话$/, 'Only idle managed sessions can be released'],
        [/^该会话正在执行任务，不能释放$/, 'That session is executing a task and cannot be released'],
        [/^该会话当前不空闲，不能释放$/, 'That session is not idle and cannot be released'],
        [/^该槽位当前不能创建会话$/, 'A session cannot be created for this slot right now'],
        [/^槽位对应的角色不存在$/, 'The role for this slot does not exist'],
        [/^团队槽位不存在$/, 'Team slot not found'],
        [/^角色「(.+?)」最多绑定 (\d+) 个会话$/, (_, n, c) => 'Role "' + n + '" can bind at most ' + c + ' sessions'],
        [/^全部角色绑定的会话合计最多 (\d+) 个$/, 'A total of at most $1 sessions may be bound across all roles'],
        [/^角色「(.+?)」仍被任务流程引用，不能删除$/, (_, n) => 'Role "' + n + '" is still referenced by a task flow and cannot be removed'],
        [/^角色「(.+?)」仍被团队引用，不能删除$/, (_, n) => 'Role "' + n + '" is still referenced by a team and cannot be removed'],
        [/^会话不存在或不在当前工作区$/, 'Session does not exist or is not in this workspace'],
        [/^会话不在当前工作区$/, 'Session is not in this workspace'],
        [/^(.+?)会话不能为空$/, (_, label) => label + ' session cannot be empty'],
        [/^(.+?)会话不存在或不在当前工作区$/, (_, label) => label + ' session does not exist or is not in this workspace'],
        [/^(.+?)会话不在当前工作区$/, (_, label) => label + ' session is not in this workspace'],
        [/^(.+?) 必须是 (-?\d+)-(-?\d+) 的整数$/, (_, key, min, max) => key + ' must be an integer from ' + min + ' to ' + max],
        [/^流程阶段格式无效$/, 'Invalid flow stage format'],
        [/^流程需要 1-16 个阶段$/, 'A flow needs 1–16 stages'],
        [/^流程必须是阶段数组，或用箭头分隔的「角色:work\/review」字符串$/, 'Flow must be an array of stages, or a string of "role:work/review" segments joined by arrows'],
        [/^团队计划必须是一个对象$/, 'Team plan must be an object'],
        [/^团队计划内容与预览时不一致，请重新预检$/, 'Team plan differs from the preview; run the preview again'],
        [/^团队计划内容与预览时不一致，请重新调用 action=plan$/, 'Team plan differs from the preview; call action=plan again'],
        [/^团队已组建并启动第一个任务$/, 'Team assembled and its first task started'],
        [/^团队已组建（暂未入队）$/, 'Team assembled (not queued yet)'],
        [/^团队已组建$/, 'Team assembled'],
        [/^团队计划无效$/, 'Team plan is invalid'],
        [/^团队或角色不存在$/, 'Team or role not found'],
        [/^当前 DSH 不支持自动创建会话$/, 'This DSH build does not support automatic session creation'],
        [/^当前 DSH 不支持取消会话回合$/, 'This DSH build does not support cancelling session turns'],
        [/^新建会话返回的 ID 与请求不一致$/, 'Created session ID does not match the request'],
        [/^恢复会话返回的 ID 与会话记录不一致$/, 'Restored session ID does not match the session record'],
        [/^状态已更新，请刷新后重试$/, 'State was updated; refresh and try again'],
        [/^当前会话的工作区无效$/, 'The current session workspace is invalid'],
        [/^团队补员已暂停，请先恢复后再补齐$/, 'Team provisioning is paused; resume it before filling gaps'],
        [/^只能取消 AgentCoord 团队管理的会话$/, 'Only AgentCoord-managed team sessions can be cancelled'],
        [/^AgentCoord 已卸载$/, 'AgentCoord is unloaded'],
        [/^没有调用会话$/, 'No calling session'],
        [/^无法确定当前工作区$/, 'Cannot determine the current workspace'],
        [/^当前会话不可用于 AgentCoord（子代理\/归档会话或工作区不匹配）$/, 'This session cannot use AgentCoord (subagent/archived session or workspace mismatch)'],
        [/^当前会话不可用于 AgentCoord（不存在\/已关闭）$/, 'This session cannot use AgentCoord (missing/closed)'],
        [/^当前会话不可用于 AgentCoord（子代理\/归档\/工作区不匹配）$/, 'This session cannot use AgentCoord (subagent/archived/workspace mismatch)'],
        [/^此工具只能在 AgentCoord 派发的助手回合中调用$/, 'This tool can only be called in an AgentCoord-dispatched assistant turn'],
        [/^此工具只能由 AgentCoord 管理会话调用$/, 'This tool can only be called by an AgentCoord-managed session'],
        [/^当前会话不可用于 AgentCoord 组队（仅当前工作区的普通顶层主控会话可用）$/, 'This session cannot create teams in AgentCoord (only normal top-level lead sessions in this workspace may do so)'],
        [/^参数必须是 JSON 对象$/, 'Arguments must be a JSON object'],
        [/^query 必须是 JSON 对象$/, 'query must be a JSON object'],
        [/^plan 必须是团队计划 JSON 对象$/, 'plan must be a team-plan JSON object'],
        [/^请求体过大$/, 'Request body is too large'],
        [/^只支持 POST$/, 'Only POST is supported'],
        [/^请求体必须是 JSON$/, 'Request body must be JSON'],
        [/^action 只能是 status、plan 或 apply$/, 'action must be status, plan or apply'],
        [/^未知操作：?([\s\S]*)$/, (_, a) => 'Unknown action: ' + a],
        [/^团队或角色不存在$/, 'Team or role not found'],
      ]
      for (const [re, rep] of rules) t = t.replace(re, rep)
      if (t !== s) return t
      // ---- engine event messages ----
      const ev = [
        [/^新增任务 #(\d+) ([\s\S]+)$/, 'Added task #$1 $2'],
        [/^编辑任务 #(\d+)$/, 'Edited task #$1'],
        [/^删除草稿任务 #(\d+)$/, 'Deleted draft task #$1'],
        [/^归档任务 #(\d+)$/, 'Archived task #$1'],
        [/^清除 (\d+) 个已归档任务$/, 'Purged $1 archived tasks'],
        [/^已保存角色会话与调度设置$/, 'Saved role session and scheduling settings'],
        [/^团队任务 ([^ ]+) 自动入队$/, 'Team task $1 auto-queued'],
        [/^人工重置熔断器$/, 'Breaker manually reset'],
        [/^任务 #(\d+) 加入队列$/, 'Task #$1 queued'],
        [/^任务 #(\d+) 退回草稿$/, 'Task #$1 returned to draft'],
        [/^新增岗位「([^」]+)」$/, 'Added role "$1"'],
        [/^角色「([^」]+)」重命名为「([^」]+)」$/, 'Renamed role "$1" to "$2"'],
        [/^更新岗位「([^」]+)」的描述$/, 'Updated duties for role "$1"'],
        [/^删除角色「([^」]+)」$/, 'Removed role "$1"'],
        [/^角色「([^」]+)」新增 (\d+) 个会话$/, 'Added $2 session(s) to role "$1"'],
        [/^角色「([^」]+)」移除会话 (\S+)$/, 'Removed session $2 from role "$1"'],
        [/^新增团队「([^」]+)」：(\d+) 个角色，(\d+) 个任务，(\d+) 个预建会话$/, 'Added team "$1": $2 roles, $3 tasks, $4 pre-provisioned sessions'],
        [/^更新团队「([^」]+)」：([\s\S]+)$/, 'Updated team "$1": $2'],
        [/^删除团队「([^」]+)」并归档 (\d+) 个任务$/, 'Deleted team "$1" and archived $2 tasks'],
        [/^删除团队「([^」]+)」$/, 'Deleted team "$1"'],
        [/^团队「([^」]+)」暂停补员与派发$/, 'Team "$1" paused provisioning and dispatch'],
        [/^团队「([^」]+)」恢复补员与派发$/, 'Team "$1" resumed provisioning and dispatch'],
        [/^团队「([^」]+)」准备创建 (\d+) 个会话$/, 'Team "$1" preparing $2 sessions'],
        [/^团队「([^」]+)」角色「([^」]+)」会话已就绪$/, 'Team "$1": session for role "$2" is ready'],
        [/^团队「([^」]+)」角色「([^」]+)」会话创建失败：([\s\S]+)$/, 'Team "$1": failed to create session for role "$2": $3'],
        [/^团队「([^」]+)」释放一个空闲受管会话$/, 'Team "$1" released an idle managed session'],
        [/^人工重试任务 #(\d+)$/, 'Manually retried task #$1'],
        [/^人工确认未执行，重新入队任务 #(\d+)$/, 'Confirmed not executed; requeued task #$1'],
        [/^任务 #(\d+) 重试等待结束$/, 'Task #$1 retry wait ended'],
        [/^任务 #(\d+) 将在当前回合结束后暂停$/, 'Task #$1 will pause after this turn'],
        [/^任务 #(\d+) 将在当前回合结束后取消$/, 'Task #$1 will cancel after this turn'],
        [/^任务 #(\d+) 已暂停$/, 'Task #$1 paused'],
        [/^任务 #(\d+) 继续执行$/, 'Task #$1 resumed'],
        [/^任务 #(\d+) 已取消$/, 'Task #$1 cancelled'],
        [/^任务 #(\d+) 缺少待审核交付$/, 'Task #$1 has no delivery to review'],
        [/^任务 #(\d+) 无法建立基线$/, 'Task #$1 could not establish a baseline'],
        [/^任务 #(\d+) 已派发给「([^」]+)」会话（阶段 (\d+)）$/, 'Task #$1 dispatched to "$2" session (stage $3)'],
        [/^任务 #(\d+) 未发送（限流），安排重试$/, 'Task #$1 not sent (rate limited); retry scheduled'],
        [/^任务 #(\d+) 派发结果未知，停止自动重试$/, 'Task #$1 dispatch outcome unknown; automatic retry stopped'],
        [/^任务 #(\d+) 「([^」]+)」提交 READY（第 (\d+) 次交付，阶段 (\d+)）$/, 'Task #$1: "$2" submitted READY (delivery $3, stage $4)'],
        [/^任务 #(\d+) 「([^」]+)」提交 (\w+)$/, 'Task #$1: "$2" submitted $3'],
        [/^任务 #(\d+) 「([^」]+)」审核提交 (\w+)（交付 (\d+)）$/, 'Task #$1: "$2" review submitted $3 (delivery $4)'],
        [/^任务 #(\d+) 回合结束，结论 (\w+)$/, 'Task #$1 turn ended: $2'],
        [/^任务 #(\d+) 未提交结论：([\s\S]+)$/, 'Task #$1 ended without submitting a verdict: $2'],
        [/^任务 #(\d+) 因角色会话关闭而暂停$/, 'Task #$1 paused because the role session closed'],
        [/^任务 #(\d+) 交付漂移，审核作废并退回阶段 (\d+) 重新取证$/, 'Task #$1 delivery drifted; review invalidated and returned to stage $2 for a new snapshot'],
        [/^任务 #(\d+) 宣布失败$/, 'Task #$1 marked failed'],
        [/^任务 #(\d+) 已阻塞$/, 'Task #$1 blocked'],
        [/^任务 #(\d+) 已在人工挂起$/, 'Task #$1 on hold'],
        [/^任务 #(\d+) 已达到最大修改轮数，等待人工确认$/, 'Task #$1 reached max revision rounds; awaiting manual confirmation'],
        [/^启动恢复：按设置暂停等待中的任务 #(\d+)$/, 'Startup recovery: task #$1 paused per settings'],
        [/^启动恢复：任务 #(\d+) 尚未发送，安全重新入队$/, 'Startup recovery: task #$1 was not sent; safely requeued'],
        [/^启动恢复：任务 #(\d+) 已有已接受提交，完成交接$/, 'Startup recovery: task #$1 had an accepted submission; handoff finalized'],
        [/^启动恢复：任务 #(\d+) 投递状态未知，等待人工确认$/, 'Startup recovery: task #$1 delivery unknown; awaiting manual confirmation'],
      ]
      for (const [re, rep] of ev) if (re.test(s)) return s.replace(re, rep)
      return s
    }
    function trNode(child) {
      if (typeof child === 'string') return trUi(child)
      if (Array.isArray(child)) return child.map(trNode)
      return child
    }
    // Translate exactly-known UI strings that arrive as children or common props.
    // Dynamic/server-generated text is rendered through i18n helpers at its call site.
    function h(type, props, ...children) {
      let nextProps = props
      if (props && typeof props === 'object') {
        let changed = false
        const p = { ...props }
        for (const k of ['title', 'placeholder', 'aria-label']) {
          if (typeof p[k] === 'string') {
            const v = trUi(p[k])
            if (v !== p[k]) { p[k] = v; changed = true }
          }
        }
        if (children.length === 0 && typeof p.children === 'string') {
            const v = trUi(p.children)
          if (v !== p.children) { p.children = v; changed = true }
        }
        if (changed) nextProps = p
      }
      const kids = children.length ? children.map(trNode) : []
      return h0(type, nextProps, ...kids)
    }

    const CSS = `
      .ac2-dock,.ac2-drawer{
        --ac-bg:var(--dsw-alias-bg-base,#111317);
        --ac-surface:var(--dsw-alias-bg-layer-1,#181b21);
        --ac-surface-2:var(--dsw-alias-bg-layer-2,#20242c);
        --ac-overlay:var(--dsw-alias-bg-overlay,#1b1f26);
        --ac-border:var(--dsw-alias-border-l1,#2a2f38);
        --ac-border-2:var(--dsw-alias-border-l2,#3a414d);
        --ac-brand:var(--dsw-alias-brand-primary-new-colorprimary-new-color,var(--dsw-alias-state-business-primary,#4d8dff));
        --ac-text:var(--dsw-alias-label-primary,#e7ebf0);
        --ac-muted:var(--dsw-alias-label-secondary,#99a3b2);
        --ac-error:var(--dsw-alias-state-error-primary,#f56c6c);
        --ac-idle:var(--dsw-alias-state-idle-primary,#8b94a3);
        --ac-success:var(--dsw-alias-state-success-primary,#3fb950);
        --ac-warn:var(--dsw-alias-state-warn-primary,#d6a23d);
        --ac-purple:var(--dsw-alias-state-purple-primary,#9a8cfa);
        --ac-sidebar:var(--dsw-specific-sidebar-fill,#0c0e12);
      }
      .ac2-dock{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:6px 10px;margin:4px 0;border:1px solid var(--ac-border);border-radius:10px;background:var(--ac-surface);color:var(--ac-text);font-family:inherit;font-size:13px;line-height:1.5}
      .ac2-dock b{color:var(--ac-text);font-weight:600;letter-spacing:.2px}
      .ac2-dock .ac2-sum{flex:1;min-width:80px;color:var(--ac-muted);font-size:12px}
      .ac2-dock .ac2-alert{color:var(--ac-warn);font-weight:600}
      .ac2-dock button.ac2-dock-btn{border:1px solid var(--ac-border-2);background:var(--ac-surface-2);color:var(--ac-text);border-radius:8px;padding:4px 12px;font-family:inherit;font-size:13px;line-height:1.5;cursor:pointer}
      .ac2-dock button.ac2-dock-btn:hover{background:color-mix(in srgb,var(--ac-brand) 16%,var(--ac-surface-2));border-color:var(--ac-brand);color:var(--ac-text)}
      .ac2-dock .ac2-ver{color:var(--ac-muted);font-weight:600;letter-spacing:.2px}
      .ac2-drawer{position:fixed;top:40px;right:0;bottom:0;width:min(460px,92vw);z-index:9999;display:flex;flex-direction:column;background:var(--ac-bg);color:var(--ac-text);border-left:1px solid var(--ac-border);box-shadow:-16px 0 40px color-mix(in srgb,#000 28%,transparent);font-family:inherit;font-size:14px;line-height:1.55}
      .ac2-head{display:flex;align-items:center;gap:8px;padding:12px 16px;border-bottom:1px solid var(--ac-border);background:var(--ac-surface);flex:none}
      .ac2-head .ac2-title{font-size:16px;font-weight:650;color:var(--ac-text);white-space:nowrap;flex:1}
      .ac2-body{flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:12px}
      .ac2-body > *{flex:none}
      .ac2-chip{display:inline-flex;align-items:center;gap:4px;border:1px solid var(--ac-border-2);background:var(--ac-surface-2);border-radius:999px;padding:2px 9px;font-size:12px;color:var(--ac-muted);white-space:nowrap}
      .ac2-btn{border:1px solid var(--ac-border-2);background:var(--ac-surface-2);color:var(--ac-text);border-radius:8px;padding:6px 12px;font-family:inherit;font-size:13px;cursor:pointer;line-height:1.45;white-space:nowrap}
      .ac2-btn:hover:not(:disabled){border-color:var(--ac-brand);background:color-mix(in srgb,var(--ac-brand) 12%,var(--ac-surface-2))}
      .ac2-btn:disabled{opacity:.55;cursor:default}
      .ac2-btn.primary{border-color:var(--ac-brand);background:var(--ac-brand);color:#fff}
      .ac2-btn.primary:hover:not(:disabled){background:color-mix(in srgb,var(--ac-brand) 86%,#fff)}
      .ac2-btn.danger{border-color:color-mix(in srgb,var(--ac-error) 45%,var(--ac-border-2));background:color-mix(in srgb,var(--ac-error) 12%,transparent);color:var(--ac-error)}
      .ac2-btn.danger:hover:not(:disabled){background:color-mix(in srgb,var(--ac-error) 20%,transparent)}
      .ac2-btn.warn{border-color:color-mix(in srgb,var(--ac-warn) 55%,var(--ac-border-2));background:color-mix(in srgb,var(--ac-warn) 12%,transparent);color:var(--ac-warn)}
      .ac2-btn.warn:hover:not(:disabled){background:color-mix(in srgb,var(--ac-warn) 20%,transparent)}
      .ac2-btn.ghost{background:var(--ac-surface-2);border-color:var(--ac-border-2);color:var(--ac-text)}
      .ac2-btn.ghost:hover:not(:disabled){background:color-mix(in srgb,var(--ac-brand) 12%,var(--ac-surface-2));border-color:var(--ac-brand);color:var(--ac-text)}
      .ac2-btn.mini{padding:4px 9px;font-size:12px}
      .ac2-card{border:1px solid var(--ac-border);border-left-width:3px;border-radius:10px;background:var(--ac-surface);padding:11px 12px;display:flex;flex-direction:column;gap:7px}
      .ac2-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .ac2-task-title{font-weight:600;color:var(--ac-text);font-size:14px;word-break:break-word}
      .ac2-muted{color:var(--ac-muted);font-size:12px}
      .ac2-danger-text{color:var(--ac-error);font-size:13px;word-break:break-word}
      .ac2-warn-text{color:var(--ac-warn);font-size:13px;word-break:break-word}
      .ac2-note{color:var(--ac-text);font-size:13px;background:var(--ac-surface-2);border:1px solid var(--ac-border);border-radius:8px;padding:6px 9px;white-space:pre-wrap;word-break:break-word}
      .ac2-pre{margin:4px 0 0;white-space:pre-wrap;word-break:break-word;background:var(--ac-bg);border:1px solid var(--ac-border);border-radius:8px;padding:8px 9px;font-family:Consolas,"Cascadia Mono",monospace;font-size:12px;line-height:1.55;color:var(--ac-muted);max-height:170px;overflow:auto}
      .ac2-input,.ac2-select,.ac2-textarea{box-sizing:border-box;width:100%;background:var(--ac-bg);border:1px solid var(--ac-border-2);border-radius:8px;color:var(--ac-text);padding:7px 9px;font-family:inherit;font-size:13px;line-height:1.5;outline:none}
      .ac2-input:focus,.ac2-select:focus,.ac2-textarea:focus{border-color:var(--ac-brand);box-shadow:0 0 0 2px color-mix(in srgb,var(--ac-brand) 24%,transparent)}
      .ac2-textarea{resize:vertical;min-height:84px}
      .ac2-field{display:flex;flex-direction:column;gap:4px;min-width:0}
      .ac2-field > span{font-size:12px;color:var(--ac-muted)}
      .ac2-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .ac2-grid3{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .ac2-section{border:1px solid var(--ac-border);border-radius:10px;background:var(--ac-surface);padding:0;overflow:hidden}
      .ac2-section > summary{cursor:pointer;padding:10px 12px;font-weight:600;font-size:14px;color:var(--ac-text);background:var(--ac-surface-2);list-style:none;user-select:none;display:flex;align-items:center;gap:6px}
      .ac2-section > summary::-webkit-details-marker{display:none}
      .ac2-section > summary::before{content:'▸';color:var(--ac-muted);font-size:12px}
      .ac2-section[open] > summary::before{content:'▾'}
      .ac2-section-body{padding:12px;display:flex;flex-direction:column;gap:10px;border-top:1px solid var(--ac-border)}
      .ac2-details > summary{cursor:pointer;color:var(--ac-muted);font-size:12px;user-select:none}
      .ac2-details[open] > summary{color:var(--ac-text);margin-bottom:4px}
      .ac2-banner{border:1px solid color-mix(in srgb,var(--ac-warn) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-warn) 12%,var(--ac-surface));border-radius:10px;padding:9px 11px;color:var(--ac-warn);font-size:13px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .ac2-banner.ok{border-color:color-mix(in srgb,var(--ac-success) 40%,var(--ac-border));background:color-mix(in srgb,var(--ac-success) 10%,var(--ac-surface));color:var(--ac-success)}
      .ac2-banner.err{border-color:color-mix(in srgb,var(--ac-error) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-error) 12%,var(--ac-surface));color:var(--ac-error)}
      .ac2-tabs{display:flex;gap:6px;flex-wrap:wrap}
      .ac2-tab{border:1px solid var(--ac-border);background:var(--ac-surface);color:var(--ac-muted);border-radius:999px;padding:4px 11px;font-family:inherit;font-size:12px;cursor:pointer;white-space:nowrap}
      .ac2-tab:hover{border-color:var(--ac-border-2);color:var(--ac-text)}
      .ac2-tab.on{background:color-mix(in srgb,var(--ac-brand) 20%,var(--ac-surface));border-color:var(--ac-brand);color:var(--ac-text);font-weight:600}
      .ac2-dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}
      .ac2-empty{color:var(--ac-muted);font-size:13px;text-align:center;padding:20px 8px;border:1px dashed var(--ac-border-2);border-radius:10px}
      .ac2-events{display:flex;flex-direction:column;gap:5px;max-height:200px;overflow:auto}
      .ac2-event{display:flex;gap:6px;font-size:12px;color:var(--ac-muted);line-height:1.45}
      .ac2-event .ac2-t{white-space:nowrap;color:var(--ac-muted);opacity:.72}
      .ac2-foot{border-top:1px solid var(--ac-border);padding:8px 16px;font-size:12px;color:var(--ac-muted);flex:none;background:var(--ac-surface)}
      .ac2-team-list{display:flex;flex-direction:column;gap:10px}
      .ac2-team-card{border:1px solid var(--ac-border);border-left:3px solid var(--ac-brand);border-radius:10px;background:var(--ac-surface);padding:11px 12px;display:flex;flex-direction:column;gap:8px}
      .ac2-team-name{font-weight:600;color:var(--ac-text);font-size:14px;word-break:break-word}
      .ac2-badge{display:inline-flex;align-items:center;border:1px solid var(--ac-border-2);border-radius:999px;padding:1px 8px;font-size:11px;line-height:1.5;white-space:nowrap;color:var(--ac-muted);background:var(--ac-surface-2)}
      .ac2-team-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 10px}
      .ac2-team-meta{display:flex;flex-direction:column;gap:3px}
      .ac2-team-kv{font-size:12px;color:var(--ac-muted);word-break:break-word}
      .ac2-team-kv b{color:var(--ac-text);font-weight:600}
      .ac2-team-roles{display:flex;flex-direction:column;gap:5px}
      .ac2-team-role{border:1px solid var(--ac-border);border-radius:8px;background:var(--ac-bg);padding:6px 8px;display:flex;flex-direction:column;gap:4px}
      .ac2-team-role-name{font-weight:600;color:var(--ac-text);font-size:12px}
      .ac2-team-metrics{display:flex;flex-wrap:wrap;gap:4px 8px;font-size:12px;color:var(--ac-muted)}
      .ac2-team-metric{white-space:nowrap}
      .ac2-team-metric b{color:var(--ac-text);font-weight:600;margin-left:2px}
      .ac2-team-metric.warn b{color:var(--ac-warn)}
      .ac2-team-metric.bad b{color:var(--ac-error)}
      .ac2-team-slots{display:flex;flex-direction:column;gap:5px}
      .ac2-slot{border:1px solid var(--ac-border);border-radius:8px;background:var(--ac-bg);padding:6px 8px;display:flex;flex-direction:column;gap:4px}
      .ac2-slot-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
      .ac2-slot-key{font-family:Consolas,"Cascadia Mono",monospace;font-size:11px;color:var(--ac-muted)}
      .ac2-plan-panel{display:flex;flex-direction:column;gap:8px}
      .ac2-plan-input{font-family:Consolas,"Cascadia Mono",monospace;font-size:12px;line-height:1.55;min-height:180px}
      .ac2-plan-result{display:flex;flex-direction:column;gap:7px}
      .ac2-plan-ok{border:1px solid color-mix(in srgb,var(--ac-success) 45%,var(--ac-border));background:color-mix(in srgb,var(--ac-success) 10%,var(--ac-surface));color:var(--ac-success);border-radius:8px;padding:6px 9px;font-size:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .ac2-plan-bad{border:1px solid color-mix(in srgb,var(--ac-error) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-error) 12%,var(--ac-surface));color:var(--ac-error);border-radius:8px;padding:6px 9px;font-size:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
      .ac2-precheck-errors{border:1px solid color-mix(in srgb,var(--ac-error) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-error) 10%,transparent);border-radius:8px;padding:7px 9px;display:flex;flex-direction:column;gap:4px}
      .ac2-precheck-error{font-size:12px;color:var(--ac-error);word-break:break-word}
      .ac2-plan-warnings{border:1px solid color-mix(in srgb,var(--ac-warn) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-warn) 10%,transparent);border-radius:8px;padding:7px 9px;display:flex;flex-direction:column;gap:4px}
      .ac2-plan-warning{font-size:12px;color:var(--ac-warn);word-break:break-word}
      .ac2-locks{border:1px solid color-mix(in srgb,var(--ac-warn) 55%,var(--ac-border));background:color-mix(in srgb,var(--ac-warn) 10%,var(--ac-surface));border-radius:10px;padding:7px 10px;display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--ac-warn)}
      .ac2-lock-line{word-break:break-word}
      .ac2-mono{font-family:Consolas,"Cascadia Mono",monospace}
      .ac2-delivery-line{gap:5px 8px;font-size:12px}
      .ac2-delivery{border-top:1px dashed var(--ac-border);margin-top:8px;padding-top:6px;display:flex;flex-direction:column;gap:5px}
      .ac2-delivery-chain{display:flex;flex-direction:column;gap:6px;margin-top:4px}
      .ac2-delivery-chain-item{border:1px solid var(--ac-border);border-radius:8px;background:var(--ac-bg);padding:5px 7px}
      @media (max-width:520px){.ac2-grid,.ac2-grid3,.ac2-team-grid{grid-template-columns:1fr}}
    `

    function mix(color, pct) { return 'color-mix(in srgb, ' + color + ' ' + pct + '%, transparent)' }
    const C = {
      bg: 'var(--ac-bg)', border: 'var(--ac-border)', text: 'var(--ac-text)', muted: 'var(--ac-muted)', accent: 'var(--ac-brand)',
      green: 'var(--ac-success)', orange: 'var(--ac-warn)', red: 'var(--ac-error)', purple: 'var(--ac-purple)', blue: 'var(--ac-brand)', gray: 'var(--ac-idle)',
    }
    const STATE_COLOR = {
      backlog: 'var(--ac-idle)', queued: 'var(--ac-brand)', developing: 'var(--ac-brand)', revising: 'var(--ac-warn)',
      review_ready: 'var(--ac-purple)', reviewing: 'var(--ac-purple)', fix_ready: 'var(--ac-warn)', retry_wait: 'var(--ac-warn)',
      completed: 'var(--ac-success)', blocked: 'var(--ac-error)', on_hold: 'var(--ac-warn)', paused: 'var(--ac-idle)',
      cancelled: 'var(--ac-idle)', delivery_unknown: 'var(--ac-error)',
    }
    const STATE_RANK = {
      developing: 0, revising: 0, reviewing: 0, queued: 1, review_ready: 2, fix_ready: 3, retry_wait: 4,
      blocked: 5, on_hold: 6, delivery_unknown: 7, paused: 8, backlog: 9, completed: 10, cancelled: 11,
    }
    const STATE_GROUP = {
      queued: 'active', developing: 'active', revising: 'active', reviewing: 'active', review_ready: 'active', fix_ready: 'active', retry_wait: 'active',
      blocked: 'attention', on_hold: 'attention', delivery_unknown: 'attention', paused: 'attention',
      completed: 'done', cancelled: 'done', backlog: 'backlog',
    }
    const FILTERS = [
      ['all', '全部'], ['active', '进行中'], ['attention', '待处理'], ['backlog', '草稿'], ['done', '已结束'], ['archived', '已归档'],
    ]
    const PRIORITY_LABEL = { high: '高优先', normal: '普通', low: '低优先' }
    const PRIORITY_COLOR = { high: 'var(--ac-error)', normal: 'var(--ac-muted)', low: 'var(--ac-muted)' }

    function short(s, n = 8) { return s ? String(s).slice(0, n) : '' }
    function shortId(id) { return id ? String(id).replace(/-/g, '').slice(0, 8) : '—' }
    function timeText(ms) {
      if (!ms) return '—'
      try { return new Date(ms).toLocaleString(I18N.lang === 'en' ? 'en-US' : 'zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }) } catch { return String(ms) }
    }
    function splitList(value) { return String(value || '').split(/[\n,，]+/).map((x) => x.trim()).filter(Boolean) }
    function resolveDeps(text, tasks) {
      const out = []
      for (const token of String(text || '').split(/[\s,，]+/).filter(Boolean)) {
        if (/^\d+$/.test(token)) {
          const found = tasks.find((t) => t.seq === Number(token))
          out.push(found ? found.id : token)
        } else out.push(token)
      }
      return [...new Set(out)]
    }
    function depsText(task, tasks) {
      return (task.dependsOn || []).map((id) => {
        const t = tasks.find((x) => x.id === id)
        return t ? '#' + t.seq : short(id, 30)
      }).join(', ')
    }

    const TEAM_STATUS_LABEL = {
      provisioning: '准备中', ready: '就绪', partial: '部分就绪', running: '进行中', completed: '已完成', paused: '已暂停',
    }
    const TEAM_STATUS_COLOR = {
      provisioning: 'var(--ac-warn)', ready: 'var(--ac-brand)', partial: 'var(--ac-warn)', running: 'var(--ac-success)', completed: 'var(--ac-success)', paused: 'var(--ac-idle)',
    }
    const TEAM_MODE_LABEL = { provision: '预建', lazy: '按需' }
    const SLOT_STATE_LABEL = {
      planned: '待创建', pending: '待创建', provisioning: '创建中', creating: '创建中', ready: '就绪', idle: '空闲',
      busy: '忙碌', running: '执行中', active: '执行中', released: '已释放', failed: '失败', error: '失败', unknown: '结果未知', cancelled: '已取消',
    }
    const OUTPUT_TYPE_LABEL = { git: '代码', report: '报告' }
    function prettyText(value) {
      if (value == null) return ''
      if (typeof value === 'string') return value
      try { return JSON.stringify(value, null, 2) } catch { return String(value) }
    }
    function countNum(value) {
      if (typeof value === 'number' && Number.isFinite(value)) return value
      if (Array.isArray(value)) return value.length
      if (value === true) return 1
      return 0
    }
    function Btn(props) {
      const cls = 'ac2-btn' + (props.kind ? ' ' + props.kind : '') + (props.size === 'mini' ? ' mini' : '')
      return h('button', { type: 'button', className: cls, onClick: props.onClick, disabled: props.disabled, title: props.title || undefined }, props.children)
    }

    function Section(props) {
      return h('details', { className: 'ac2-section', open: props.open, onToggle: props.onToggle },
        h('summary', null, props.title, props.extra ? h('span', { className: 'ac2-muted', style: { fontWeight: 400, marginLeft: 4 } }, props.extra) : null),
        h('div', { className: 'ac2-section-body' }, props.children),
      )
    }

    function Field(props) {
      return h('label', { className: 'ac2-field', style: props.style || undefined }, h('span', null, props.label), props.children)
    }

    function LocksBar({ locks }) {
      if (!locks || typeof locks !== 'object') return null
      const write = locks.write && typeof locks.write === 'object' ? locks.write : null
      const resources = Array.isArray(locks.resources) ? locks.resources.filter((r) => r && typeof r === 'object') : []
      if (!write && resources.length === 0) return null
      const taskRef = (item) => (item.seq != null && item.seq !== '' ? '#' + item.seq : shortId(item.taskId))
      return h('div', { className: 'ac2-locks', 'aria-label': '当前锁' },
        write ? h('div', { className: 'ac2-lock-line' }, '工作区写锁：任务 ' + taskRef(write) + (write.title ? ' ' + write.title : '')) : null,
        resources.length ? h('div', { className: 'ac2-lock-line' }, '资源锁：' + resources.map((r) => (r.resource || '资源') + '(' + taskRef(r) + ')' + (r.title ? ' ' + r.title : '')).join('、')) : null,
      )
    }

    function DeliveryView({ delivery }) {
      const d = delivery && typeof delivery === 'object' ? delivery : {}
      const isReport = d.outputType === 'report'
      const no = d.number != null ? d.number : (d.round != null ? d.round : '—')
      const typeLabel = OUTPUT_TYPE_LABEL[d.outputType] || d.outputType || '交付'
      const producer = d.producerRoleName || (d.producerSessionId ? '会话 ' + shortId(d.producerSessionId) : '')
      const files = Array.isArray(d.changedFiles) ? d.changedFiles : []
      const report = d.report && typeof d.report === 'object' ? d.report : (d.report != null ? { content: d.report } : null)
      const evidence = report && Array.isArray(report.evidence) ? report.evidence : []
      const tests = d.tests && typeof d.tests === 'object' ? d.tests : null
      return h('div', { className: 'ac2-delivery' },
        h('div', { className: 'ac2-row' },
          h('span', { className: 'ac2-chip', style: { color: C.blue, borderColor: mix(C.blue, 33) } }, '交付 #' + no + ' · ' + typeLabel),
          d.digest ? h('span', { className: 'ac2-muted ac2-mono', title: String(d.digest) }, 'digest ' + short(d.digest, 12)) : null,
          producer ? h('span', { className: 'ac2-muted' }, '产出：' + producer) : null,
        ),
        d.summary ? h('pre', { className: 'ac2-pre' }, prettyText(d.summary)) : null,
        isReport ? h('div', null,
          h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '报告内容'),
          h('pre', { className: 'ac2-pre' }, report && report.content != null ? prettyText(report.content) : '（未提供报告内容）'),
          h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '报告证据（' + evidence.length + '）'),
          h('pre', { className: 'ac2-pre' }, evidence.length ? evidence.map((ev) => (typeof ev === 'string' ? ev : prettyText(ev))).join('\n') : '（无）'),
        ) : h('div', null,
          h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '宿主检测到的真实变更文件（' + files.length + '）'),
          h('pre', { className: 'ac2-pre' }, files.slice(0, 80).map((f) => (typeof f === 'string' ? f : prettyText(f))).join('\n') || '（无）'),
        ),
        tests ? h('div', null,
          h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '宿主测试：' + (tests.command || '（未记录命令）') + ' · ' + (tests.passed ? '通过' : '未通过') + ' · 退出码 ' + (tests.exitCode != null ? tests.exitCode : '—') + (tests.timedOut ? ' · 超时' : '')),
          h('pre', { className: 'ac2-pre' }, String(tests.outputTail || '（无输出）').slice(-1800)),
        ) : (!isReport ? h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '宿主测试：未配置测试命令（仅校验真实文件变更与写入范围）') : null),
      )
    }

    function DeliveryChain({ deliveries }) {
      if (!Array.isArray(deliveries) || deliveries.length === 0) return null
      return h('div', { style: { marginTop: 8 } },
        h('div', { className: 'ac2-muted' }, '交付链 ' + deliveries.length + ' 项'),
        h('div', { className: 'ac2-delivery-chain' }, deliveries.map((raw, i) => {
          const d = raw && typeof raw === 'object' ? raw : {}
          const no = d.number != null ? d.number : (d.round != null ? d.round : i + 1)
          const typeLabel = OUTPUT_TYPE_LABEL[d.outputType] || d.outputType || '未标注类型'
          return h('div', { key: i, className: 'ac2-delivery-chain-item' },
            h('div', { className: 'ac2-row' },
              h('span', { className: 'ac2-chip' }, '#' + no),
              h('span', { className: 'ac2-chip' }, typeLabel),
              d.digest ? h('span', { className: 'ac2-muted ac2-mono', title: String(d.digest) }, 'digest ' + short(d.digest, 10)) : null,
            ),
            h('div', { className: 'ac2-note', style: { marginTop: 4 } }, d.summary ? prettyText(d.summary) : '（无摘要）'),
          )
        })),
      )
    }

    function TeamCard({ team, act, busy, confirmSlotKey, setConfirmSlotKey, onEdit, onDeleteClick, deleteConfirm, onConfirmDelete, onCancelDelete }) {
      const t = team && typeof team === 'object' ? team : {}
      const roles = Array.isArray(t.roles) ? t.roles : []
      const slots = Array.isArray(t.slots) ? t.slots : []
      const brief = t.brief && typeof t.brief === 'object' ? t.brief : {}
      const tc = t.taskCounts && typeof t.taskCounts === 'object' ? t.taskCounts : {}
      const status = t.status || 'unknown'
      const statusLabel = TEAM_STATUS_LABEL[status] || status
      const statusColor = TEAM_STATUS_COLOR[status] || C.gray
      const disabled = !!busy
      const roleStats = roles.map((raw, i) => {
        const r = raw && typeof raw === 'object' ? raw : {}
        const planned = countNum(r.planned)
        const unprovisioned = countNum(r.unprovisioned)
        return {
          key: r.key || r.roleId || String(i), name: r.name || r.roleId || r.key || '角色',
          roleId: r.roleId || r.key || '',
          target: countNum(r.target), ready: countNum(r.ready), creating: countNum(r.creating),
          pending: planned + unprovisioned, failed: countNum(r.failed), gap: countNum(r.gap),
        }
      })
      const totalGap = roleStats.reduce((n, r) => n + r.gap, 0)
      const showProvision = status === 'partial' || totalGap > 0
      const completed = status === 'completed'
      return h('div', { className: 'ac2-team-card' },
        h('div', { className: 'ac2-row' },
          h('span', { className: 'ac2-team-name' }, t.name || t.id || '未命名团队'),
          h('span', { className: 'ac2-badge', style: { color: statusColor, borderColor: mix(statusColor, 40), background: mix(statusColor, 9) } }, statusLabel),
          t.paused ? h('span', { className: 'ac2-badge', style: { color: C.orange, borderColor: mix(C.orange, 40) } }, '补员暂停') : null,
        ),
        t.error ? h('div', { className: 'ac2-danger-text' }, '⚠ ' + prettyText(t.error)) : null,
        brief.goal ? h('div', { className: 'ac2-team-kv' }, h('b', null, '目标：'), prettyText(brief.goal)) : null,
        brief.acceptance ? h('div', { className: 'ac2-team-kv' }, h('b', null, '验收：'), prettyText(brief.acceptance)) : null,
        h('div', { className: 'ac2-row' },
          h('span', { className: 'ac2-badge' }, '进行 ' + countNum(tc.active)),
          h('span', { className: 'ac2-badge' }, '完成 ' + countNum(tc.completed)),
          tc.blocked ? h('span', { className: 'ac2-badge', style: { color: C.red, borderColor: mix(C.red, 40) } }, '阻塞 ' + countNum(tc.blocked)) : null,
          tc.waiting ? h('span', { className: 'ac2-badge' }, '等待 ' + countNum(tc.waiting)) : null,
        ),
        roleStats.length ? h('div', { className: 'ac2-team-metrics' }, roleStats.map((r) => h('span', { key: r.key, className: 'ac2-team-metric' + (r.failed ? ' bad' : (r.gap ? ' warn' : '')) },
          r.name + ' ×' + r.target + ' · 已就绪 ' + r.ready + (r.creating || r.pending ? ' · 准备中 ' + (r.creating + r.pending) : '') + (r.failed ? ' · 失败 ' + r.failed : '') + (r.gap ? ' · 缺口 ' + r.gap : ''),
        ))) : null,
        h('div', { className: 'ac2-row' },
          onEdit ? h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: onEdit }, '编辑') : null,
          deleteConfirm
            ? h(React.Fragment, null,
              h(Btn, { size: 'mini', kind: 'danger', disabled, title: '确认删除团队；任务需已全部结束，删除后会归档其任务', onClick: onConfirmDelete }, '确认删除'),
              h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: onCancelDelete }, '取消'),
            )
            : h(Btn, { size: 'mini', kind: 'ghost', disabled, title: '删除团队（有进行中的任务时需先取消任务）', onClick: onDeleteClick }, '删除'),
          !completed ? h(Btn, {
            size: 'mini', kind: t.paused ? 'primary' : 'warn', disabled,
            title: t.paused ? '恢复自动补齐会话' : '暂停自动补齐会话（不会释放已有会话）',
            onClick: () => act('team-pause', { teamId: t.id, paused: !t.paused }),
          }, t.paused ? '恢复补员' : '暂停补员') : null,
          showProvision ? h(Btn, {
            size: 'mini', kind: 'primary', disabled: disabled || totalGap <= 0,
            title: totalGap > 0 ? '补齐 ' + totalGap + ' 个缺口' : '当前没有缺口',
            onClick: () => act('team-provision', { teamId: t.id }),
          }, '补齐缺口') : null,
        ),
        slots.length ? h('details', { className: 'ac2-details' },
          h('summary', null, '成员 / 会话（' + slots.length + '）'),
          h('div', { className: 'ac2-team-slots', style: { marginTop: 6 } }, slots.map((raw, i) => {
            const s = raw && typeof raw === 'object' ? raw : {}
            const ordinal = s.ordinal != null ? s.ordinal : i + 1
            const stateLabel = SLOT_STATE_LABEL[s.state] || s.state || '未知'
            const ref = [s.title || '', s.sessionId ? shortId(s.sessionId) : ''].filter(Boolean).join(' · ') || '—'
            const isReady = s.state === 'ready'
            const slotBusy = !!s.busy
            const confirming = isReady && !slotBusy && confirmSlotKey === s.key
            return h('div', { key: s.key || s.sessionId || String(i), className: 'ac2-slot' },
              h('div', { className: 'ac2-slot-line' },
                h('span', { className: 'ac2-slot-key' }, '#' + ordinal),
                h('span', { className: 'ac2-team-role-name' }, s.roleName || s.roleId || '角色'),
                h('span', { className: 'ac2-muted' }, ref),
                h('span', { className: 'ac2-badge' }, stateLabel),
                slotBusy ? h('span', { className: 'ac2-badge', style: { color: C.orange, borderColor: mix(C.orange, 40) } }, '忙碌') : null,
              ),
              s.error ? h('div', { className: 'ac2-danger-text' }, '错误：' + prettyText(s.error)) : null,
              isReady ? h('div', { className: 'ac2-row' },
                h(Btn, {
                  size: 'mini', kind: confirming ? 'danger' : 'ghost', disabled: disabled || slotBusy,
                  title: slotBusy ? '忙碌中不能释放，请等待当前阶段结束' : (confirming ? '再次点击确认释放（不会删除用户会话）' : '释放这个空闲会话'),
                  onClick: () => {
                    if (disabled || slotBusy) return
                    if (confirmSlotKey === s.key) {
                      setConfirmSlotKey(null)
                      act('team-release-slot', { slotKey: s.key })
                    } else setConfirmSlotKey(s.key)
                  },
                }, confirming ? '确认释放' : '释放'),
                confirming ? h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: () => setConfirmSlotKey(null) }, '取消') : null,
              ) : null,
            )
          })),
        ) : null,
      )
    }

    function TeamEditForm({ team, roles, act, busy, onDone, onCancel }) {
      const roleList = Object.values(roles || {})
      const teamRoles = Array.isArray(team.roles) ? team.roles : []
      const [form, setForm] = useState(() => {
        const counts = {}
        for (const r of roleList) counts[r.id] = 0
        for (const r of teamRoles) counts[r.roleId] = countNum(r.target)
        return {
          name: team.name || '',
          goal: (team.brief && team.brief.goal) || '',
          acceptance: (team.brief && team.brief.acceptance) || '',
          counts,
        }
      })
      const [err, setErr] = useState('')
      const setCount = (id, value) => {
        const n = Math.max(0, Math.min(50, Math.floor(Number(value) || 0)))
        setForm((old) => ({ ...old, counts: { ...old.counts, [id]: n } }))
        setErr('')
      }
      const submit = async () => {
        if (busy) return
        setErr('')
        const goal = form.goal.trim()
        const name = form.name.trim()
        if (!name) { setErr('团队名称不能为空'); return }
        if (!goal) { setErr('请填写团队目标'); return }
        const patch = { teamId: team.id, name, brief: { goal, acceptance: form.acceptance.trim() } }
        const roster = roleList.map((r) => ({ roleId: r.id, target: countNum(form.counts[r.id]) })).filter((x) => x.target > 0)
        if (!roster.length) { setErr('团队至少需要一个岗位和 1 名成员'); return }
        if (roster.reduce((n, x) => n + x.target, 0) > 50) { setErr('团队总人数不能超过 50'); return }
        patch.roster = roster
        const res = await act('team-update', patch, { onError: (e) => setErr(e && e.message ? e.message : String(e)) })
        if (res) onDone()
      }
      return h('div', { className: 'ac2-card', style: { gap: 8 } },
        h('div', { className: 'ac2-row' },
          h('b', null, '编辑团队'),
          h('span', { className: 'ac2-muted' }, '可改名称、目标、验收标准，以及岗位人数'),
        ),
        h(Field, { label: '团队名称' },
          h('input', { className: 'ac2-input', value: form.name, onChange: (e) => setForm((old) => ({ ...old, name: e.target.value })) }),
        ),
        h(Field, { label: '团队目标' },
          h('textarea', { className: 'ac2-textarea', rows: 2, style: { minHeight: 54 }, value: form.goal, onChange: (e) => setForm((old) => ({ ...old, goal: e.target.value })) }),
        ),
        h(Field, { label: '验收标准' },
          h('textarea', { className: 'ac2-textarea', rows: 2, style: { minHeight: 54 }, value: form.acceptance, onChange: (e) => setForm((old) => ({ ...old, acceptance: e.target.value })) }),
        ),
        h('div', { className: 'ac2-field' },
            h('span', null, '岗位与人数（0 表示从团队移除；任务流程仍在使用的岗位不能移除，可保留并设为至少 1 人）'),
            h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
              roleList.map((role) => h('div', { key: role.id, className: 'ac2-row', style: { flexWrap: 'nowrap', gap: 8 } },
                h('span', { style: { flex: 1, minWidth: 0, fontSize: 14, color: C.text } }, role.name),
                h('input', {
                  className: 'ac2-input', style: { width: 64, flex: 'none', textAlign: 'center' }, type: 'number', min: 0, max: 50,
                  'aria-label': role.name + ' 人数', value: countNum(form.counts[role.id]), onChange: (e) => setCount(role.id, e.target.value),
                }),
                h('span', { className: 'ac2-muted' }, '人'),
              )),
            ),
          ),
        h('div', { className: 'ac2-muted' }, '修改人数只对未结束的团队生效；减少人数会释放多余的团队槽位，已创建的会话会保留在 DSH 中。'),
        err ? h('div', { className: 'ac2-banner err' }, '⚠ ' + err) : null,
        h('div', { className: 'ac2-row' },
          h(Btn, { kind: 'primary', size: 'mini', disabled: !!busy, onClick: submit }, busy === 'team-update' ? '保存中…' : '保存修改'),
          h(Btn, { size: 'mini', kind: 'ghost', disabled: !!busy, onClick: onCancel }, '取消'),
        ),
      )
    }

    function TeamList({ teams, roles, act, busy }) {
      const [confirmSlotKey, setConfirmSlotKey] = useState(null)
      const [editingId, setEditingId] = useState(null)
      const [confirmDeleteId, setConfirmDeleteId] = useState(null)
      const [deleteError, setDeleteError] = useState('')
      const list = Array.isArray(teams) ? teams : []
      const editingTeam = editingId ? list.find((t) => t && t.id === editingId) : null
      useEffect(() => {
        if (editingId && !list.some((t) => t && t.id === editingId)) setEditingId(null)
        if (confirmDeleteId && !list.some((t) => t && t.id === confirmDeleteId)) setConfirmDeleteId(null)
        if (!confirmSlotKey) return
        let found = null
        for (const team of list) {
          const slots = team && Array.isArray(team.slots) ? team.slots : []
          const match = slots.find((s) => s && s.key === confirmSlotKey)
          if (match) { found = match; break }
        }
        if (!found || found.state !== 'ready' || found.busy) setConfirmSlotKey(null)
      }, [teams, confirmSlotKey, editingId, confirmDeleteId])
      if (list.length === 0) return h('div', { className: 'ac2-empty' }, '还没有团队。在上面「岗位设置」完善岗位后，于下面「组队」选择岗位和人数并启动。')
      return h('div', { className: 'ac2-team-list' },
        editingTeam ? h(TeamEditForm, {
          key: editingTeam.id, team: editingTeam, roles, act, busy,
          onDone: () => { setEditingId(null); setDeleteError('') },
          onCancel: () => setEditingId(null),
        }) : null,
        deleteError ? h('div', { className: 'ac2-banner err' }, '⚠ ' + deleteError) : null,
        list.map((team, i) => h(TeamCard, {
          key: (team && team.id) || String(i), team, act, busy, confirmSlotKey, setConfirmSlotKey,
          onEdit: () => { setDeleteError(''); setConfirmDeleteId(null); setEditingId(team.id) },
          onDeleteClick: () => { setDeleteError(''); setConfirmDeleteId(team.id) },
          deleteConfirm: !!(team && team.id === confirmDeleteId),
          onCancelDelete: () => setConfirmDeleteId(null),
          onConfirmDelete: async () => {
            setDeleteError('')
            const res = await act('team-delete', { teamId: team.id }, {
              onError: (e) => setDeleteError(e && e.message ? e.message : String(e)),
            })
            if (res) setConfirmDeleteId(null)
          },
        })),
      )
    }

    function TeamBuilder({ view, act, busy }) {
      const roles = Object.values(view?.roles || {})
      const [form, setForm] = useState({ name: '', goal: '', acceptance: '', counts: {}, executor: '', reviewer: undefined })
      const [formError, setFormError] = useState('')
      const developerId = roles.some((r) => r.id === 'developer') ? 'developer' : (roles[0]?.id || '')
      const countOf = (role, i) => {
        if (form.counts[role.id] !== undefined) return countNum(form.counts[role.id])
        return role.id === developerId ? 1 : 0
      }
      const chosen = roles.map((role, i) => ({ role, i, count: countOf(role, i) })).filter((x) => x.count > 0)
      const explicitExec = chosen.find((x) => x.role.id === form.executor)?.role.id || ''
      const executorId = explicitExec || chosen.find((x) => x.role.id === developerId)?.role.id || chosen[0]?.role.id || ''
      let reviewerId = ''
      if (form.reviewer === undefined) {
        if (chosen.length >= 2) reviewerId = chosen.find((x) => x.role.id !== executorId && x.role.id === 'reviewer')?.role.id || chosen.find((x) => x.role.id !== executorId)?.role.id || ''
        else if (chosen.length === 1 && chosen[0].count >= 2) reviewerId = executorId
      } else if (form.reviewer && chosen.some((x) => x.role.id === form.reviewer)) {
        reviewerId = form.reviewer
      }
      const setCount = (id, value) => {
        const n = Math.max(0, Math.min(50, Math.floor(Number(value) || 0)))
        setForm((old) => ({ ...old, counts: { ...old.counts, [id]: n } }))
        setFormError('')
      }
      const submit = async () => {
        if (busy) return
        setFormError('')
        const goal = form.goal.trim()
        if (!goal) { setFormError('请填写团队目标'); return }
        if (!chosen.length) { setFormError('请至少给一个岗位分配人数'); return }
        const total = chosen.reduce((n, x) => n + x.count, 0)
        if (total > 50) { setFormError('团队总人数不能超过 50'); return }
        const execChosen = chosen.find((x) => x.role.id === executorId)
        if (!execChosen) { setFormError('请选择执行岗位'); return }
        const revChosen = reviewerId ? chosen.find((x) => x.role.id === reviewerId) : null
        if (reviewerId && !revChosen) { setFormError('审核岗位没有分配人数'); return }
        if (revChosen && revChosen.role.id === execChosen.role.id && revChosen.count < 2) {
          setFormError('同一岗位既执行又审核时至少需要 2 人'); return
        }
        const keys = {}
        chosen.forEach((x, idx) => {
          keys[x.role.id] = /^[A-Za-z][A-Za-z0-9_-]{0,31}$/.test(x.role.id) ? x.role.id : 'r' + idx
        })
        const acceptance = form.acceptance.trim() || '完成目标并提交可验证的结果。'
        const stages = [{ role: keys[execChosen.role.id], mode: 'work', output: 'git' }]
        if (revChosen) stages.push({ role: keys[revChosen.role.id], mode: 'review' })
        const plan = {
          requestId: 'ui-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8),
          name: form.name.trim() || goal.slice(0, 40),
          mode: 'provision',
          controller: { responsibility: '主控' },
          team: chosen.map((x) => {
            const item = { key: keys[x.role.id], name: x.role.name, target: x.count }
            if (x.role.description) item.description = x.role.description
            return item
          }),
          limits: { maxWorkers: total, maxInFlight: total },
          brief: { goal, acceptance },
          tasks: [{ key: 'main', title: goal.slice(0, 60), goal, acceptance, stages }],
        }
        const res = await act('team-apply', { plan: plan, enqueue: true }, {
          onError: (e) => setFormError(e && e.message ? e.message : String(e)),
        })
        if (res) {
          setFormError('')
          setForm((old) => ({ ...old, name: '', goal: '', acceptance: '' }))
        }
      }
      if (roles.length === 0) {
        return h('div', { className: 'ac2-empty' }, '还没有岗位。请先在「岗位设置」里添加岗位和职责。')
      }
      return h('div', { className: 'ac2-plan-panel' },
        h('div', { className: 'ac2-muted' }, '选择岗位和人数，一键组建团队。AgentCoord 会自动创建所需会话并开始第一个任务；岗位本身不绑定会话和人数。'),
        h(Field, { label: '团队名称（可选）' },
          h('input', { className: 'ac2-input', value: form.name, placeholder: '例如：新功能开发小组', onChange: (e) => setForm((old) => ({ ...old, name: e.target.value })) }),
        ),
        h(Field, { label: '团队目标' },
          h('textarea', { className: 'ac2-textarea', rows: 2, style: { minHeight: 50 }, value: form.goal, placeholder: '这个团队要做成什么事', onChange: (e) => setForm((old) => ({ ...old, goal: e.target.value })) }),
        ),
        h(Field, { label: '验收标准（可选）' },
          h('textarea', { className: 'ac2-textarea', rows: 2, style: { minHeight: 50 }, value: form.acceptance, placeholder: '默认：完成目标并提交可验证的结果。', onChange: (e) => setForm((old) => ({ ...old, acceptance: e.target.value })) }),
        ),
        h('div', { className: 'ac2-field' },
          h('span', null, '每个岗位需要几个人（0 表示不加入这个团队）'),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 6 } },
            roles.map((role, i) => h('div', { key: role.id, className: 'ac2-card', style: { padding: '7px 9px', gap: 4 } },
              h('div', { className: 'ac2-row', style: { flexWrap: 'nowrap' } },
                h('div', { style: { flex: 1, minWidth: 0 } },
                  h('div', { style: { fontWeight: 600, color: C.text, fontSize: 14 } }, role.name),
                  role.description ? h('div', { className: 'ac2-muted', title: role.description, style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' } }, role.description) : h('div', { className: 'ac2-muted' }, '（未填写岗位职责）'),
                ),
                h('input', {
                  className: 'ac2-input', style: { width: 64, flex: 'none', textAlign: 'center' }, type: 'number', min: 0, max: 50, 'aria-label': role.name + ' 人数',
                  value: countOf(role, i), onChange: (e) => setCount(role.id, e.target.value),
                }),
                h('span', { className: 'ac2-muted' }, '人'),
              ),
            )),
          ),
        ),
        h('div', { className: 'ac2-grid' },
          h(Field, { label: '执行岗位（先干活并交付）' },
            h('select', { className: 'ac2-select', value: executorId, onChange: (e) => setForm((old) => ({ ...old, executor: e.target.value })) },
              executorId ? null : h('option', { value: '' }, '请先分配人数'),
              ...chosen.map((x) => h('option', { key: x.role.id, value: x.role.id }, x.role.name + '（' + x.count + ' 人）')),
            ),
          ),
          h(Field, { label: '审核岗位（可选）' },
            h('select', { className: 'ac2-select', value: reviewerId, onChange: (e) => setForm((old) => ({ ...old, reviewer: e.target.value })) },
              h('option', { value: '' }, '不设审核（交付后人工验收）'),
              ...chosen.map((x) => h('option', { key: x.role.id, value: x.role.id }, x.role.name + '（' + x.count + ' 人）')),
            ),
          ),
        ),
        h('div', { className: 'ac2-muted' }, '执行 → 审核通过即完成；审核提出整改时会退回执行岗位继续修改。同一岗位兼任执行与审核时至少需要 2 人，审核由另一名会话独立进行。'),
        formError ? h('div', { className: 'ac2-banner err' }, '⚠ ' + formError) : null,
        h('div', { className: 'ac2-row' },
          h(Btn, { kind: 'primary', onClick: submit, disabled: !!busy || !roles.length }, busy === 'team-apply' ? '正在组建…' : '组建并启动'),
          h('span', { className: 'ac2-muted' }, '将创建 ' + chosen.reduce((n, x) => n + x.count, 0) + ' 个团队会话'),
        ),
      )
    }

    function TaskCard(props) {
      const { t, tasks, act, busy, view, notes, setNotes, confirmRequeue, setConfirmRequeue } = props
      const color = STATE_COLOR[t.state] || C.gray
      const isActing = busy === t.id || busy === 'task:' + t.id
      const note = notes[t.id] || ''
      const setNote = (value) => setNotes((old) => ({ ...old, [t.id]: value }))
      const run = (action, extra) => act(action, { taskId: t.id, ...(extra || {}) }, { taskId: t.id })
      const buttons = []
      if (t.state === 'backlog') {
        if (props.onEdit) buttons.push(h(Btn, { key: 'edit', size: 'mini', onClick: props.onEdit, disabled: isActing }, '编辑'))
        buttons.push(h(Btn, { key: 'del', size: 'mini', kind: 'ghost', onClick: () => run('task-delete'), disabled: isActing }, '删除'))
        buttons.push(h(Btn, { key: 'q', size: 'mini', kind: 'primary', onClick: () => run('task-queue'), disabled: isActing }, '加入队列'))
      }
      if (t.state === 'queued' && !t.lease) {
        buttons.push(h(Btn, { key: 'unq', size: 'mini', kind: 'ghost', onClick: () => run('task-unqueue'), disabled: isActing }, '退回草稿'))
        buttons.push(h(Btn, { key: 'pause', size: 'mini', kind: 'warn', onClick: () => run('task-pause'), disabled: isActing }, '暂停'))
      }
      if (['queued', 'fix_ready', 'review_ready', 'retry_wait'].includes(t.state) && t.lease) {
        // should not happen, but keep safe
      }
      if (['queued', 'fix_ready', 'review_ready', 'retry_wait'].includes(t.state) && !t.lease) {
        if (t.state !== 'queued') buttons.push(h(Btn, { key: 'pause', size: 'mini', kind: 'warn', onClick: () => run('task-pause'), disabled: isActing }, '暂停'))
      }
      if (['developing', 'revising', 'reviewing'].includes(t.state)) {
        buttons.push(h(Btn, { key: 'pause', size: 'mini', kind: 'warn', onClick: () => run('task-pause'), disabled: isActing || t.pauseRequested || t.cancelRequested }, t.pauseRequested ? '将在回合后暂停…' : '本回合后暂停'))
      }
      if (t.state === 'paused') {
        buttons.push(h(Btn, { key: 'resume', size: 'mini', kind: 'primary', onClick: () => run('task-resume', { note }), disabled: isActing }, '继续'))
      }
      if (t.state === 'on_hold') {
        buttons.push(h(Btn, { key: 'resume', size: 'mini', kind: 'primary', onClick: () => run('task-resume', { note }), disabled: isActing }, '答复并继续'))
      }
      if (t.state === 'blocked') {
        buttons.push(h(Btn, { key: 'retry', size: 'mini', kind: 'primary', onClick: () => run('task-retry', { note }), disabled: isActing }, '人工重试'))
      }
      if (t.state === 'delivery_unknown') {
        if (confirmRequeue === t.id) {
          buttons.push(h(Btn, { key: 'confirm', size: 'mini', kind: 'danger', onClick: () => { setConfirmRequeue(null); run('task-requeue-unknown', { note }) }, disabled: isActing }, '确认未执行，重新入队'))
          buttons.push(h(Btn, { key: 'abort', size: 'mini', kind: 'ghost', onClick: () => setConfirmRequeue(null), disabled: isActing }, '返回'))
        } else {
          buttons.push(h(Btn, { key: 'unknown', size: 'mini', kind: 'danger', onClick: () => setConfirmRequeue(t.id), disabled: isActing }, '核查后处理…'))
        }
      }
      if (!['completed', 'cancelled'].includes(t.state)) {
        buttons.push(h(Btn, { key: 'cancel', size: 'mini', kind: 'danger', onClick: () => run('task-cancel'), disabled: isActing || t.cancelRequested }, t.cancelRequested ? '将在回合后取消…' : (t.lease ? '本回合后取消' : '取消')))
      }
      if (!t.archived && ['completed', 'cancelled'].includes(t.state)) {
        buttons.push(h(Btn, { key: 'archive', size: 'mini', kind: 'ghost', onClick: () => run('task-archive'), disabled: isActing }, '归档'))
      }
      const showNote = ['paused', 'blocked', 'on_hold', 'delivery_unknown'].includes(t.state)
      const latestReview = t.reviews && t.reviews.length ? t.reviews[t.reviews.length - 1] : null
      const phase = t.state === 'queued' ? '排队' : (t.stageText || '执行')
      const delivery = t.delivery && typeof t.delivery === 'object' ? t.delivery : null
      const deliveryNo = delivery ? (delivery.number != null ? delivery.number : delivery.round) : null
      const deliveryType = delivery ? (OUTPUT_TYPE_LABEL[delivery.outputType] || delivery.outputType || '交付') : ''
      const deliveryProducer = delivery ? (delivery.producerRoleName || (delivery.producerSessionId ? '会话 ' + shortId(delivery.producerSessionId) : '')) : ''
      const deliveries = Array.isArray(t.deliveries) ? t.deliveries : []
      const drifted = !!(t.deliveryStale || t.deliveryDrift)
      const driftText = '⚠ ' + (t.deliveryStale ? '交付已漂移作废' : '交付已漂移') + (typeof t.deliveryDrift === 'string' && t.deliveryDrift ? '：' + t.deliveryDrift : '')
      const deliverySummary = delivery && delivery.summary != null ? prettyText(delivery.summary) : ''
      const hasNewCounts = t.deliveryCount != null || t.revisionCount != null
      const metaText = hasNewCounts
        ? phase + ' · 交付 ' + (t.deliveryCount != null ? t.deliveryCount : (t.round != null ? t.round : '—')) + ' 次 · 整改 ' + (t.revisionCount != null ? t.revisionCount : 0) + '/' + (t.maxRounds != null ? t.maxRounds : '—')
        : phase + ' · ' + t.round + '/' + t.maxRounds + ' 轮'
      const showMeta = ['queued', 'developing', 'revising', 'reviewing', 'review_ready', 'fix_ready', 'retry_wait', 'paused'].includes(t.state)
        || t.waitingReason || t.retryCount > 0 || t.holdReason || t.unknownReason || t.failureReason || drifted
        || t.deliveryCount != null || t.revisionCount != null || !!delivery
      return h('div', { className: 'ac2-card', style: { borderLeftColor: color } },
        h('div', { className: 'ac2-row' },
          h('span', { className: 'ac2-muted', style: { fontVariantNumeric: 'tabular-nums' } }, '#' + t.seq),
          h('span', { className: 'ac2-task-title' }, t.title),
          h('span', { className: 'ac2-chip', style: { color, borderColor: mix(color, 33), background: mix(color, 9) } }, t.archived ? '已归档' : t.stateLabel),
          t.priority !== 'normal' ? h('span', { className: 'ac2-chip', style: { color: PRIORITY_COLOR[t.priority] } }, PRIORITY_LABEL[t.priority] || t.priority) : null,
          t.teamName ? h('span', { className: 'ac2-chip', title: '所属团队', style: { color: C.purple, borderColor: mix(C.purple, 33), background: mix(C.purple, 8) } }, '团队：' + t.teamName) : null,
          t.deliveryStale ? h('span', { className: 'ac2-chip', style: { color: C.red, borderColor: mix(C.red, 33), background: mix(C.red, 9) } }, '已漂移作废') : null,
        ),
        showMeta ? h('div', { className: 'ac2-row ac2-muted' },
          h('span', null, metaText),
          t.retryCount > 0 ? h('span', null, '重试 ' + t.retryCount + '/' + t.maxAutoRetries) : null,
          t.retryAt && t.state === 'retry_wait' ? h('span', { style: { color: C.orange } }, '重试 ' + timeText(t.retryAt)) : null,
          t.waitingReason ? h('span', { style: { color: C.orange } }, prettyText(t.waitingReason)) : null,
        ) : null,
        delivery ? h('div', { className: 'ac2-row ac2-muted ac2-delivery-line' },
          h('span', { className: 'ac2-chip', style: { color: C.blue, borderColor: mix(C.blue, 27) } }, '交付 #' + (deliveryNo != null ? deliveryNo : '—') + ' · ' + deliveryType),
          deliverySummary ? h('span', { style: { color: C.muted, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }, title: deliverySummary }, deliverySummary) : null,
          delivery.digest ? h('span', { className: 'ac2-mono', title: String(delivery.digest) }, 'digest ' + short(delivery.digest, 10)) : null,
          deliveryProducer ? h('span', null, '产出：' + deliveryProducer) : null,
        ) : null,
        deliveries.length ? h('div', { className: 'ac2-muted' }, '交付链 ' + deliveries.length + ' 项（展开详情查看）') : null,
        drifted ? h('div', { className: 'ac2-warn-text' }, driftText) : null,
        t.holdReason ? h('div', { className: 'ac2-warn-text' }, '挂起原因：' + prettyText(t.holdReason)) : null,
        t.unknownReason ? h('div', { className: 'ac2-warn-text' }, '未知原因：' + prettyText(t.unknownReason)) : null,
        t.failureReason ? h('div', { className: 'ac2-danger-text' }, '失败原因：' + prettyText(t.failureReason)) : null,
        t.feedback ? h('div', { className: 'ac2-note' }, (t.state === 'fix_ready' ? '上次审核意见：' : '审核反馈：') + t.feedback) : null,
        t.lastError && ['blocked', 'delivery_unknown'].includes(t.state) ? h('div', { className: 'ac2-danger-text' }, '⚠ ' + t.lastError) : null,
        t.blockedReason ? h('div', { className: 'ac2-warn-text' }, '阻塞：' + prettyText(t.blockedReason)) : null,
        t.state === 'delivery_unknown' ? h('div', { className: 'ac2-warn-text' }, '派发结果未知：消息可能已送达并执行。请先到角色会话核查；只有确认未执行时才可重新入队。') : null,
        t.lease?.submitted ? h('div', { className: 'ac2-muted' }, '本回合已提交 ' + t.lease.submitted.kind + '，等待回合结束后推进…') : null,
        showNote ? h('input', { className: 'ac2-input', value: note, placeholder: '人工备注/答复（可选；HOLD 时填写答复）', onChange: (e) => setNote(e.target.value), disabled: isActing }) : null,
        buttons.length ? h('div', { className: 'ac2-row' }, buttons) : null,
        h('details', { className: 'ac2-details' },
          h('summary', null, '详情' + (delivery ? ' · 第 ' + (deliveryNo != null ? deliveryNo : '—') + ' 次交付' : '')),
          h('div', { className: 'ac2-row ac2-muted' },
            h('span', null, 'ID ' + t.id),
            h('span', null, '创建 ' + timeText(t.createdAt)),
            t.updatedAt ? h('span', null, '更新 ' + timeText(t.updatedAt)) : null,
          ),
          h('div', { className: 'ac2-row ac2-muted' },
            (t.dependsOn || []).length ? h('span', null, '依赖：' + depsText(t, tasks)) : h('span', null, '无依赖'),
            (t.writeScopes || []).length ? h('span', null, '写入范围：' + t.writeScopes.join(', ')) : h('span', null, '写入范围：未指定'),
          ),
          h('div', { className: 'ac2-muted', style: { marginTop: 4 } }, '任务原文'),
          h('pre', { className: 'ac2-pre' }, t.prompt),
          t.feedback ? h('div', null, h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '审核反馈'), h('pre', { className: 'ac2-pre' }, t.feedback)) : null,
          t.humanNote ? h('div', null, h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '人工备注/答复'), h('pre', { className: 'ac2-pre' }, t.humanNote)) : null,
          delivery ? h('div', null,
            h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '交付证据'),
            h(DeliveryView, { delivery }),
          ) : null,
          h(DeliveryChain, { deliveries }),
          t.reviews && t.reviews.length ? h('div', null,
            h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '审核记录'),
            ...t.reviews.slice(-5).map((r, i) => h('pre', { key: i, className: 'ac2-pre' }, '第 ' + r.round + ' 轮 ' + r.verdict + ' · ' + timeText(r.at) + '\n' + r.summary + (r.findings ? '\n\n' + r.findings : ''))),
          ) : null,
          t.flowText ? h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '流程：' + t.flowText) : null,
          t.lease ? h('div', { className: 'ac2-muted', style: { marginTop: 6 } }, '当前租约：' + (t.lease.roleName || t.lease.role) + ' / ' + t.lease.purpose + ' · 会话 ' + shortId(t.lease.sessionId) + ' · 回合 ' + (t.lease.claimedTurn ?? '等待开始') + ' · 发送状态 ' + t.lease.sendState) : null,
        ),
      )
    }

    function RoleManager({ view, act, busy }) {
      const roles = Object.values(view?.roles || {})
      const [edits, setEdits] = useState({})
      const [editingId, setEditingId] = useState(null)
      const [newRole, setNewRole] = useState({ name: '', description: '' })
      const [formError, setFormError] = useState('')
      const [confirmRoleId, setConfirmRoleId] = useState(null)
      const disabled = !!busy
      const valueOf = (role, key) => (edits[role.id] && edits[role.id][key] !== undefined ? edits[role.id][key] : (role[key] || ''))
      const setField = (role, key, value) => setEdits((old) => ({ ...old, [role.id]: { ...(old[role.id] || {}), [key]: value } }))
      const beginEdit = (role) => {
        setFormError('')
        setConfirmRoleId(null)
        setEditingId(role.id)
        setEdits((old) => ({ ...old, [role.id]: { name: trRoleName(role.name), description: trRoleDesc(role.description || '') } }))
      }
      const cancelEdit = () => { setEditingId(null); setFormError('') }
      const saveRole = async (role) => {
        setFormError('')
        const name = valueOf(role, 'name').trim()
        const description = valueOf(role, 'description').trim()
        if (!name) { setFormError('岗位名称不能为空'); return }
        const ok = await act('role-update', { roleId: role.id, name, description }, {
          onError: (e) => setFormError(e && e.message ? e.message : String(e)),
        })
        if (ok) {
          setFormError('')
          setEditingId(null)
          setEdits((old) => { const next = { ...old }; delete next[role.id]; return next })
        }
      }
      const addRole = async () => {
        setFormError('')
        const name = newRole.name.trim()
        if (!name) return
        const ok = await act('role-add', { name, description: newRole.description.trim() }, {
          onError: (e) => setFormError(e && e.message ? e.message : String(e)),
        })
        if (ok) {
          setFormError('')
          setNewRole({ name: '', description: '' })
        }
      }
      return h('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
        h('div', { className: 'ac2-muted' }, '岗位只描述「这个岗位是干什么的」，不绑定会话或人数；组队时才决定每个岗位需要几个人。'),
        formError ? h('div', { className: 'ac2-banner err' }, '⚠ ' + formError) : null,
        roles.length === 0 ? h('div', { className: 'ac2-muted' }, '还没有岗位，先添加一个。') : null,
        roles.map((role) => {
          const editing = editingId === role.id
          const deletable = role.id !== 'developer' && role.id !== 'reviewer'
          return h('div', { key: role.id, className: 'ac2-card', style: { padding: '9px 10px', gap: 7 } },
            h('div', { className: 'ac2-row' },
              h('span', { style: { flex: 1, minWidth: 0, fontWeight: 650, color: C.text, fontSize: 14, wordBreak: 'break-word' } }, role.name),
              deletable ? (confirmRoleId === role.id
                ? h(React.Fragment, null,
                  h(Btn, { size: 'mini', kind: 'danger', disabled, onClick: async () => { setFormError(''); const ok = await act('role-remove', { roleId: role.id }); if (ok) setConfirmRoleId(null) } }, '确认删除'),
                  h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: () => setConfirmRoleId(null) }, '取消'),
                )
                : h(Btn, { size: 'mini', kind: 'ghost', disabled, title: '删除岗位（仍被团队或任务引用时不可删除）', onClick: () => { setConfirmRoleId(role.id); setEditingId(null) } }, '删除')) : null,
            ),
            editing ? h(React.Fragment, null,
              h('input', {
                className: 'ac2-input', 'aria-label': '岗位名称', placeholder: '岗位名称',
                value: valueOf(role, 'name'), onChange: (e) => setField(role, 'name', e.target.value),
              }),
              h('textarea', {
                className: 'ac2-textarea', rows: 4, 'aria-label': '岗位职责描述', style: { minHeight: 86 },
                placeholder: '这个岗位负责什么、产出什么、如何协作与验收',
                value: valueOf(role, 'description'), onChange: (e) => setField(role, 'description', e.target.value),
              }),
              h('div', { className: 'ac2-row' },
                h(Btn, { size: 'mini', kind: 'primary', disabled, onClick: () => saveRole(role) }, busy === 'role-update' ? '保存中…' : '保存'),
                h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: cancelEdit }, '取消'),
              ),
            ) : h(React.Fragment, null,
              h('div', { className: 'ac2-muted', style: { whiteSpace: 'pre-wrap', wordBreak: 'break-word' } }, role.description || '（尚未填写岗位职责）'),
              h(Btn, { size: 'mini', kind: 'ghost', disabled, onClick: () => beginEdit(role) }, '编辑职责'),
            ),
          )
        }),
        h('details', { className: 'ac2-details' },
          h('summary', null, '添加新岗位'),
          h('div', { style: { display: 'flex', flexDirection: 'column', gap: 7, marginTop: 6 } },
            h('input', {
              className: 'ac2-input', placeholder: '岗位名称，例如 技术负责人 / 数据工程师',
              value: newRole.name, onChange: (e) => setNewRole((old) => ({ ...old, name: e.target.value })),
            }),
            h('textarea', {
              className: 'ac2-textarea', rows: 3, style: { minHeight: 64 }, placeholder: '这个岗位是干什么的：职责、产出、协作与验收',
              value: newRole.description, onChange: (e) => setNewRole((old) => ({ ...old, description: e.target.value })),
            }),
            h('div', { className: 'ac2-row' },
              h(Btn, { kind: 'primary', size: 'mini', disabled: disabled || !newRole.name.trim(), onClick: addRole }, busy === 'role-add' ? '新增中…' : '新增岗位'),
            ),
          ),
        ),
      )
    }

    function Panel({ ctx, id }) {
      const [view, setView] = useState(null)
      const [open, setOpen] = useState(false)
      const [connectError, setConnectError] = useState('')
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')
      const [busy, setBusy] = useState(null)
      const [filter, setFilter] = useState('all')
      const [cfgOpen, setCfgOpen] = useState(true)
      const [teamOpen, setTeamOpen] = useState(true)
      const [cfgDirty, setCfgDirty] = useState(false)
      const [cfg, setCfg] = useState({
        maxRounds: '5', maxAutoRetries: '3', breakerThreshold: '3',
        breakerCooldownSec: '60', maxConcurrent: '1', autoResume: true, testCommand: '',
      })
      const [notes, setNotes] = useState({})
      const [confirmRequeue, setConfirmRequeue] = useState(null)
      const [confirmPurge, setConfirmPurge] = useState(false)
      const [showEvents, setShowEvents] = useState(false)
      const [themeVars, setThemeVars] = useState(null)
      const [lang, setLangState] = useState(I18N.lang)
      const dockRef = useRef(null)
      const viewRef = useRef(null)
      const openRef = useRef(false)
      const aliveRef = useRef(true)
      const invokeSeq = useRef(0)
      const appliedSeq = useRef(0)
      const busyRef = useRef(null)

      useEffect(() => {
        if (!open) return undefined
        const onKey = (e) => { if (e.key === 'Escape') setOpen(false) }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [open])

      useEffect(() => {
        if (!open || !dockRef.current) return
        try {
          const cs = window.getComputedStyle(dockRef.current)
          const names = ['--ac-bg','--ac-surface','--ac-surface-2','--ac-overlay','--ac-border','--ac-border-2','--ac-brand','--ac-text','--ac-muted','--ac-error','--ac-idle','--ac-success','--ac-warn','--ac-purple','--ac-sidebar']
          const vars = {}
          for (const name of names) { const value = cs.getPropertyValue(name).trim(); if (value) vars[name] = value }
          setThemeVars(vars)
        } catch { setThemeVars(null) }
      }, [open, lang, view?.revision])

      const switchLang = () => {
        const next = I18N.lang === 'zh' ? 'en' : 'zh'
        I18N.lang = next
        try { window.localStorage.setItem(LANG_KEY, next) } catch { /* ignore */ }
        setLangState(next)
      }

      async function invoke(q) {
        const ticket = ++invokeSeq.current
        let response
        try {
          response = await fetch('/api/agentcoord2', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ sessionId: id, query: q }),
          })
        } catch (e) {
          throw new Error('无法连接 AgentCoord 后台通道（网络错误）')
        }
        let data = null
        try { data = await response.json() } catch { /* handled below */ }
        if (!data || typeof data !== 'object') {
          throw new Error('无法连接 AgentCoord 后台通道（HTTP ' + response.status + '）')
        }
        if (!response.ok || data.ok === false) {
          const err = new Error(data.message || data.error || ('操作失败（HTTP ' + response.status + '）'))
          err.code = data && data.error
          throw err
        }
        if (typeof data.revision === 'number' && ticket > appliedSeq.current && aliveRef.current) {
          appliedSeq.current = ticket
          viewRef.current = data
          setView(data)
          setConnectError('')
        }
        return data
      }

      async function refresh() {
        try { await invoke({ action: 'view' }) } catch (e) {
          if (aliveRef.current) setConnectError(e.message || String(e))
        }
      }

      async function act(action, extra, opts) {
        if (busyRef.current) return null
        busyRef.current = opts?.taskId || action
        setBusy(busyRef.current)
        setError('')
        setNotice('')
        try {
          const base = viewRef.current
          const q = { action, ...(extra || {}) }
          if (base && typeof base.revision === 'number') q.revision = base.revision
          const data = await invoke(q)
          if (data && data.ok === false) throw new Error(data.message || data.error || '操作失败')
          setNotice('已更新')
          return data
        } catch (e) {
          setError(e.message || String(e))
          if (opts && typeof opts.onError === 'function') { try { opts.onError(e) } catch { /* ignore */ } }
          if (e.code === 'stale') { try { await invoke({ action: 'view' }) } catch { /* refresh loop handles */ } }
          return null
        } finally {
          busyRef.current = null
          setBusy(null)
          refresh()
        }
      }

      useEffect(() => {
        aliveRef.current = true
        let timer = null
        const loop = async () => {
          if (!aliveRef.current) return
          try { await invoke({ action: 'view' }) } catch (e) { if (aliveRef.current) setConnectError(e.message || String(e)) }
          if (aliveRef.current) timer = setTimeout(loop, openRef.current ? 1200 : 3500)
        }
        loop()
        return () => { aliveRef.current = false; if (timer) clearTimeout(timer) }
      }, [])

      useEffect(() => {
        openRef.current = open
        if (open) refresh()
      }, [open])

      useEffect(() => {
        if (!view || cfgDirty) return
        const st = view.settings || {}
        setCfg({
          maxRounds: String(st.maxRounds ?? 5),
          maxAutoRetries: String(st.maxAutoRetries ?? 3),
          breakerThreshold: String(st.breakerThreshold ?? 3),
          breakerCooldownSec: String(Math.round((st.breakerCooldownMs ?? 60000) / 1000)),
          maxConcurrent: String(st.maxConcurrent ?? 1),
          autoResume: st.autoResume !== false,
          testCommand: st.testCommand || '',
        })
      }, [view?.revision, cfgDirty])

      useEffect(() => {
        if (view && view.showDock !== true && open) setOpen(false)
      }, [view?.revision, view?.showDock, open])

      const updateCfg = (patch) => { setCfgDirty(true); setCfg((old) => ({ ...old, ...patch })) }
      const saveCfg = async () => {
        const ok = await act('setup', {
          settings: {
            maxRounds: Number(cfg.maxRounds), maxAutoRetries: Number(cfg.maxAutoRetries),
            breakerThreshold: Number(cfg.breakerThreshold), breakerCooldownMs: Math.round(Number(cfg.breakerCooldownSec) * 1000),
            maxConcurrent: Number(cfg.maxConcurrent), autoResume: !!cfg.autoResume, testCommand: cfg.testCommand || '',
          },
        })
        if (ok) setCfgDirty(false)
      }

      const v = view
      const roles = v?.roles || {}
      const roleList = Object.values(roles)
      const tasks = v ? [...(v.tasks || [])].sort((a, b) => (STATE_RANK[a.state] ?? 20) - (STATE_RANK[b.state] ?? 20) || a.seq - b.seq) : []
      const activeTasks = tasks.filter((t) => !t.archived)
      const filtered = filter === 'archived'
        ? tasks.filter((t) => !!t.archived)
        : activeTasks.filter((t) => filter === 'all' ? true : STATE_GROUP[t.state] === filter)
      const counts = v?.counts || { total: 0, active: 0, waiting: 0, attention: 0, completed: 0, archived: 0 }
      const teams = Array.isArray(v?.teams) ? v.teams : []
      const connected = !!v
      const showDock = !!(v && v.ok !== false && v.showDock === true)
      if (!showDock) return null
      const dockSummary = !connected
        ? (connectError ? '连接失败' : '正在连接…')
        : ('进行 ' + (counts.active + counts.waiting) + ' · 完成 ' + counts.completed + (counts.attention ? ' · 待处理 ' + counts.attention : ''))

      const dock = h('div', { ref: dockRef, className: 'ac2-dock', title: connectError || undefined },
        h('span', { className: 'ac2-dot', style: { background: connectError ? C.red : connected ? C.green : C.gray } }),
        h('b', { className: 'ac2-ver' }, 'v3.2'),
        h('span', { className: 'ac2-alert' }, v?.breaker?.open || v?.breaker?.probing ? '⚠ ' + v.breaker.statusLabel : ''),
        h('span', { className: 'ac2-sum' }, dockSummary),
        h('button', { type: 'button', className: 'ac2-dock-btn', title: open ? L('收起任务台', 'Close task console') : L('打开任务台', 'Open task console'), onClick: () => setOpen((x) => !x) }, 'AgentCoord'),
      )

      if (!open) return h(React.Fragment, null, h('style', null, CSS), dock)
      const drawer = h('div', { className: 'ac2-drawer', role: 'dialog', 'aria-label': L('AgentCoord 任务台', 'AgentCoord Task Console'), style: themeVars || undefined },
          h('div', { className: 'ac2-head' },
            h('span', { className: 'ac2-title' }, 'AgentCoord'),
            h('span', { className: 'ac2-chip' }, 'v3.2'),
            h(Btn, { size: 'mini', kind: 'ghost', title: L('切换为英文', 'Switch to Chinese'), onClick: switchLang }, lang === 'en' ? '中文' : 'English'),
            h(Btn, { size: 'mini', kind: 'ghost', onClick: () => setOpen(false) }, '关闭'),
          ),
          h('div', { className: 'ac2-body' },
            connectError ? h('div', { className: 'ac2-banner err' }, '⚠ 与 AgentCoord 的连接异常：' + connectError) : null,
            error ? h('div', { className: 'ac2-banner err' }, '⚠ ' + error, h(Btn, { size: 'mini', kind: 'ghost', onClick: () => setError('') }, '知道了')) : null,
            notice ? h('div', { className: 'ac2-banner ok' }, '✓ ' + trUi(notice)) : null,
            !v ? h('div', { className: 'ac2-empty' }, connectError ? '等待连接恢复…' : '正在读取 AgentCoord 状态…') : (v.ok === false
              ? h('div', { className: 'ac2-banner err' }, '⚠ ' + (v.message || v.error || '状态不可用'))
              : h(React.Fragment, null,
                counts.total ? h('div', { className: 'ac2-row' },
                  h('span', { className: 'ac2-chip', style: { color: C.blue } }, '进行 ' + (counts.active + counts.waiting)),
                  h('span', { className: 'ac2-chip', style: { color: counts.attention ? C.orange : C.muted } }, '待处理 ' + counts.attention),
                  h('span', { className: 'ac2-chip', style: { color: C.green } }, '完成 ' + counts.completed),
                ) : null,
                (v.breaker?.open || v.breaker?.probing || v.breaker?.failures > 0) ? h('div', { className: 'ac2-banner' },
                  '熔断：' + v.breaker.statusLabel + '（连续失败 ' + v.breaker.failures + '/' + v.breaker.threshold + '）',
                  h(Btn, { size: 'mini', kind: 'warn', onClick: () => act('breaker-reset'), disabled: !!busy }, '重置'),
                ) : null,

                h(LocksBar, { locks: v.locks }),

                h(Section, { title: '岗位设置', open: cfgOpen, onToggle: (e) => setCfgOpen(e.currentTarget.open), extra: roleList.length ? roleList.length + ' 个岗位' : '未配置' },
                  h(RoleManager, { view: v, act, busy }),
                  h('details', { className: 'ac2-details' },
                    h('summary', null, '高级设置'),
                    h('div', { className: 'ac2-section-body', style: { padding: '8px 0 0', borderTop: 'none' } },
                      h('div', { className: 'ac2-grid3' },
                        h(Field, { label: '最大修改轮数（1-20）' }, h('input', { className: 'ac2-input', type: 'number', min: 1, max: 20, value: cfg.maxRounds, onChange: (e) => updateCfg({ maxRounds: e.target.value }) })),
                        h(Field, { label: '自动重试上限（0-10）' }, h('input', { className: 'ac2-input', type: 'number', min: 0, max: 10, value: cfg.maxAutoRetries, onChange: (e) => updateCfg({ maxAutoRetries: e.target.value }) })),
                        h(Field, { label: '熔断阈值' }, h('input', { className: 'ac2-input', type: 'number', min: 1, max: 10, value: cfg.breakerThreshold, onChange: (e) => updateCfg({ breakerThreshold: e.target.value }) })),
                        h(Field, { label: '熔断冷却（秒，5-3600）' }, h('input', { className: 'ac2-input', type: 'number', min: 5, max: 3600, value: cfg.breakerCooldownSec, onChange: (e) => updateCfg({ breakerCooldownSec: e.target.value }) })),
                        h(Field, { label: '最大并发（1-32）' }, h('input', { className: 'ac2-input', type: 'number', min: 1, max: 32, value: cfg.maxConcurrent, onChange: (e) => updateCfg({ maxConcurrent: e.target.value }) })),
                      ),
                      h(Field, { label: '启动恢复' },
                        h('label', { style: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, color: C.muted, paddingTop: 4 } },
                          h('input', { type: 'checkbox', checked: !!cfg.autoResume, onChange: (e) => updateCfg({ autoResume: e.target.checked }) }),
                          '自动恢复可安全重放的任务',
                        ),
                      ),
                      h(Field, { label: '测试命令（可选）' },
                        h('input', { className: 'ac2-input', value: cfg.testCommand, placeholder: '例如：npm test', onChange: (e) => updateCfg({ testCommand: e.target.value }) }),
                      ),
                      h('div', { className: 'ac2-muted' }, '并发 >1 时，无写入范围或范围重叠的任务不会同时执行。'),
                    ),
                  ),
                  h('div', { className: 'ac2-row' },
                    h(Btn, { kind: 'primary', onClick: saveCfg, disabled: !!busy || !cfgDirty }, busy === 'setup' ? '保存中…' : (cfgDirty ? '保存设置 *' : '保存设置')),
                    cfgDirty ? h(Btn, { kind: 'ghost', onClick: () => { setCfgDirty(false); setError('') } }, '还原') : null,
                  ),
                ),

                h(Section, { title: '组队', open: teamOpen, onToggle: (e) => setTeamOpen(e.currentTarget.open), extra: teams.length ? teams.length + ' 个团队' : '暂无团队' },
                  h(TeamBuilder, { view: v, act, busy }),
                  h(TeamList, { teams, roles, act, busy }),
                ),

                h('div', { className: 'ac2-tabs' }, ...FILTERS.map(([key, label]) => {
                  const n = key === 'all' ? activeTasks.length : key === 'active' ? counts.active + counts.waiting : key === 'attention' ? counts.attention : key === 'archived' ? (counts.archived || 0) : null
                  return h('button', { key, type: 'button', className: 'ac2-tab' + (filter === key ? ' on' : ''), onClick: () => setFilter(key) }, label + (n ? ' ' + n : ''))
                })),
                filter === 'archived' ? h('div', { className: 'ac2-row' },
                  h('span', { className: 'ac2-muted' }, (counts.archived || 0) + ' 项已归档'),
                  h(Btn, { kind: 'danger', size: 'mini', disabled: !!busy || !(counts.archived > 0), onClick: async () => {
                    if (!confirmPurge) { setConfirmPurge(true); return }
                    const ok = await act('task-purge-archived')
                    setConfirmPurge(false)
                    if (ok) setFilter('all')
                  } }, confirmPurge ? '确认清理（不可恢复）' : '清理归档'),
                  confirmPurge ? h(Btn, { kind: 'ghost', size: 'mini', disabled: !!busy, onClick: () => setConfirmPurge(false) }, '取消') : null,
                ) : null,
                filtered.length === 0
                  ? h('div', { className: 'ac2-empty' }, activeTasks.length === 0 ? '还没有任务。在上方「组队」里组建团队并启动任务。' : '这个筛选下没有任务')
                  : filtered.map((t) => h(TaskCard, {
                    key: t.id, t, tasks, act, busy, view: v, notes, setNotes, confirmRequeue, setConfirmRequeue,
                  })),

                h('details', { className: 'ac2-section', open: showEvents, onToggle: (e) => setShowEvents(e.currentTarget.open) },
                  h('summary', null, '最近事件', h('span', { className: 'ac2-muted', style: { fontWeight: 400, marginLeft: 4 } }, (v.events || []).length + ' 条')),
                  h('div', { className: 'ac2-section-body' },
                    (v.events || []).length === 0 ? h('div', { className: 'ac2-muted' }, '暂无事件') : h('div', { className: 'ac2-events' },
                      ...(v.events || []).map((e, i) => h('div', { key: i, className: 'ac2-event' },
                        h('span', { className: 'ac2-t' }, timeText(e.time)),
                        h('span', { style: { color: C.muted, minWidth: 54 } }, e.label || e.kind),
                        h('span', { style: { flex: 1, wordBreak: 'break-word' } }, e.message),
                      )),
                    ),
                  ),
                ),

              )),
          ),
          v?.lastHostError ? h('div', { className: 'ac2-foot', style: { color: C.red } }, '宿主错误：' + short(v.lastHostError, 120)) : null,
      )
      return h(React.Fragment, null, h('style', null, CSS), dock, createPortal ? createPortal(drawer, document.body) : drawer)
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.composer.dock', () =>
          ctx.slots.register({ name: 'conversation.composer.dock', id: 'agentcoord', order: 5 }, ({ sessionId }) => h(Panel, { key: sessionId, ctx, id: sessionId }))
        )
      },
    }
  },
})
