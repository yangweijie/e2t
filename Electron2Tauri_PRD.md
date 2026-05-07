# PRD: Electron → Tauri 迁移工具（E2T Converter）

**Status**: Draft  
**Author**: Alex (Product Manager)  
**Last Updated**: 2026-05-02  
**Version**: 1.0  
**Stakeholders**: Engineering Lead, Design Lead, Developer Advocacy, Community

---

## 1. Problem Statement（问题陈述）

数以万计的桌面应用基于 Electron 构建——从 VS Code 到 Slack，从 Notion 到 Discord。Electron 极大降低了跨平台桌面开发的门槛，但它带来了三个系统性代价：

1. **资源膨胀**：最小 Electron 应用安装包 100MB+，运行时内存 200MB+，用户磁盘占用 300MB+
2. **性能瓶颈**：Chromium 内核的冷启动耗时 2–5 秒，低端设备体验尤为糟糕
3. **安全攻击面**：完整 Chromium + Node.js 运行时，CVE 数量多、更新频次高

Tauri 用 Rust + 系统 WebView 的架构解决了这些问题（安装包 5–15MB，启动 0.3–1s，内存减半），但迁移成本极高——手动迁移一个中型 Electron 应用需要 2–4 周的工程投入，且没有系统化的迁移路径和验证手段。

**核心痛点**：想从 Electron 迁移到 Tauri 的团队，面临"知道该做但做不起"的困境。迁移的 ROI 不清晰，技术风险不可控，缺乏自动化工具降低迁移成本。

**Evidence（证据）**:
- **开发者呼声**：GitHub 上 "migrate electron to tauri" 相关 issue/discussion 超过 2000+，Stack Overflow 相关问题持续增长
- **Tauri 采用趋势**：Tauri GitHub Stars 85K+，npm 周下载量 50K+，年增长率 120%+
- **Electron 痛点信号**：Electron 仓库中 "performance" / "memory" / "bundle size" 标签的 issue 持续高企
- **竞品空白**：市场上不存在成熟的 Electron → Tauri 自动化迁移工具，仅有零散的博客教程和手动迁移指南

---

## 2. Goals & Success Metrics（目标与成功指标）

| Goal（目标） | Metric（指标） | Current Baseline（当前基线） | Target（目标值） | Measurement Window（度量窗口） |
|------|--------|-----------------|--------|--------------------|
| 降低迁移门槛 | 完成迁移所需的工程人天 | 手动迁移 10–20 人天 | 自动化迁移 ≤ 5 人天 | 上线后 90 天 |
| 提高迁移成功率 | 使用工具成功完成迁移的项目比例 | N/A（无工具） | ≥ 70% 的项目可完成核心功能迁移 | 上线后 180 天 |
| 迁移质量保证 | 迁移后应用的功能覆盖率 | N/A | ≥ 90% 的原功能正常运行 | 每次迁移完成时 |
| 工具采用 | 月活用户（MAU） | 0 | 500 MAU | 上线后 90 天 |
| 开发者满意度 | NPS | N/A | ≥ 40 | 上线后 180 天 |

---

## 3. Non-Goals（不做的事）

- **不做"一键迁移"承诺**：Electron 和 Tauri 的架构差异决定 100% 自动化不现实，工具定位是"大幅降低迁移成本"，而非"零人工介入"
- **V1 不支持 Electron 18 以下版本**：老版本 Electron API 差异过大，ROI 不支持
- **V1 不做原生 Node.js 模块（native addon）的自动转换**：C/C++ addon 需要重写为 Rust，无法自动转换
- **不做 Tauri → Electron 反向迁移**：需求极低，不值得投入
- **不做 IDE 集成插件**（VS Code 扩展等）：V2 考虑，V1 专注 CLI + Web Dashboard
- **不做迁移后的持续同步**：工具做一次性迁移，不做 Electron 和 Tauri 版本的双向同步维护

---

## 4. User Personas & Stories（用户画像与故事）

### Primary Persona: 独立开发者 / 小团队技术负责人

