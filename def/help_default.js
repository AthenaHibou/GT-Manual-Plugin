/*
 * 如需自定义可将此文件复制到 config 目录并重命名为 help.js
 */

export const helpCfg = {
  title: 'GT帮助',
  subTitle: '米游社自建手动验证',
  colCount: 2,
  colWidth: 280,
  theme: 'all',
  themeExclude: ['default'],
  bgBlur: true
}

export const helpList = [
  {
    group: '手动验证功能',
    list: [
      {
        icon: 71,
        title: '自动拦截 1034 / 10035',
        desc: '查询遇到验证码时自动推送自建验证链接，完成后立即撤回并续拉数据'
      },
      {
        icon: 71,
        title: '#GT验证',
        desc: '手动触发一次米游社人机验证'
      }
    ]
  },
  {
    group: '管理命令（仅主人）',
    auth: 'master',
    list: [
      {
        icon: 85,
        title: '#GT(强制)更新',
        desc: '拉取插件更新'
      }
    ]
  }
]
