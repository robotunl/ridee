# 架构说明

## 目标

Ridee 的 MVP 要打通一条完整链路：

> 登录 → 选择偏好 → 获取位置 → 推荐路线 → 查看路线/导航 → 记录骑行 → 本地保存 → 同步云端 → 查看历史

同时满足三个约束：

1. 骑行中可能没有网络
2. 地图/定位使用中国大陆坐标体系
3. 路线推荐需要地理查询，但本地开发环境不一定有 PostGIS

## 总览

```text
┌────────────────────────── Expo App ──────────────────────────┐
│  Expo Router                TanStack Query                  │
│  AuthProvider               tRPC client                     │
│  AmapProvider               RecorderProvider                │
│  AsyncStorage                SecureStore                    │
│  高德原生 SDK：MapView / 定位 / 官方导航页                    │
└───────────────┬──────────────────────────────────────────────┘
                │ HTTP / tRPC
┌───────────────▼──────────────────────────────────────────────┐
│  Express + tRPC                                             │
│  context → auth session → protectedProcedure                │
│  routers: auth / preferences / routes / rides               │
│  Drizzle ORM + PostgreSQL                                    │
│  routes 表 + ride_records 表 + 用户/偏好/会话表               │
└──────────────────────────────────────────────────────────────┘
```

共享包 `@ridee/shared` 同时被客户端和服务端使用，包含：

- 地理计算：Haversine、折线长度、WGS-84/GCJ-02 转换
- 记录统计：按 segment 计算距离、运动时间、速度、爬升、消耗
- 推荐评分：距离、类型、长度、爬坡、风景、热度、评分
- Zod 输入 schema
- 枚举、标签、格式化

## 认证

- 密码：scrypt（N=16384, r=8, p=1），随机 16 字节 salt
- 会话：32 字节随机 Token，数据库只存 SHA-256 哈希，30 天过期
- 客户端：Token 存在 SecureStore / web 回退 AsyncStorage，请求带 `Authorization: Bearer`
- 服务端：`createContext` 解析 Token，`protectedProcedure` 强制登录
- 所有用户数据（偏好、骑行记录）按 `ctx.user.id` 读写；`rides.get` 也做归属检查

### 请求流程

```text
auth.login
  → 校验邮箱+密码
  → 写 sessions(token_hash, expires_at)
  → 返回 token + user + preferences + hasCompletedOnboarding

App 后续请求
  → Authorization: Bearer <token>
  → createContext 查 sessions JOIN users
  → protectedProcedure
```

## 数据库

| 表 | 作用 |
| --- | --- |
| `users` | 用户、scrypt 密码哈希 |
| `sessions` | 会话 Token 哈希、过期时间 |
| `user_preferences` | 四维骑行偏好 |
| `routes` | 路线元数据、起点/终点、waypoints、path、海拔剖面 |
| `ride_records` | 用户骑行记录；唯一键 `(user_id, client_id)` 保证幂等上传 |

关键约束：

- `users.email` 唯一
- `sessions.token_hash` 唯一
- `ride_records(user_id, client_id)` 唯一
- `ride_records.route_id` 外键 `ON DELETE SET NULL`
- 用户删除会级联删除偏好、会话、记录

## 地理与坐标

- 高德地图、导航和定位使用 **GCJ-02**
- 路线数据生成时从 OSM（WGS-84）转换为 GCJ-02
- App 骑行记录直接使用高德定位返回的 GCJ-02，不再二次转换
- 共享包的 `wgs84ToGcj02` / `gcj02ToWgs84` 用于数据生成和未来 OSM 数据导入

### 路线推荐

```text
routes.recommend(lat, lng)
  → 读取用户偏好
  → getNearbyRouteRows(30km)
       ├─ PostGIS: ST_DWithin
       └─ 无 PostGIS: 读取全部路线 + Haversine
  → 不足 limit 时补全全部路线
  → 共享 recommendRoutes 评分排序
  → 返回距离起点米数和 matchScore
```

PostGIS 路径是“可选增强”，不是启动时的硬依赖：

- `db:postgis` 创建扩展并尝试生成 `routes.start_point geography(Point,4326)` + GiST 索引
- 没有该列时，查询使用 `ST_MakePoint(start_lng, start_lat)`
- 没有 PostGIS 时，使用 Haversine