**画像**：独立开发者或 3–5 人团队的技术 Lead，维护一个 Electron 桌面应用（代码量 5–20 万行），用户量 1K–100K。对 Tauri 有兴趣但迁移成本是核心阻碍。时间紧，资源少，需要可预期的迁移路径。

---

### Story 1: 迁移可行性评估

**作为** 独立开发者，**我想要** 一份自动生成的迁移可行性报告，**以便** 在投入工程资源前知道迁移的工作量和风险。

**Acceptance Criteria（验收标准）**:
- [ ] Given 一个 Electron 项目目录，when 运行 `e2t analyze ./my-electron-app`，then 在 5 分钟内生成一份 Markdown/HTML 格式的迁移分析报告
- [ ] 报告包含：项目概览（代码量、依赖数、Electron API 使用清单）、迁移难度评分（Easy/Medium/Hard/Impossible）、逐模块的迁移影响评估
- [ ] 报告标注每个 Electron API 在 Tauri 中的对应关系（有替代/需改写/无替代）
- [ ] Given 项目使用了 `native addon`，when 分析完成，then 报告明确标注"需人工处理"并给出建议路径
- [ ] Performance: 10 万行代码的项目，分析时间 ≤ 5 分钟

---

### Story 2: 自动化代码转换

**作为** 技术负责人，**我想要** 工具自动将 Electron 代码转换为 Tauri 等价代码，**以便** 最小化手动改写的工作量。

**Acceptance Criteria（验收标准）**:
- [ ] Given 一个通过可行性分析的项目，when 运行 `e2t convert ./my-electron-app`，then 自动生成 Tauri 项目结构（`src-tauri/` 目录、`Cargo.toml`、`tauri.conf.json`）
- [ ] IPC 通信层自动转换：Electron `ipcMain` / `ipcRenderer` → Tauri `#[tauri::command]` + `invoke()`
- [ ] Electron 常用模块自动替换：`electron-store` → `tauri-plugin-store`，`electron-log` → Rust `log`，`electron-updater` → `tauri-plugin-updater`
- [ ] 窗口管理 API 转换：`BrowserWindow` → Tauri `Window` 配置
- [ ] 系统集成 API 转换：Tray、Notification、Dialog、Shell
- [ ] Given 转换完成，when 查看 diff 报告，then 每个文件的变更都有清晰标注（自动转换/需人工/无法转换）
- [ ] 转换前自动创建 Git 备份分支 `e2t-backup-<timestamp>`

---

### Story 3: 迁移结果验证

**作为** 开发者，**我想要** 迁移后的验证辅助，**以便** 快速发现迁移引入的回归问题。

**Acceptance Criteria（验收标准）**:
- [ ] Given 转换完成的 Tauri 项目，when 运行 `e2t verify ./my-tauri-app`，then 自动检查：编译是否通过、Tauri 命令注册是否完整、权限配置是否匹配
- [ ] 生成一份"迁移保真度报告"：自动转换覆盖率（%）、需人工处理项清单、风险评估
- [ ] Given 原项目有 E2E 测试（如 Playwright/Spectron），when 运行验证，then 提供测试适配指南（Spectron → Tauri WebDriver / Playwright）
- [ ] 对比迁移前后的关键指标：安装包大小、启动时间（冷/热）、内存占用

---

### Story 4: 依赖替换指引

**作为** 开发者，**我想要** 清晰的 Electron 依赖 → Tauri 对应替换方案，**以便** 快速处理无法自动转换的依赖。

**Acceptance Criteria（验收标准）**:
- [ ] Given 项目的 `package.json`，when 分析完成，then 输出依赖替换对照表，每项标注：可直接替换/需改写/无对应方案
- [ ] 提供 `e2t deps` 命令，交互式引导用户逐个处理需要人工适配的依赖
- [ ] 内置常见 Electron 插件的替换方案库（覆盖 Top 30 常用插件）
- [ ] Given 某依赖无 Tauri 对应方案，when 输出指引，then 提供社区方案链接或自行实现建议

---

### Story 5: 渐进式迁移

