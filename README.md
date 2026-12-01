**在线演示**　[https://zhangbeimiao.github.io/HireFlow/](https://zhangbeimiao.github.io/HireFlow/)

# HireFlow｜多租户招聘面试调度与协同平台

[![CI](https://github.com/zhangbeimiao/HireFlow/actions/workflows/ci.yml/badge.svg)](https://github.com/zhangbeimiao/HireFlow/actions/workflows/ci.yml)

HireFlow 面向中小企业招聘场景，覆盖职位、候选人、申请阶段、结构化面试、评分卡、Offer 与通知闭环。项目重点解决并发抢占同一面试时段、招聘决策被并发覆盖、跨租户数据泄露和异步消息丢失等高风险问题。

## 5 分钟可靠性 Demo

一条脚本依次展示四项可重复验证的后端证据：并发排期恰好得到 `201 + 409`、RabbitMQ 中断后的 Outbox 恢复、跨租户读取返回 `404`，以及 API/Relay/Consumer 的 Prometheus 指标。

```powershell
docker compose up --build -d
.\scripts\reliability_demo.ps1
```

完整讲解顺序、预期输出和失败排查见 [5 分钟可靠性 Demo 指南](docs/five_minute_demo.md)。

## 架构图

```mermaid
flowchart LR
    Client[招聘工作台 / API Client] --> API[FastAPI<br/>JWT + RBAC + RLS Context]
    API <--> Redis[(Redis<br/>Cache Aside + Token Bucket)]
    API --> PG[(PostgreSQL 16<br/>ATS + Audit + Outbox)]
    PG --> Relay[Go Outbox Relay<br/>Lease + Confirm + Mandatory]
    Relay --> MQ[(RabbitMQ<br/>Retry + DLQ)]
    MQ --> Consumer[Notification Consumer<br/>Inbox Idempotency]
    Consumer --> PG
    PG --> Dispatcher[SMTP Dispatcher]
    Dispatcher --> SMTP[Mailpit / SMTP Provider]
    API --> Metrics[Prometheus Metrics]
    Relay --> Metrics
    Consumer --> Metrics
```

核心一致性边界在 PostgreSQL；Redis 故障可回源，RabbitMQ 故障由 Outbox 隔离，同步 API 不直接承担外部通知可用性。更多设计取舍见 [架构文档](docs/architecture.md)，接口权限与状态码见 [API 文档](docs/api.md)，候选人删除、匿名化、保留期与备份处理见 [PII 生命周期说明](docs/data_lifecycle.md)。

## 技术栈

`Python 3.11+` · `Go 1.27` · `FastAPI` · `pgx` · `PostgreSQL 16 + RLS` · `SQLAlchemy Async` · `Alembic` · `Redis` · `RabbitMQ` · `SMTP/Mailpit` · `Docker Compose` · `pytest` · `Playwright` · `Go test` · `Locust` · `Prometheus`

## 已实现能力

- **多租户与权限**：短期 JWT 使用 `kid` 支持密钥轮换；浏览器通过 HttpOnly/SameSite Cookie 与双提交 CSRF 自动续期，Refresh Token 每次使用后原子换新，前代重放会撤销整个 Token Family；PostgreSQL RLS 作为跨租户数据隔离最终防线。
- **可靠排期**：候选人与面试官时段取交集并扣除活动面试；使用半开区间 `[start, end)`，PostgreSQL GiST 排他约束是并发写入最终裁决。
- **状态与审计**：状态机、乐观锁版本号和状态变更审计记录。
- **ATS 招聘闭环**：Application 与 Offer 使用显式状态机和乐观锁；支持职位面试轮次、面试官评分卡及提交后不可修改；接受 Offer 后申请在同一事务内进入 `hired`，所有关键变更同时写审计与 Outbox。
- **Go 可靠消息 Relay**：事务内写 Outbox；独立 Go 服务通过 pgx、`FOR UPDATE SKIP LOCKED`、owner fencing、批内续租、Publisher Confirm 与 mandatory return 检查实现并发抢占、持久化退避及故障恢复；Python Relay 仅作为可选回退。
- **幂等通知与邮件**：Python Consumer 的 Inbox 按 `(consumer_name, event_id)` 去重；站内信与邮件 Delivery 在同一事务落库。独立 SMTP Dispatcher 使用租约、指数退避和稳定 Message-ID 投递，区分超时/限流/临时与永久失败；模板版本、供应商状态、送达与退信事件均可追踪且事件回调幂等。
- **查询与缓存治理**：职位、候选人、面试与通知列表采用稳定的 Keyset/Cursor 分页和租户复合索引；职位/候选人默认热点首页使用 Redis Cache Aside，写后失效、TTL 兜底，并用短租约合并并发回源。
- **招聘工作台**：内置中文 Web 控制台，支持初始化/登录团队、职位与候选人、申请阶段、面试轮次、排期、评分卡及 Offer 操作；提供 ATS 列表、详情、审计时间线和通知列表，排期与乐观锁冲突直接呈现为 `409 Conflict`。

## 运行截图

以下截图来自当前 GitHub Pages 在线演示，使用虚构的职位和候选人数据。数据库并发冲突与 Prometheus 的本地验收截图见 [截图说明](docs/screenshots/README.md)。

| 岗位门户 | 招聘工作台 |
| --- | --- |
| ![新版 HireFlow 岗位门户与搜索](docs/screenshots/frontend-job-portal.jpg) | ![新版招聘工作台与演示数据](docs/screenshots/frontend-workbench.jpg) |

| ATS 详情与审计时间线 | 面试日历与通知中心 |
| --- | --- |
| ![候选人申请详情与审计时间线](docs/screenshots/frontend-ats-audit.jpg) | ![面试日历与通知中心的演示数据](docs/screenshots/frontend-calendar-notifications.jpg) |

## 快速启动

```powershell
cd D:\Projects\hireflow
.\.venv\Scripts\Activate.ps1
Copy-Item .env.example .env
# 编辑 .env，将所有 replace-with-* 值替换为本机随机值后再启动。
# Docker Desktop 已启动、但当前 PowerShell 找不到 docker 时执行一次：
$env:Path += ";C:\Program Files\Docker\Docker\resources\bin"
docker compose up --build -d
.\scripts\stack_smoke.ps1
.\scripts\migration_smoke.ps1
.\scripts\backup_restore_smoke.ps1
```

测试和生产配置分别通过 `docker-compose.test.yml` 与 `docker-compose.prod.yml` 叠加；`docker-compose.tls.example.yml` 展示生产证书挂载方式。`./scripts/tls_smoke.ps1` 会用一次性 CA 签发真实服务端/客户端证书，执行 PostgreSQL `verify-full` 查询和 RabbitMQ 双向 TLS 握手，私钥仅保存在临时 Docker 卷。

- Swagger UI：`http://127.0.0.1:8000/docs`
- 招聘工作台：`http://127.0.0.1:8000/`
- 存活探针：`http://127.0.0.1:8000/health/live`
- 就绪探针：`http://127.0.0.1:8000/health/ready`
- API Prometheus：`http://127.0.0.1:8000/metrics`
- Outbox Relay Prometheus：`http://127.0.0.1:9101/metrics`
- Notification Consumer Prometheus：`http://127.0.0.1:9102/metrics`
- Mailpit 测试邮箱：`http://127.0.0.1:8025`
- RabbitMQ 管理台：`http://127.0.0.1:15672`（账号 `hireflow`，密码来自本机 `.env`）

## 开发与验收

```powershell
python -m pip install -e ".[dev]"
python -m ruff check src tests migrations
python -m pytest -q
# Docker Compose 已启动后运行 8 个黑盒 ATS/认证 API 集成测试
$env:HIREFLOW_INTEGRATION_BASE_URL = "http://127.0.0.1:8000"
python -m pytest -q -m integration tests/integration/test_ats_api.py

.\scripts\demo.ps1
.\scripts\workbench_smoke.ps1
.\scripts\ats_smoke.ps1
.\scripts\notification_idempotency_smoke.ps1
.\scripts\email_failure_smoke.ps1
.\scripts\stack_smoke.ps1
.\scripts\security_smoke.ps1
.\scripts\rate_limit_smoke.ps1
.\scripts\observability_smoke.ps1
.\scripts\concurrency_smoke.ps1
.\scripts\failure_drill.ps1
.\scripts\rls_smoke.ps1
.\scripts\cache_smoke.ps1
.\scripts\pagination_smoke.ps1
.\scripts\explain_analyze.ps1
# 需要先执行 python -m pip install -e ".[dev]"，默认 20 个并发用户
.\scripts\load_test.ps1 -Users 20 -SpawnRate 10
# 对比强制 PostgreSQL 回源与 Redis 热缓存的 RPS、P95、P99
.\scripts\cache_performance.ps1 -Users 10 -SpawnRate 10 -RunSeconds 10
.\scripts\multi_api_hot_key.ps1 -Requests 60 -ApiInstances 3
# 在独立 Compose 项目中对比 Go/Python Relay，不访问主环境数据
.\scripts\relay_performance.ps1 -Events 500
# 3 轮 × 批大小 10/50/100，采集吞吐、P95/P99、CPU 和内存
.\scripts\relay_performance_matrix.ps1 -Events 500 -Runs 3 -BatchSizes 10,50,100
```

CI 还会运行 `pip-audit`、`govulncheck`、Gitleaks Git 历史扫描、Trivy 源码/镜像扫描，并验证 API、Consumer 与 Go Relay 均以非 root 用户运行。应用不启用宽松 CORS；允许的 Host、数据库/RabbitMQ/Grafana 密码和 JWT 密钥必须通过环境注入。

当前 Python 回归基线为 `67 passed, 12 skipped`；Docker CI 另执行 `11` 个真实 HTTP/PostgreSQL/RabbitMQ/SMTP/数据库约束集成测试和 `1` 条 Playwright 完整招聘流程，并覆盖 Alembic 升降级、RLS、缓存、并发排期、故障恢复、Go `vet/test -race` 与容器安全验收。

| 脚本 | 验证结果 |
| --- | --- |
| `demo.ps1` | 创建招聘流程、排期、确认状态和 4 条站内通知。 |
| `workbench_smoke.ps1` | 验证工作台依赖的列表、可用时段推荐、dashboard 聚合与排期 `201/409`。 |
| `ats_smoke.ps1` | 走通申请阶段、面试轮次、评分卡锁定、Offer 接受后自动录用、审计、通知与跨租户隔离。 |
| `notification_idempotency_smoke.ps1` | 模拟同一 ATS 事件跨事务重复投递两次，验证 Inbox 与业务通知均只有一条。 |
| `email_failure_smoke.ps1` | 使用一次性不可达 SMTP Provider 验证失败持久化、指数退避、恢复后成功发送及无重复 Delivery。 |
| `stack_smoke.ps1` | 检查 Compose 服务、兼容健康接口、进程 liveness 与 PostgreSQL/Redis readiness。 |
| `migration_smoke.ps1` | 在脚本专用空数据库中验证 Alembic `head → base → head`，先校验目标库名且不触碰业务库。 |
| `tls_smoke.ps1` | 一次性 CA 签发真实证书，验证 PostgreSQL `verify-full` 查询与 RabbitMQ 双向 TLS 1.3 握手。 |
| `backup_restore_smoke.ps1` | 逻辑备份恢复到随机临时库，对 20 张表比较精确行数和内容哈希，源库只读。 |
| `security_smoke.ps1` | 无 Token `401`、越权 `403`、跨租户读取 `404`。 |
| `rate_limit_smoke.ps1` | 清理测试专用登录桶后连续发起无效登录，验证 Token Bucket 最终返回 `429` 与 `Retry-After`。 |
| `observability_smoke.ps1` | 验证请求 ID，以及 API/连接池、排期冲突、Outbox、通知失败三类进程指标。 |
| `concurrency_smoke.ps1` | 并发抢唯一时段：恰好一个 `201`、一个 `409`；数据库另以候选人和面试官双维度排他约束防止撞期。 |
| `reliability_demo.ps1` | 依次串联并发 `201/409`、Outbox 故障恢复、跨租户拒绝与 Prometheus 指标，形成一条 5 分钟证据链。 |
| `load_test.ps1` | Locust 并发压测同一唯一时段；输出吞吐、P95/P99，并要求恰好一个 `201`、其余为预期 `409`。 |
| `failure_drill.ps1` | 统一演练 Relay/Consumer 重启、Inbox 幂等与人工重放、RabbitMQ 中断恢复、Redis 回源降级，以及 PostgreSQL 故障时 `readiness=503`、`liveness=200`；恢复后验证消息无丢失且副作用不重复。 |
| `rls_smoke.ps1` | 以 API 受限数据库账号直连验证：无租户上下文为 0 行；A 可读 A、不可读 B。 |
| `cache_smoke.ps1` | 验证职位/候选人列表 MISS→HIT、创建/更新后失效、租户级 Key、TTL 与缓存指标。 |
| `pagination_smoke.ps1` | 验证职位/候选人 Keyset 分页 `20 + 3` 条无重复遗漏、非法游标 `422` 及首页缓存策略。 |
| `explain_analyze.ps1` | 事务内生成每表 5000 条数据，验证游标查询命中租户复合索引并回滚测试数据。 |
| `cache_performance.ps1` | Locust 对比 `Cache-Control: no-cache` 数据库回源与热缓存，输出 RPS、P95、P99。 |
| `multi_api_hot_key.ps1` | Nginx 分发到 3 个 API 实例，量化同一冷 Key 的数据库回源放大倍数。 |
| `relay_performance.ps1` | 在隔离 PostgreSQL/RabbitMQ 中以同批大小和轮询周期对比 Go/Python Relay 吞吐、Confirm P95/P99 与内存。 |
| `relay_performance_matrix.ps1` | Go/Python 各跑 3～5 轮和批大小 10/50/100，输出平均吞吐、P95/P99、CPU、内存及 Markdown 报告。 |

一次本机快照（10 用户、每类 20 条数据、每阶段 5 秒）中，热缓存相对数据库回源的吞吐由约 `208 RPS` 提升到 `295 RPS`，P95 从 `44ms` 降至 `28ms`，P99 从 `100ms` 降至 `48ms`。该数据仅用于同机型回归对比，不代表生产容量。

分页以排序时间和 `id` 组成稳定游标，避免深分页 `OFFSET` 随偏移量增长而扫描和丢页。在每类 5000 条事务内样本上，职位、候选人、面试和通知查询均选择目标复合索引；完整计划见 [查询性能记录](docs/query_performance.md)，数值仅用于证明执行计划与回归对比。

Go/Python Relay 在 Windows Docker Desktop、14 逻辑 CPU 上各运行 3 轮，每轮 500 条事件，结果如下；完整环境和口径见 [Relay 性能报告](docs/relay_benchmark_results.md)。

| 实现 | 批大小 | 平均吞吐 (events/s) | 平均 P95/P99 (ms) | 平均 CPU | 平均内存 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Go | 10 | 8.45 | 25 / 25 | 0.47% | 6.46 MiB |
| Python | 10 | 8.27 | 25 / 25 | 2.28% | 43.45 MiB |
| Go | 50 | 30.71 | 10 / 20 | 1.26% | 7.31 MiB |
| Python | 50 | 28.29 | 25 / 25 | 5.65% | 44.05 MiB |
| Go | 100 | 42.93 | 10 / 15 | 1.58% | 7.02 MiB |
| Python | 100 | 36.63 | 25 / 25 | 9.66% | 44.36 MiB |

批大小 10 时两者都受 1 秒轮询主导；批大小提高后 Go 的吞吐、尾延迟和资源占用优势才更明显。数据仅用于同机回归，不外推为生产容量或语言极限。

## 关键一致性约束

```sql
EXCLUDE USING gist (
  interviewer_id WITH =,
  tstzrange(starts_at, ends_at, '[)') WITH &&
) WHERE (status IN ('scheduled', 'confirmed'));
```

应用层预检只用于快速返回友好错误；即使多个实例同时通过预检，最终仍只有一个重叠排期可提交，竞争请求返回 `409 Conflict`。

## 当前边界

当前版本已验证排期一致性、可靠投递和幂等消费；后台最小权限、事件严格排序和 Outbox 生命周期治理属于规模化部署前的下一阶段演进，已记录为明确的工程待办。

- 默认开发环境使用 Mailpit 接收真实 SMTP 邮件；生产环境仍需配置受信任邮件供应商、域名认证与发送配额。
- Redis 用于列表缓存、回源请求合并和限流，但不承担排期正确性；Redis 故障时列表读取降级回 PostgreSQL，排期始终由 PostgreSQL 约束裁决。
- API readiness 将 PostgreSQL 视为关键依赖；Redis 不可用时返回 `degraded` 但仍接流量，RabbitMQ 由 Outbox 解耦而不阻断同步 API。
- 默认 Compose 使用 Go Relay；Python Relay 保留在 `python-relay` profile 中用于回归对比和紧急回退，不允许两者在同一环境长期同时运行。
- 可选 Prometheus/Grafana 观测栈已预置 Relay 积压、吞吐、Confirm P95/P99、重试和断连面板，以及积压、失败率、重试、断连和目标不可达告警。启动方式、指标样例、滚动升级与 TLS/密钥建议见 [Relay 运维说明](docs/relay_operations.md)。

下一轮工程化优先级见 [工程审查记录](docs/engineering_review.md)。
