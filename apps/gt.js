import Tools from "../model/sign&&verify.js"

export class bbsVerification extends plugin {
  constructor() {
    super({
      name: "GT插件",
      priority: -1145,
      namespace: "GT插件",
      handler: [
        {
          key: "mys.req.err",
          dsc: "mys请求错误处理",
          fn: "mysReqErrHandler"
        }
      ],
      rule: [
        {
          reg: "^#(GT|gt)验证$",
          dsc: "手动刷新米游社验证",
          fnc: "bbsVerify"
        }
      ]
    })
  }

  async mysReqErrHandler(e, options, reject) {
    let { mysApi, type, data } = options
    let retcodeError = [1034, 5003, 10035]
    let cfg = Tools.Cfg
    const blackList = Array.isArray(cfg.blackList) ? cfg.blackList.map(String) : []

    if (
      blackList.includes(String(e.user_id)) ||
      !(cfg.verify && cfg.verifyAddr) ||
      (cfg.verify == 3 && !e.isSr) ||
      (cfg.verify == 2 && e.isSr) ||
      !retcodeError.includes(options.res.retcode)
    ) return reject()

    // 若同一条指令上一步已尝试验证且失败，避免连续请求（如 characterDetail）反复弹窗
    if (e._gtVerifyFailed) return options.res

    const game = e?.game || mysApi?.game || (e?.isSr || mysApi?.isSr ? "sr" : "gs")
    const challengeGame = game === "zzz" ? "8" : game === "sr" ? "6" : "2"

    /** 本轮指令已通过验证，直接带 challenge 重试一次 */
    if (e.isVerify) {
      const retryData = {
        ...(data || {}),
        headers: {
          ...(data?.headers || {}),
          ...(e._gtChallenge ? { "x-rpc-challenge": e._gtChallenge } : {}),
          "x-rpc-challenge_game": challengeGame
        }
      }
      return await mysApi.getData(type, retryData)
    }

    mysApi.getUrl = (...args) => this.getUrl.apply(mysApi, args)

    let challenge = await Tools.bbsVerification(e, mysApi, { game, challengeGame })
    if (!challenge) {
      e._gtVerifyFailed = true
      logger.error(`[米游社验证失败][uid:${e.uid || mysApi.uid}][qq:${e.user_id}]`)
      return options.res
    }

    e._gtChallenge = typeof challenge === "string" ? challenge : ""
    if (options.OnlyGtest) return true

    const retryData = {
      ...(data || {}),
      headers: {
        ...(data?.headers || {}),
        ...(e._gtChallenge ? { "x-rpc-challenge": e._gtChallenge } : {}),
        "x-rpc-challenge_game": challengeGame
      }
    }
    return await mysApi.getData(type, retryData)
  }

  getUrl(type, data = {}) {
    let urlMap = {
      ...this.apiTool.getUrlMap({ ...data, deviceId: this.device }),
      createVerification: {
        url: "https://api-takumi-record.mihoyo.com/game_record/app/card/wapi/createVerification",
        query: "is_high=true"
      },
      verifyVerification: {
        url: "https://api-takumi-record.mihoyo.com/game_record/app/card/wapi/verifyVerification",
        body: {
          geetest_challenge: data.geetest_challenge || data.challenge,
          geetest_validate: data.geetest_validate || data.validate,
          geetest_seccode: data.geetest_seccode || data.seccode || `${data.geetest_validate || data.validate}|jordan`
        }
      }
    }
    if (!urlMap[type]) return false

    let { url, query = "", body = "" } = urlMap[type]

    if (query) url += `?${query}`
    if (body) body = JSON.stringify(body)

    let headers = this.getHeaders(query, body)
    const game = this.game || (this.isSr ? "sr" : "gs")
    const challengeGame = game === "zzz" ? "8" : game === "sr" ? "6" : "2"

    if (type === "createVerification" || type === "verifyVerification") {
      headers["x-rpc-app_version"] = "2.73.1"
      headers["x-rpc-client_type"] = "5"
      headers["x-rpc-challenge_game"] = challengeGame
      if (this.device) headers["x-rpc-device_id"] = this.device
      headers["Origin"] = "https://act.mihoyo.com"
      headers["Referer"] = "https://act.mihoyo.com/"
      headers["User-Agent"] = `Mozilla/5.0 (Linux; Android 12; ${this.device}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.5563.116 Mobile Safari/537.36 miHoYoBBS/2.73.1`
      if (body) headers["Content-Type"] = "application/json"
    } else if (this.isSr) {
      headers["x-rpc-challenge_game"] = "6"
    }

    return { url, headers, body }
  }

  async bbsVerify(e) {
    let user = await e.runtime.NoteUser.create(e.user_id)
    let mysUser = user.getMysUser()
    if (!user.hasCk || !mysUser) {
      await e.reply("请先绑定cookie", true)
      return
    }
    let mysApi = new Tools.MysApi(mysUser.uid, mysUser.ck, { device_id: mysUser.device })
    let verify = await Tools.bbsVerification(e, mysApi, { game: "gs", challengeGame: "2" })
    if (!verify) {
      await e.reply("米游社验证失败!", true)
      logger.error(`[米游社验证失败][uid:${mysApi.uid}][qq:${e.user_id}]`)
      return
    }
    await e.reply("米游社验证成功!", true)
  }
}