**作为** 技术负责人，**我想要** 按模块渐进式迁移而非全量转换，**以便** 控制风险、分阶段验证。

**Acceptance Criteria（验收标准）**:
- [ ] Given 一个大型 Electron 项目，when 运行 `e2t convert --module=tray,notification`，then 只转换指定模块的代码，其余保持不变
- [ ] 支持多次增量转换：第一次转换 IPC 层，第二次转换 Tray，第三次转换 Updater
- [ ] 每次增量转换后可独立验证，不依赖后续转换步骤
- [ ] Given 渐进式迁移中途，when 用户想暂停，then 当前状态完整保存，下次可从断点继续

---

### Story 6: Web Dashboard 可视化

**作为** 技术负责人，**我想要** 一个 Web 界面查看迁移分析报告和 diff 对比，**以便** 更直观地理解迁移影响和决策。

**Acceptance Criteria（验收标准）**:
- [ ] Given CLI 分析完成，when 打开 Dashboard，then 可视化展示：项目架构图、迁移热力图（按文件标注难度）、依赖替换矩阵
- [ ] 支持逐文件查看 diff（类似 GitHub PR diff 视图）
- [ ] 支持在 Dashboard 中标记文件为"已审查/待处理/需讨论"
- [ ] Dashboard 数据与 CLI 同步，CLI 操作结果实时反映到 Dashboard

---

## 5. Solution Overview（方案概述）

E2T Converter 是一个**三阶段**的 Electron → Tauri 迁移工具，核心设计哲学是"**先评估再动手，自动为主人工为辅，渐进式可回退**"。

### 阶段一：Analyze（分析评估）

扫描 Electron 项目的完整代码结构，解析 AST，识别所有 Electron API 调用点，评估每个模块的迁移难度，输出一份详细的迁移可行性报告。报告包括：
- 项目架构概览（主进程 / 渲染进程 / Preload 分层识别）
- Electron API 使用清单（按频率排序，标注 Tauri 对应关系）
- 依赖分析（npm 包 → Tauri 插件映射表）
- 迁移难度评分和预估工作量
- 风险项清单（native addon、自定义 protocol、深度 Electron 运行时修改等）

### 阶段二：Convert（代码转换）

基于分析结果，执行自动化代码转换：
1. **项目结构生成**：创建 Tauri 标准项目结构（`src-tauri/`、`Cargo.toml`、`tauri.conf.json`）
2. **IPC 层转换**：Electron `ipcMain.handle` / `ipcRenderer.invoke` → Tauri `#[tauri::command]` + `invoke()`
3. **API 映射转换**：Electron API → Tauri API 的 AST 级别代码改写
4. **依赖替换**：Electron 插件 → Tauri 插件的 package.json 和代码替换
5. **配置迁移**：Electron `BrowserWindow` 选项 → Tauri `tauri.conf.json` 窗口配置
6. **前端适配**：移除 Electron 特定的 preload 注入，替换为 Tauri API 导入

转换策略：**生成新代码而非原地修改**——Tauri 项目与原 Electron 项目并行存在，方便对比和回退。

### 阶段三：Verify（验证辅助）

转换完成后的验证支持：
1. **编译验证**：尝试 `cargo build` + `tauri build`，捕获编译错误并关联到转换步骤
2. **功能覆盖率检查**：对比原 Electron API 调用点与 Tauri 实现，标注覆盖/缺失
3. **性能基准对比**：测量迁移前后的安装包大小、启动时间、内存占用
4. **迁移保真度报告**：自动转换覆盖率、人工待处理项清单、风险评估

### 架构概览

