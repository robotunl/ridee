# Ridee

> 面向骑行爱好者的路线推荐、导航与骑行记录应用。

这个仓库的 `refactor/expo-mvp` 分支把 2026-03 由 Wegent 生成的 Web 原型重建为一个可运行的原生 MVP：

**Expo React Native + 高德地图 + Express/tRPC + PostgreSQL（可启用 PostGIS）**

---

## 现在能做什么

- 邮箱 + 密码注册/登录：scrypt 密码哈希、数据库会话、Bearer Token、受保护 API
- 4 步骑行偏好：骑行类型 / 距离 / 路况 / 风景
- 基于当前位置 + 偏好的路线推荐；PostGIS 可用时走 `ST_DWithin`，否则自动回退到 Haversine
- 6 条北京示例路线：原生高德地图、海拔剖面、标签、距离 / 用时 / 爬升 / 评分
- 高德官方骑行路线规划与导航页
- GPS 骑行记录：实时速度、用时、距离、爬升、消耗；支持暂停/继续
- 本地优先：骑行记录先写入本机，结束后自动上传；离线时保留待同步
- 骑行历史与详情：分段轨迹、海拔剖面、统计
- 个人中心：偏好、地图/定位状态、待同步记录、退出登录
- 共享地理 / 记录 / 推荐算法、单元测试和 API 集成测试

> 高德原生 SDK 无法在 Expo Go 中运行，必须使用 development build / EAS Build。

---

## 技术栈

| 层 | 选择 |
| --- | --- |
| 客户端 | Expo SDK 57、React Native 0.86、Expo Router |
| 地图/定位/导航 | `expo-gaode-map-navigation`（高德原生 SDK） |
| 客户端状态 | TanStack Query + `@trpc/tanstack-react-query` |
| API | Express 5 + tRPC v11 |
| 数据库 | PostgreSQL + Drizzle ORM；PostGIS 可选增强 |
| 认证 | scrypt + 数据库会话 Token |
| 共享包 | TypeScript + Zod + Vitest |

## 目录

```text
apps/
  api/                 # Express + tRPC + Drizzle + seed + migrations
  mobile/              # Expo React Native 客户端
packages/
  shared/              # 地理、坐标转换、记录统计、推荐、Zod schema
docs/                  # 重构审计与架构说明
scripts/               # 路线数据生成脚本
docker-compose.yml     # PostGIS 开发数据库
eas.json               # EAS development / preview / production profiles
```

## 快速开始

### 1. 环境

- Node.js：`^20.19.4 || ^22.13.0 || >=24.3.0`（推荐 Node 24，仓库带 `.nvmrc`）
  - Node 23 不是 Expo/Metro 的受支持版本，会出现 engine 警告。
- PostgreSQL 14+（PostGIS 可选）
- iOS：Xcode + CocoaPods；Android：Android Studio + Android SDK
- 高德开放平台账号（Android / iOS 各一个 Key）
- 一台可以运行开发构建的设备或模拟器

安装依赖：

```bash
npm install
```

### 2. 数据库和 API

```bash
createdb ridee
createdb ridee_test

cp apps/api/.env.example apps/api/.env
# 编辑 apps/api/.env，设置 DATABASE_URL / TEST_DATABASE_URL
```

```bash
npm run db:migrate
npm run db:seed
npm run dev:api
```

API 默认监听 `http://localhost:4000`：

```bash
curl http://localhost:4000/health
```

`db:seed` 会创建 6 条北京路线和演示账号：

```text
demo@ridee.app / ridee1234
```

> `db:seed` 每次都会重置演示账号密码。生产环境不要运行 seed。

### 3. 浏览器预览（不需要高德 Key）

如果只是想先看界面、登录/偏好/路线/记录流程，可以走 Web 预览：

```bash
# 终端 1
npm run dev:api

# 终端 2
npm run dev:web
```

然后打开 `http://localhost:8081`，用演示账号 `demo@ridee.app / ridee1234` 登录。

Web 预览是浏览器回退实现，不是最终原生体验：

