import { Version } from './components/index.js'
import setting from "./model/setting.js";
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import chalk from 'chalk'
import { loadConfig } from './backend/lib/config.js'
import { createVerificationServer } from './backend/lib/server.js'

let ret = []

logger.info(chalk.blue(`---------=.=---------`))
logger.info(chalk.blue(`GT手动验证插件 ${Version.version} 载入成功^_^`))
logger.info(chalk.blue(`---------------------`));

if (!fs.existsSync('./plugins/GT-Manual-Plugin/config'))
  fs.mkdirSync('./plugins/GT-Manual-Plugin/config')

// 初始化配置
setting.initCfg()

// 启动内置 GT-Manual 人工验证页后端（随 Yunzai 启停）
if (!globalThis.__gtManualServer) {
  try {
    const backendRoot = fileURLToPath(new URL('./backend/', import.meta.url))
    const gtConfig = await loadConfig(backendRoot)
    const server = createVerificationServer({ config: gtConfig })
    server.on('error', (err) => {
      if (err?.code === 'EADDRINUSE') {
        logger.warn(`[GT-Manual] 端口 ${gtConfig.host}:${gtConfig.port} 已被占用，复用现有验证服务`)
      } else {
        logger.error('[GT-Manual] 本地人工验证服务异常:', err)
      }
    })
    server.listen(gtConfig.port, gtConfig.host, () => {
      logger.mark(`[GT-Manual] 本地人工验证服务已启动: http://${gtConfig.host}:${gtConfig.port}${gtConfig.basePath} -> ${gtConfig.publicAddress}${gtConfig.basePath}`)
    })
    globalThis.__gtManualServer = server
  } catch (err) {
    logger.error('[GT-Manual] 启动内置人工验证服务失败:', err)
  }
}

const files = fs
  .readdirSync('./plugins/GT-Manual-Plugin/apps')
  .filter((file) => file.endsWith('.js'))

files.forEach((file) => {
  ret.push(import(`./apps/${file}`))
})

ret = await Promise.allSettled(ret)

let apps = {}
for (let i in files) {
  let name = files[i].replace('.js', '')

  if (ret[i].status != 'fulfilled') {
    logger.error(`载入插件错误：${logger.red(name)}`)
    logger.error(ret[i].reason)
    continue
  }
  apps[name] = ret[i].value[Object.keys(ret[i].value)[0]]
}
export { apps }