```
┌─────────────────────────────────────────────────────────┐
│                    E2T Converter                         │
├─────────────┬──────────────────┬────────────────────────┤
│   Analyze   │     Convert      │       Verify           │
│             │                  │                        │
│ ┌─────────┐ │ ┌──────────────┐ │ ┌────────────────────┐ │
│ │ AST     │ │ │ Code         │ │ │ Build Check        │ │
│ │ Parser  │ │ │ Transformer  │ │ │ Coverage Analyzer  │ │
│ └─────────┘ │ └──────────────┘ │ └────────────────────┘ │
│ ┌─────────┐ │ ┌──────────────┐ │ ┌────────────────────┐ │
│ │ API     │ │ │ Dep          │ │ │ Perf Benchmark     │ │
│ │ Mapper  │ │ │ Replacer     │ │ │ Fidelity Reporter  │ │
│ └─────────┘ │ └──────────────┘ │ └────────────────────┘ │
│ ┌─────────┐ │ ┌──────────────┐ │                        │
│ │ Risk    │ │ │ Structure    │ │                        │
│ │ Assessor│ │ │ Generator    │ │                        │
│ └─────────┘ │ └──────────────┘ │                        │
├─────────────┴──────────────────┴────────────────────────┤
│              Shared: API Mapping Database                │
│         (Electron API → Tauri API 对应关系库)             │
├─────────────────────────────────────────────────────────┤
│  CLI (Node.js)  │  Web Dashboard (Tauri + React)        │
└─────────────────────────────────────────────────────────┘
```

### Key Design Decisions（关键设计决策）

- **Decision 1: 生成新项目而非原地修改**。选择创建独立 Tauri 项目而非在原项目上修改。取舍：占用更多磁盘空间，但保留了完整的回退能力和对比能力。
- **Decision 2: AST 级别转换而非正则替换**。使用 Babel 解析器做 AST 级别的代码理解和转换，而非简单的字符串替换。取舍：开发成本更高，但转换准确率远高于正则方案，减少人工修复量。
- **Decision 3: CLI 优先，Dashboard 后置**。V1 以 CLI 为主要交互方式，Web Dashboard 作为可视化辅助。取舍：CLI 更适合 CI/CD 集成和自动化场景，Dashboard 降低审查门槛但不是核心路径。
- **Decision 4: 渐进式迁移为一等公民**。支持按模块、按文件粒度的增量迁移。取舍：增加了状态管理的复杂度，但大幅降低了迁移风险。

---

## 6. Technical Considerations（技术考量）

### 技术栈

| 组件 | 技术选型 | 理由 |
|------|---------|------|
| CLI 框架 | Node.js + Commander.js | Electron 开发者熟悉的生态，可直接解析 npm 项目 |
| AST 解析 | Babel Parser + @babel/traverse | 成熟的 JS/TS AST 解析能力，社区插件丰富 |
| 代码转换 | 自定义 Babel Plugin + jscodeshift | AST 级别转换，支持复杂模式匹配和替换 |
| API 映射数据库 | JSON + TypeScript 类型定义 | 可版本化、可社区贡献、可编程查询 |
| Rust 代码生成 | Handlebars 模板引擎 | Tauri 后端代码（Rust）的模板化生成 |
| Web Dashboard | Tauri + React + Vite | 自身就是 Tauri 应用，dogfooding 验证产品价值 |
| 测试框架 | Vitest (转换引擎) + Playwright (E2E) | 快速单元测试 + 真实场景端到端验证 |

### Dependencies（依赖）

| 依赖 | 用途 | Timeline Risk |
|------|------|--------------|
| Babel Parser | AST 解析核心 | Low — 成熟稳定 |
| @tauri-apps/api | Tauri API 类型定义 | Low — 官方维护 |
| Handlebars | Rust 代码模板生成 | Low |
| Tauri CLI | 项目脚手架和构建 | Med — 需要跟踪 Tauri 版本更新 |

### Known Risks（已知风险）

| Risk（风险） | Likelihood（可能性） | Impact（影响） | Mitigation（缓解措施） |
|------|------------|--------|------------|
| Electron API 覆盖不全 | High | Medium | V1 覆盖 Top 50 高频 API（覆盖 80%+ 使用场景），未覆盖 API 提供手动迁移指南 |
| Tauri 版本快速迭代导致 API 映射过期 | Medium | Medium | API 映射数据库独立版本化，支持 Tauri v1/v2 双版本映射 |
| 复杂 IPC 模式无法自动转换 | High | High | 识别复杂模式并标记为"需人工"，提供最佳实践指南和示例代码 |
| 渲染进程代码中混入 Node.js API | Medium | High | 静态分析检测渲染进程中的 `require('fs')` 等 Node.js 调用，标注为需迁移到 Rust 后端 |
| 社区采用率低 | Medium | High | 开源 + 开发者布道 + 迁移案例展示 |

