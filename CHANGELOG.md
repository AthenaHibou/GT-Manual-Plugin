# 2.0.0

* 独立维护重构：彻底移除第三方公益站切换、多接口列表与手动签到 WebSocket 功能，仅保留纯手动过码
* 内置 `MOPELotus/GT-Manual` 人工验证页后端，随 Yunzai 自动启停
* 适配米游社新版本验证头（`x-rpc-challenge_game`、`x-rpc-device_id`、`Origin/Referer`）、清洗空 `captcha_version`、兼容 34/32 位 challenge 及重放携带 `x-rpc-challenge`
* 验证页单文件内联优化（CSS/JS/favicon + CSP nonce + 极验 SDK 并行预加载 + 打开自动弹滑块）
* 支持国内/海外双线路链接下发与验证完成即刻自动撤回