- 地图用 Canvas 绘制路线/轨迹示意图，不调用高德地图
- 定位使用浏览器 Geolocation（需要授权；建议用 `localhost`）
- 高德导航按钮在 Web 预览中隐藏
- 图表、登录、偏好、推荐、记录、历史等业务逻辑与原生基本一致

![Web 预览：首页](docs/screenshots/web-home.png)

![Web 预览：路线详情](docs/screenshots/web-route.png)

> 以上截图是 Web 预览，路线图由 Canvas 绘制；原生 App 中会替换为高德地图。

要看真实高德地图、原生定位和导航，继续下面的 development build。

### 4. App

```bash
cd apps/mobile
cp .env.example .env
# 填入 EXPO_PUBLIC_AMAP_ANDROID_KEY / EXPO_PUBLIC_AMAP_IOS_KEY
# 可选：EXPO_PUBLIC_API_URL
```

改完原生配置需重新生成原生工程：

```bash
npx expo prebuild --clean
npx expo run:ios       # 需要 Xcode
# 或
npx expo run:android   # 需要 Android SDK
```

也可以使用 EAS development build：

```bash
npx eas-cli build --profile development --platform android
```

安装开发客户端后：

```bash
npx expo start --dev-client
```

**不要在 Expo Go 里运行**：`expo-gaode-map-navigation` 依赖原生模块，Expo Go 不包含。

### API 地址

如果不设置 `EXPO_PUBLIC_API_URL`，App 会从 Expo dev server 的 `hostUri` 推导主机，并访问 `http://<host>:4000`。真机调试时：

- 手机和电脑需要在同一局域网；
- API 监听 `0.0.0.0`；
- 如果你使用隧道、远程 API 或端口转发，显式设置 `EXPO_PUBLIC_API_URL`。

本地开发使用的是 HTTP API；iOS 的 ATS 本地 HTTP 例外会在 `app.config.ts` 中按需开启。上线前请改为 HTTPS 并移除例外。

### 5. 高德地图 Key

1. 在高德开放平台创建应用；
2. 创建 Android Key：
   - 包名：`com.ridee.app`
   - SHA1：开发构建使用 debug keystore 的 SHA1；EAS 构建使用对应签名证书
3. 创建 iOS Key：
   - Bundle ID：`com.ridee.app`
4. 将 Key 写入 `apps/mobile/.env`：

```env
EXPO_PUBLIC_AMAP_ANDROID_KEY=...
EXPO_PUBLIC_AMAP_IOS_KEY=...
```

5. 重新执行 `npx expo prebuild --clean` 并构建。

Key 缺失时 App 不会崩溃，会显示「未配置高德地图 Key」并提示重新构建；地图、定位和导航不可用。首次启用前 App 会显示隐私确认页。

---

## PostgreSQL / PostGIS

本地开发默认只需要 PostgreSQL。查询代码会自动检测：

- 安装了 PostGIS 且存在 `routes.start_point` 列 → 使用 GiST 索引 + `ST_DWithin`
- 只安装了 PostGIS → 使用 `ST_MakePoint` + `ST_DWithin` 表达式
- 没安装 PostGIS → 使用共享的 Haversine 回退

启用 PostGIS（需要数据库已安装该扩展）：

```bash
npm run db:postgis
```

也可以直接用 Docker（带 PostGIS）：

```bash
docker compose up -d db
# 然后设置：
# DATABASE_URL=postgres://ridee:ridee@localhost:5433/ridee
# TEST_DATABASE_URL=postgres://ridee:ridee@localhost:5433/ridee_test
```

说明：本次重构的本地环境无法通过 Homebrew 安装 PostGIS（Intel macOS + 无 Xcode 的构建限制），因此本地验证走的是 Haversine 回退路径；PostGIS 迁移和查询代码已经实现，但需要在带 PostGIS 的数据库上再验证一次。Docker Compose 就是为这条路径准备的。

---

## 路线数据

`apps/api/src/db/seed-routes.json` 包含 6 条北京示例路线，来自：

- OSM 骑行路线规划（OSRM bike profile）
- SRTM 海拔
- WGS-84 → GCJ-02 坐标转换（高德坐标系）