### Open Questions（待解决问题）

- [ ] Tauri v1 和 v2 的映射策略：V1 优先支持哪个版本？→ 建议 V1 优先支持 Tauri v2（当前主线版本）
- [ ] 是否需要支持 Electron 的 `contextIsolation: false` 模式？→ 该模式已被 Electron 官方废弃，建议标注为"需重构后迁移"
- [ ] API 映射数据库的社区贡献机制：GitHub PR 还是独立平台？→ 建议 V1 用 GitHub Repo + JSON 文件，V2 考虑在线平台
- [ ] 迁移工具的许可证：MIT / Apache 2.0 / 商业？→ 建议核心引擎 MIT，API 映射数据库 CC-BY-SA

---

## 7. API Mapping Database（API 映射数据库）

核心资产——Electron API 到 Tauri API 的对应关系库。

### 映射优先级（V1 覆盖范围）

**P0 — 必须支持（高频 + 有明确 Tauri 对应）**：

| Electron API | Tauri 对应 | 转换类型 |
|-------------|-----------|---------|
| `ipcMain.handle` / `ipcRenderer.invoke` | `#[tauri::command]` + `invoke()` | 自动转换 |
| `BrowserWindow` | `tauri.conf.json` windows config + `Window` | 自动转换 |
| `app.getPath` | `app.getPath()` / `path.resolve()` | 自动转换 |
| `dialog.showOpenDialog` | `dialog.open()` | 自动转换 |
| `Notification` | `tauri-plugin-notification` | 自动转换 |
| `Tray` | `tauri-plugin-tray` | 自动转换 |
| `shell.openExternal` | `shell.open()` | 自动转换 |
| `clipboard.readText/writeText` | `tauri-plugin-clipboard` | 自动转换 |
| `autoUpdater` | `tauri-plugin-updater` | 自动转换 |
| `Store` (electron-store) | `tauri-plugin-store` | 自动转换 |
| `Menu` / `MenuItem` | `tauri-plugin-menu` | 半自动（需调整结构） |
| `globalShortcut` | `tauri-plugin-global-shortcut` | 自动转换 |

**P1 — 应该支持（中频 + 有 Tauri 对应但需改写）**：

| Electron API | Tauri 对应 | 转换类型 |
|-------------|-----------|---------|
| `webContents` | `WebviewWindow` | 半自动 |
| `protocol.registerSchemesAsPrivileged` | Tauri 自定义 protocol | 手动指引 |
| `net.request` | Tauri HTTP plugin / Rust `reqwest` | 半自动 |
| `powerMonitor` | `tauri-plugin-autostart` + 社区方案 | 手动指引 |
| `nativeImage` | Rust `include_bytes!` + icon 处理 | 手动指引 |
| `screen.getPrimaryDisplay` | Tauri `monitor` API | 半自动 |

**P2 — 可选支持（低频 / 复杂 / 无直接对应）**：

| Electron API | 状态 | 建议 |
|-------------|------|------|
| `nativeAddon` (node-gyp) | 无对应 | 重写为 Rust 或 sidecar |
| `BrowserView` | 无对应 | 多窗口方案替代 |
| `webContents.session` | 有限对应 | Tauri scope 机制部分替代 |
| `child_process` | 无对应 | Rust `Command` 或 sidecar |
| `electron://` protocol | 无对应 | 自定义 Tauri protocol |

---

## 8. Launch Plan（发布计划）