## 骑行记录：本地优先

### 状态

```text
idle
  → startRide() → recording
  → pauseRide() → paused
  → resumeRide() → recording（segment + 1）
  → stopRide() → 生成 LocalRide → 写入 AsyncStorage → 尝试同步
  → discardRide() → 删除 active（只用于恢复后的未完成记录）
```

### 本地存储

- `ridee.activeRide.v1`：当前正在记录的骑行
- `ridee.pendingRides.v1`：已完成但尚未同步的记录数组
- `ridee.session.v1`：会话 Token（SecureStore）
- 每个 sample 包含 `lat/lng/recordedAt/altitudeM/accuracyM/speedMps/segment`
- `segment` 在暂停/继续时递增，服务端用它重算统计，避免跨暂停连线

### 同步

- `rides.save` 接收 `clientId`，服务端按 `(user_id, client_id)` upsert，重复上传不会重复
- 客户端只发送轨迹和时间，服务端用共享 `summarizeTrack` 重算统计
- 停止骑行后立即尝试同步；离线时留在 pending
- 骑行记录页提供手动同步；记录详情支持查看待同步记录

### 为什么用本地优先

骑行场景网络不稳定，先把轨迹写在本机再上传，比“全程在线”更可靠。服务端幂等键让重试变安全。

## 地图与导航

- `MapView` / `Polyline` / `Marker` 来自 `expo-gaode-map-navigation`
- Web 构建使用 `amap.web.ts` 和 `MapPolyline.web.tsx` 回退：浏览器 Geolocation + Canvas 轨迹示意图，便于无 Key 时预览 UI
- 路线详情把 `path` 转成 GCJ 坐标绘制
- 路线导航调用 `openOfficialNaviPage`：
  - `officialNaviType: "RIDE"`
  - `pageType: "NAVI"`
  - `startNaviDirectly: true`
  - 把路线的 `waypoints` 交给高德原生规划
- 首次使用前有隐私确认页，调用 `setPrivacyConfig` 后才初始化地图 SDK

### 为什么没有自绘 turn-by-turn

自绘导航需要路径匹配、偏航检测、语音播报和逐路段引导。MVP 先用高德官方导航页，保证可用性；后续可以把 `expo-gaode-map-navigation` 的嵌入式导航视图接进来。

## 旧原型 → 新架构

| 旧 | 新 |
| --- | --- |
| 前端常量 `BEIJING_ROUTES` | `routes` 表 + seed JSON |
| mock 登录 | scrypt + session |
| `publicProcedure` | `protectedProcedure` |
| 占位地图 | 高德原生 SDK |
| toast 导航 | 高德官方导航页 |
| 内存骑行记录 | AsyncStorage + Postgres |
| 页面 mock 挑战/房间 | 下一阶段 |

## 测试策略

- `packages/shared`：纯函数单测（Haversine、坐标转换、记录统计、推荐评分）
- `apps/api`：真实 PostgreSQL 集成测试，走 tRPC caller
  - 注册/登录/偏好
  - 路线列表/详情/推荐
  - 骑行上传、幂等、详情
- `apps/mobile`：类型检查和 Metro bundle；原生 UI/设备能力需要真机 smoke test

## 取舍与风险

- **tRPC + TanStack Query**：类型安全，但 API 文档需要额外生成；目前用 README 表格描述。
- **JSONB 轨迹**：实现简单，但大轨迹会变大；后续应改为分片表或压缩。
- **AsyncStorage**：MVP 够用，但有总容量限制；长时间骑行应换 SQLite。
- **高德原生 SDK**：体验最好，但不能在 Expo Go 中运行，构建门槛更高。
- **PostGIS 可选**：本地环境无法验证，存在“代码写了但没跑过”的风险；已在 README 明确。
- **示例路线**：OSM/SRTM 生成，未审核通行性。

## 下一步

1. 真机验证高德 Key、地图像素、定位和后台记录
2. PostGIS Docker 实测
3. 认证限流/邮箱验证/密码重置
4. 轨迹分片上传与本地 SQLite
5. 挑战、组队、分享卡片
