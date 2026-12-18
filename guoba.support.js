import setting from './model/setting.js'
import lodash from 'lodash'
import { pluginResources } from './model/path.js'
import path from 'node:path'

export function supportGuoba() {
  return {
    pluginInfo: {
      name: 'GT-Manual-Plugin',
      title: 'GT-Manual-Plugin',
      author: '@AthenaHibou',
      authorLink: 'https://github.com/AthenaHibou',
      link: 'https://github.com/AthenaHibou/GT-Manual-Plugin',
      isV3: true,
      isV2: false,
      description: '米游社自建人工手动验证插件（仅手动过码）',
      icon: 'el:ok-sign',
      iconColor: '#d19f56',
      iconPath: path.join(pluginResources, '/img/icon.ico'),
    },
    configInfo: {
      schemas: [
        {
          field: 'gt.verify',
          label: '手动验证',
          helpMessage: '0-关闭 1-开启 2-仅原神 3-仅星铁',
          bottomHelpMessage: '是否开启 1034 / 10035 手动验证拦截',
          component: 'Select',
          componentProps: {
            options: [
              { label: '关闭', value: 0 },
              { label: '开启', value: 1 },
              { label: '仅原神', value: 2 },
              { label: '仅星铁', value: 3 },
            ],
            placeholder: '请选择手动验证模式',
          },
        },
        {
          field: 'gt.verifyAddr',
          label: '后端注册地址',
          helpMessage: '内置或自建 GT-Manual 后端的 /GTest/register 地址（建议走 127.0.0.1）',
          bottomHelpMessage: '例：http://127.0.0.1:7833/gt/GTest/register?key=随机密钥',
          component: 'Input',
          required: true,
          componentProps: {
            placeholder: '请输入验证后端注册地址',
          },
        },
        {
          field: 'gt.backupOrigins',
          label: '备用访问域名',
          helpMessage: '与后端 PUBLIC_ADDRESS 一起作为多线路发送给用户（需同步配置 backend ALLOWED_ORIGINS）',
          bottomHelpMessage: '例：https://example.com（不带路径和末尾斜杠）',
          component: 'GTags',
          componentProps: {
            allowAdd: true,
            allowDel: true,
          },
        },
        {
          field: 'gt.blackList',
          label: '黑名单QQ',
          helpMessage: '黑名单内的用户不触发手动过码，交由下一个处理器处理',
          bottomHelpMessage: '添加要跳过手动过码的 QQ 号',
          component: 'GTags',
          componentProps: {
            allowAdd: true,
            allowDel: true,
          },
        },
      ],
      getConfigData() {
        return setting.merge()
      },
      setConfigData(data, { Result }) {
        let config = {}
        for (let [keyPath, value] of Object.entries(data)) {
          lodash.set(config, keyPath, value)
        }
        config = lodash.merge({}, setting.merge(), config)
        setting.analysis(config)
        return Result.ok({}, '保存成功~')
      }
    }
  }
}