| Phase（阶段） | Date（日期） | Audience（受众） | Success Gate（通过标准） |
|-------|------|----------|-------------|
| Internal Alpha | Week 4–6 | 核心团队 + 3 个内部测试项目 | CLI 三阶段（analyze/convert/verify）完整跑通，Top 10 API 映射正确 |
| Closed Beta | Week 8–10 | 50 个报名开发者 | Top 30 API 映射覆盖，5 个真实项目迁移成功，NPS ≥ 30 |
| Open Beta | Week 12–14 | 公开 GitHub Release | Top 50 API 映射覆盖，文档完善，Dashboard 可用 |
| v1.0 GA | Week 16 | 全量发布 | ≥ 10 个社区迁移案例，MAU 500+，NPS ≥ 40 |

### Milestone Breakdown

**Phase 1: Analyze Engine（Week 1–4）**
- Week 1–2: AST 解析器 + Electron API 识别引擎
- Week 3: API 映射数据库（P0 级别）+ 风险评估算法
- Week 4: 迁移分析报告生成（CLI + Markdown/HTML 输出）

**Phase 2: Convert Engine（Week 5–10）**
- Week 5–6: Tauri 项目结构生成 + IPC 层自动转换
- Week 7–8: P0 API 自动转换（12 个核心 API）+ 依赖替换引擎
- Week 9–10: 渐进式迁移支持 + diff 报告生成

**Phase 3: Verify + Dashboard（Week 11–16）**
- Week 11–12: 验证引擎（编译检查 + 功能覆盖率 + 性能基准）
- Week 13–14: Web Dashboard（可视化报告 + diff 对比 + 状态跟踪）
- Week 15: Closed Beta 反馈整合 + Bug 修复
- Week 16: v1.0 GA 发布

**Rollback Criteria（回滚标准）**: 如果 Closed Beta 阶段迁移成功率 < 50% 或 NPS < 20，暂停推进，重新评估 API 映射覆盖范围和转换引擎能力。

---

## 9. Pricing & Distribution（定价与分发）

| 版本 | 定价 | 包含功能 |
|------|------|---------|
| **Community Edition** | 免费开源 (MIT) | CLI 完整功能 + API 映射数据库 + 社区支持 |
| **Pro Edition** | $49/月/开发者 | Web Dashboard + 优先 API 映射更新 + 私有项目支持 |
| **Enterprise** | 联系销售 | SSO + 私有部署 + 定制 API 映射 + 专属技术支持 |

> **设计原则**：Community Edition 功能完整、无阉割，Pro 的价值在可视化、效率提升和支持服务，而非锁核心功能。

---

## 10. Appendix（附录）

### A. Electron API 使用频率 Top 30（来自 npm 下载量 + GitHub 代码搜索）

1. `ipcMain` / `ipcRenderer` — 95%+ 项目使用
2. `BrowserWindow` — 90%+
3. `app` (getPath, quit, etc.) — 85%+
4. `dialog` — 70%+
5. `Menu` / `MenuItem` — 65%+
6. `Tray` — 55%+
7. `Notification` — 50%+
8. `shell` — 45%+
9. `clipboard` — 40%+
10. `autoUpdater` — 35%+
11. `globalShortcut` — 30%+
12. `screen` — 25%+
13. `net` — 20%+
14. `nativeImage` — 20%+
15. `webContents` — 18%+

### B. 参考资源

- [Tauri Official Migration Guide](https://v2.tauri.app/start/migrate/)
- [Electron API Documentation](https://www.electronjs.org/docs/latest/api/)
- [Tauri vs Electron Comparison](https://v2.tauri.app/comparison/)
- [electron-to-tauri 社区讨论](https://github.com/tauri-apps/tauri/discussions)

### C. 竞品分析

| 工具 | 状态 | 覆盖范围 | 不足 |
|------|------|---------|------|
| 手动迁移（博客教程） | 零散 | 单个 API 示例 | 无系统性，无自动化 |
| jscodeshift 迁移脚本 | 社区实验 | 部分 API | 不维护，无验证 |
| Electron → NW.js 迁移 | 过时 | — | 目标技术过时 |

**结论**：市场空白，无直接竞品。E2T Converter 填补的是"系统化、自动化、可验证"的迁移工具缺口。

### D. PRFAQ

详见 [Electron2Tauri_PRFAQ.md](./Electron2Tauri_PRFAQ.md)
