import MysApi from './mysApi.js'
import setting from './setting.js'
import fetch from 'node-fetch'

class Tools {
  get Cfg() {
    return setting.getConfig('gt') || {}
  }

  get MysApi() {
    return MysApi
  }

  /** 刷新米游社验证 */
  async bbsVerification(e, mysApi, ctx = {}) {
    const reqHeaders = ctx.challengeGame ? { 'x-rpc-challenge_game': ctx.challengeGame } : {}
    let create = await mysApi.getData('createVerification', { headers: reqHeaders })
    if (!create || create.retcode !== 0) {
      logger.error(`[GT-Manual] createVerification 失败: ${JSON.stringify(create)}`)
      return false
    }

    let verify = await this.ManualVerify(e, { uid: mysApi.uid, ...create.data })
    if (!verify) return false

    let submit = await mysApi.getData('verifyVerification', { ...verify, headers: reqHeaders })
    // 兼容部分场景米游社校验原始 32 位 challenge 而非极验 v3 返回的 34 位 challenge
    if ((!submit || submit.retcode !== 0) && create.data?.challenge && verify.geetest_challenge !== create.data.challenge) {
      logger.warn(`[GT-Manual] verifyVerification 使用34位challenge失败(retcode=${submit?.retcode})，尝试原始32位challenge`)
      submit = await mysApi.getData('verifyVerification', {
        ...verify,
        geetest_challenge: create.data.challenge,
        headers: reqHeaders
      })
    }
    if (!submit || submit.retcode !== 0) {
      logger.error(`[GT-Manual] verifyVerification 失败: ${JSON.stringify(submit)} (origChLen=${create.data?.challenge?.length}, solvedChLen=${verify.geetest_challenge?.length})`)
      return false
    }

    e.isVerify = true
    logger.mark(`[米游社验证成功][uid:${mysApi.uid}][qq:${e.user_id}]`)
    return submit?.data?.challenge || true
  }

  /** 手动验证, 返回 geetest 校验参数 */
  async ManualVerify(e, data) {
    if (!data.gt || !data.challenge || !(e?._original_reply || e?.reply)) return false

    const cfg = this.Cfg
    if (!cfg.verifyAddr) {
      logger.error('[GT-Manual] 未配置 verifyAddr')
      return false
    }

    // 清洗米游社 createVerification 返回的空 captcha_version / v4 字段，避免后端报 400 版本冲突
    const regPayload = {
      gt: data.gt,
      challenge: data.challenge,
      ...(typeof data.new_captcha === 'boolean' || [0, 1].includes(data.new_captcha) ? { new_captcha: data.new_captcha } : {}),
      ...(typeof data.success === 'boolean' || [0, 1].includes(data.success) ? { success: data.success } : {})
    }

    let res
    try {
      res = await fetch(cfg.verifyAddr, {
        method: 'post',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(regPayload)
      })
      res = await res.json()
    } catch (err) {
      logger.error('[GT-Manual] 注册验证任务失败:', err)
      return false
    }
    if (!res?.data?.link || !res?.data?.result) {
      logger.error(`[GT-Manual] 注册验证任务返回异常: ${JSON.stringify(res)}`)
      return false
    }

    // 优先使用未受 miao-plugin 单次回复拦截包装的 _original_reply，避免吞掉参数或污染 e._isReplyed
    const replyFn = e._original_reply ? e._original_reply.bind(e) : e.reply.bind(e)
    const links = [`国内: ${res.data.link}`]
    try {
      const primaryUrl = new URL(res.data.link)
      const backups = Array.isArray(cfg.backupOrigins) ? cfg.backupOrigins : []
      backups.forEach((origin) => {
        const cleanOrigin = String(origin || '').replace(/\/$/, '')
        if (cleanOrigin && cleanOrigin !== primaryUrl.origin) {
          links.push(`海外: ${cleanOrigin}${primaryUrl.pathname}${primaryUrl.search}`)
        }
      })
    } catch {}

    // 由本地逻辑控制撤回：验证结束立即撤回 + 65 秒兜底，且不误撤用户指令
    const sentMsg = await replyFn(`米游社验证码（请在60秒内任选其一打开完成）\n${links.join('\n')}`, true)
    let recalled = false
    let recallTimer
    const recallLink = async () => {
      if (recalled) return
      recalled = true
      if (recallTimer) clearTimeout(recallTimer)
      const msgId = sentMsg?.message_id
      if (!msgId) return
      try {
        if (e.group?.recallMsg) await e.group.recallMsg(msgId)
        else if (e.friend?.recallMsg) await e.friend.recallMsg(msgId)
      } catch {}
    }
    recallTimer = setTimeout(() => { void recallLink() }, 65000)
    recallTimer.unref?.()

    // 若 verifyAddr 指向本机，则轮询也优先走本机端口避免绕公网
    let resultUrl = res.data.result
    try {
      const regUrl = new URL(cfg.verifyAddr)
      if (['127.0.0.1', 'localhost', '::1'].includes(regUrl.hostname)) {
        const parsedRes = new URL(resultUrl)
        resultUrl = `${regUrl.origin}${parsedRes.pathname}${parsedRes.search}`
      }
    } catch {}

    try {
      for (let i = 0; i < 60; i++) {
        await new Promise((resolve) => setTimeout(resolve, 1500))
        let pollRes
        try {
          pollRes = await fetch(resultUrl)
        } catch (err) {
          logger.error('[GT-Manual] 轮询验证结果失败:', err)
          continue
        }
        if (pollRes.status === 410 || pollRes.status === 404) {
          return false
        }
        let validate
        try {
          validate = await pollRes.json()
        } catch {
          continue
        }
        const d = validate?.data
        if (!d || typeof d !== 'object') continue
        if (d.ok === false) {
          logger.mark(`[GT-Manual] 用户未完成验证: ${d.reason || 'failed'}${d.detail ? ` (${d.detail})` : ''}`)
          return false
        }
        const val = d.geetest_validate || d.validate
        if (val) {
          const ch = d.geetest_challenge || d.challenge || data.challenge
          const sec = d.geetest_seccode || d.seccode || `${val}|jordan`
          return {
            geetest_challenge: ch,
            geetest_validate: val,
            geetest_seccode: sec
          }
        }
      }
      return false
    } finally {
      await recallLink()
    }
  }
}

export default new Tools()
