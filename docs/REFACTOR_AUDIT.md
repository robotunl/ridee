# 重构审计：从 Wegent Web 原型到 Ridee 原生 MVP

审计对象是 `robotunl/Ridee` 的 `master`（commit `093e201`，2026-03-13）。旧代码仍可通过 tag `legacy-prototype` 查看，本文中的旧路径都指那个版本。

## 基线

- 2 个 commit、80 个文件
- `package.json` 名为 `project-template`
- 技术栈：React 19 + Vite + Tailwind + tRPC + Express + MySQL
- `npm run build` 能构建
- `npm run check` 有 4 个 TypeScript 错误
- 0 个测试文件
- 没有数据库 seed

## 核心发现

### 1. 这是 UI 原型，不是可用应用

- `Home / Routes / RouteDetail / Ride` 直接使用前端常量 `BEIJING_ROUTES`。
- `Records / Challenges / RideRooms` 使用页内 `MOCK_*` 数据。
- 只有 `UserContext` 调用了 tRPC；后端 8 张表和 6 组路由基本是装饰。
- 后端没有 seed，数据库建好之后没有路线数据。

### 2. 登录逻辑是断的

`UserContext` 的登录会把 tRPC query hook 保存下来，然后在事件函数里当普通函数调用，同时传入 `enabled: false`。结果是 `data` 永远是 `undefined`，随后：

- 已存在用户查不到；
- 新用户创建后也查不到；
- catch 后回退到 `{ id: 1 }` 的 mock 用户。

同时服务端全部是 `publicProcedure`，`userId` 由客户端传入，任何用户都能读别人的记录。

### 3. 地图和导航是占位

- 路线详情里的地图是 `<p>地图区域</p>`。
- “开始导航”只弹 toast。
- 路线数据没有 `pathCoordinates`、海拔剖面和途经点几何。
- 没有地图 SDK 依赖。

### 4. 骑行记录只存在内存里

- `Ride` 用 `watchPosition` 记录点，但不落盘，刷新即丢。
- `setStats` 在 `setTrackPoints` 的 updater 里读取闭包中的旧 `elapsedTime`，暂停/继续后统计不可靠。
- 没有准确度过滤、跳跃过滤、分段（暂停/继续）语义。
- 没有和 API 同步。

### 5. 工程基线不完整

- 4 个 TypeScript 错误（偏好类型、路线距离字段、ride 数值字段）。
- 没有测试。
- README 中保留了内网预览地址和 `root:root` 数据库连接。
- 客户端 `index.html` 还带着 Wegent 模板的 Umami 占位脚本。
- `password` 在 `ride_rooms` 里是明文字段。

### 6. 安全模型缺失

- 没有真实认证、会话、密码哈希。
- 所有接口 public，没有所有权检查。
- 用户列表接口会返回所有邮箱。
- 房间密码明文、没有唯一约束和索引。

## 方向决策

用户确认的目标是：

1. 做成可用的 MVP，而不是继续维护原型
2. 原生 App（Expo / React Native）
3. PostgreSQL + PostGIS
4. 高德地图

因此这次不是把旧代码“搬一搬”，而是重建。为了保留参考，旧代码没有删除在 Git 历史里，而是打了 `legacy-prototype` tag。

| 领域 | 旧方案 | 新方案 |
| --- | --- | --- |
| 客户端 | React Web + Vite | Expo React Native + Expo Router |
| 地图 | 占位 div | 高德原生 SDK |
| 后端 | Express + tRPC + MySQL | Express + tRPC + PostgreSQL（PostGIS 可选） |
| 数据 | 前端常量 / 页面 mock | PostgreSQL + seed |
| 认证 | mock 用户 | 邮箱+密码、scrypt、数据库会话 |
| 记录 | 内存数组 | 本地优先 + 服务端持久化 |
| 质量 | 0 测试、4 个类型错误 | 类型检查 + 单测 + API 集成测试 |

## 重构后的对应关系

| 旧原型 | 新实现 |
| --- | --- |
| `BEIJING_ROUTES` | `apps/api/src/db/seed-routes.json` + `routes` 表 |
| `UserContext.login` | `apps/api/src/routers/auth.ts` + `AuthProvider` |
| `RouteDetail` 占位地图 | `MapPolyline` + 高德 Maps SDK |
| “开始导航” toast | 高德官方骑行导航页 |
| `Ride` 内存记录 | `RecorderProvider` + AsyncStorage + `rides.save` |
| `Records` 的 `MOCK_RECORDS` | `rides.list` + 本机待同步记录 |
| `Challenges` / `RideRooms` mock | 留到下一阶段 |

## 仍未解决

- 挑战、组队、实时位置、聊天、排行榜、分享卡片没有迁移。
- 认证没有限流、邮箱验证、找回密码、刷新 Token。
- 真机上的高德地图/定位/后台记录还没有 smoke test（当前环境没有 Xcode、Android SDK 和 Key）。
- PostGIS 的 `start_point` 生成列/索引路径还没有在带 PostGIS 的实例上实际执行。
- 路线是示例数据，没有做道路准入和施工审核。
- 轨迹上传仍是一次性 JSON，长时间骑行需要分片/压缩。

## 本次重构的边界

这次交付的是一个“可继续迭代的 MVP 骨架”，不是生产上线版本。它修掉了原型阶段最致命的数据、认证、地图和持久化问题，并把下一步工作拆成了可执行的清单。