重新生成：

```bash
node scripts/generate-routes.mjs
```

路线数据是示例，不保证道路通行性、施工封闭或骑行准入。上线前请替换为你自己审核过的路线，或接入高德 Web 服务路线规划。

数据归属：**© OpenStreetMap contributors（ODbL）**、**SRTM**；地图和导航由高德地图提供。

---

## 验证

本次重构已经在本地验证：

```bash
npm run typecheck       # api / mobile / shared
npm test                # shared 21 个单测 + api 3 个集成测试
npm run build:api       # 生产构建，并实际启动过 node dist/index.js
cd apps/mobile && npx expo export --platform android
cd apps/mobile && npx expo export --platform web
```

Web 预览也已用 headless Chrome 实际验证了登录、基于位置和偏好的推荐、路线详情和 Canvas 轨迹图。

**没有验证的部分**：由于当前机器没有 Xcode、Android SDK 和高德 Key，原生开发构建、真机地图渲染、定位、导航和后台记录没有在设备上跑过。这些需要在配置好 Key 的开发构建上做一次 smoke test。

---

## API 一览

| 路由 | 说明 |
| --- | --- |
| `auth.register` / `auth.login` / `auth.logout` / `auth.me` | 注册、登录、退出、当前用户 |
| `preferences.get` / `preferences.save` | 骑行偏好 |
| `routes.list` / `routes.get` | 路线列表 / 详情 |
| `routes.recommend` | 基于位置和偏好的推荐 |
| `rides.save` / `rides.list` / `rides.get` | 骑行记录（`rides.save` 按 `userId + clientId` 幂等 upsert） |

所有业务接口都是 `protectedProcedure`，用户只能读写自己的数据。`/health` 是公开的。

---

## 当前边界 / 下一步

当前 MVP 暂未实现：

- 手机号验证码 / 微信登录（现在只有邮箱+密码）
- 邮箱验证、找回密码、登录限流
- 挑战 / 徽章
- 组队骑行、房间、实时位置共享和聊天
- 应用内自绘 turn-by-turn 导航（当前调用高德官方骑行导航页）
- 离线地图、完整后台 GPS 保活
- 社交动态 / 排行榜 / 分享卡片

建议下一步按优先级：

1. 在真机上验证高德地图、定位、导航、后台记录
2. 给 auth 加限流、邮箱验证和密码重置
3. 用 PostGIS Docker 跑一次 `db:postgis` + `routes.recommend`
4. 记录上传改为分片/压缩（当前一次上传 JSON 轨迹）
5. 用真实审核过的路线数据替换示例数据
6. 再做挑战 / 组队 / 分享

---

## 旧原型与重构说明

旧版本是 2026-03 由 Wegent 生成的 Web 原型，保存在 Git 历史与 tag `legacy-prototype`。主要问题：

- 页面数据基本写死在前端常量里，后端 tRPC 几乎没接入
- 登录逻辑点击后实际会把 tRPC hook 当普通函数调用，最终回退到一个 mock 用户
- 所有接口都是 `publicProcedure`，`userId` 由客户端随意传入
- 地图只是占位文字，没有路线几何、没有实时导航
- 骑行记录只存在内存，刷新即丢，且统计逻辑有状态闭包 bug
- 没有 seed、没有测试、TypeScript 有 4 个错误

详细审计见 [docs/REFACTOR_AUDIT.md](docs/REFACTOR_AUDIT.md)，架构说明见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)。

## 安全说明

- 密码使用 scrypt 加盐哈希；会话 Token 随机生成，数据库只保存 SHA-256 哈希
- tRPC 业务接口均为 `protectedProcedure`；骑行记录查询校验归属
- 房间密码等旧模型未迁移；MVP 没有挑战/组队模块
- 尚未实现登录限流、邮箱验证、密码重置、HTTPS 强制
- 开发期 iOS 的本地 HTTP ATS 例外仅在未配置 HTTPS API URL 时启用

生产部署前请补齐上述安全项，并不要使用演示账号。

## License

MIT。见 [LICENSE](LICENSE)。
