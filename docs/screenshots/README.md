# 截图采集说明

## 在线前端演示

新版截图采集自 [HireFlow GitHub Pages](https://zhangbeimiao.github.io/HireFlow/)。页面使用虚构的职位、候选人、面试和通知数据。

| 文件 | 页面内容 |
| --- | --- |
| [岗位门户](frontend-job-portal.jpg) | 职位搜索、行业分类和示例岗位。 |
| [招聘工作台](frontend-workbench.jpg) | 招聘概览、职位与候选人列表。 |
| [ATS 详情与审计时间线](frontend-ats-audit.jpg) | 候选人申请、面试轮次和示例阶段变更。 |
| [面试日历与通知中心](frontend-calendar-notifications.jpg) | 日历中的示例排期和站内通知。 |

## 本地 Docker Compose 验收

下方保留历史验收截图。截图前请确认浏览器、终端和 Docker Desktop 中没有 Token、密码、绝对本地路径或个人邮箱。

若新开的 PowerShell 窗口无法识别 `docker`，先执行：

```powershell
$env:Path += ";C:\Program Files\Docker\Docker\resources\bin"
```

历史验收证据：

| 文件名 | 操作 | 证明点 |
| --- | --- | --- |
| [申请详情](01-ats-audit-timeline.jpg) | 打开申请详情 | Application 状态、版本、负责人及审计时间线。 |
| [招聘工作台](02-workbench.jpg) | 打开招聘工作台 | 职位、候选人、申请和系统状态的聚合视图。 |
| [排期冲突](03-scheduling-conflict.jpg) | 对已占用时段再次排期 | 数据库最终裁决使接口返回 `409 Conflict`。 |
| [Prometheus 指标](04-prometheus-metrics.jpg) | 打开 `http://localhost:8000/metrics` | HTTP、依赖和业务指标可供 Prometheus 采集。 |

历史截图来自本地 Docker Compose 验收，使用测试数据，已于 2026-11-09 完成脱敏复核。
