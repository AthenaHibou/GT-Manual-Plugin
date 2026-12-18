# GT-Manual-Plugin

面向 `TRSS-Yunzai` / `Miao-Yunzai` 的**自建人工手动验证插件**（已移除第三方公益站与手动签到功能，仅保留纯手动过码，内置轻量单文件人工验证页后端）。

## 核心特性

- **内置人工验证后端**：随 Yunzai 自动启停（默认监听 `127.0.0.1:7833`），零 Python / Redis / WebSocket 依赖，无需额外守护进程。
- **全局接管 `mys.req.err`**：自动拦截米游社 `1034` / `10035` / `5003` 验证码，补齐 `x-rpc-challenge_game`、`x-rpc-device_id`、`Origin/Referer` 与 34/32 位 `geetest_challenge` 兼容，过码后自动带 `x-rpc-challenge` 重放原请求。
- **单文件极速加载**：HTML 内联 CSS / JS（配合随机 CSP `nonce`）与 `data:,` favicon，并行预加载极验 SDK 并自动弹出滑块。
- **支持双线路链接**：支持配置主域名（`PUBLIC_ADDRESS`）与备用域名（`backupOrigins` + `ALLOWED_ORIGINS`），如国内穿透 + 海外隧道同时下发。
- **完成后即刻撤回**：用户完成或关闭验证后立即撤回验证链接消息（并保留 65 秒兜底自动撤回），不误撤用户原指令。
- **支持锅巴（Guoba）面板配置**。

## 安装

在 Yunzai 根目录执行：

```bash
git clone --depth=1 https://github.com/AthenaHibou/GT-Manual-Plugin.git ./plugins/GT-Manual-Plugin/
pnpm install --filter=gt-manual-plugin
```

## 配置说明

### 1. 后端配置（`backend/config/`）

参考 `backend/config/default_config/` 创建以下两个文件（已加入 `.gitignore`，不会被提交）：

`backend/config/config/http.yaml`：

```yaml
HOST: '127.0.0.1'
HTTP_PORT: 7833
PUBLIC_ADDRESS: 'https://primary.example.com'
BASE_PATH: '/gt'
ALLOWED_ORIGINS:
  - 'https://backup.example.com'
```

`backend/config/page/GTest.yaml`：

```yaml
REGISTER_KEY: '替换为高强度随机密钥'
TTL_MS: 75000
RESULT_TTL_MS: 30000
MAX_TASKS: 1000
ICP_NUMBER: ''
```

### 2. 插件配置（`config/gt.yaml`）

```yaml
verify: 1
verifyAddr: 'http://127.0.0.1:7833/gt/GTest/register?key=与上面一致的随机密钥'
backupOrigins:
  - 'https://backup.example.com'
blackList: []
```

### 3. Nginx 反向代理示例

```nginx
# 屏蔽公网直接注册任务（机器人走本机 127.0.0.1:7833 注册）
location = /gt/GTest/register {
    return 403;
}

location /gt {
    proxy_pass http://127.0.0.1:7833;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto https;
    proxy_redirect off;
}
```

## 常用指令

- `#GT验证`：手动刷新一次米游社验证
- `#GT帮助`：查看帮助图
- `#GT更新` / `#GT强制更新`：拉取插件更新（仅主人）

## 致谢

- 插件框架改造自 `sky-summer/GT-Manual-Plugin`
- 内置人工验证页后端改造自 `MOPELotus/GT-Manual`
