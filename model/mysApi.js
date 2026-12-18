import md5 from 'md5'
import crypto from 'node:crypto'
import fetch from 'node-fetch'

export default class MysApi {
  constructor(uid, cookie, option = {}) {
    this.uid = uid
    this.cookie = cookie
    this.option = { ...option }
    this.game = option.game || 'gs'
    this.server = this.getServer()
    this._device = option.device_id || this.getGuid()
  }

  urlMap(data) {
    let hostRecord = 'https://api-takumi-record.mihoyo.com/'
    let hostPublicData = 'https://public-data-api.mihoyo.com/'
    return {
      getFp: {
        url: `${hostPublicData}device-fp/api/getFp`,
        body: {
          seed_id: crypto.randomBytes(8).toString('hex'),
          device_id: this._device.toUpperCase(),
          platform: '1',
          seed_time: String(Date.now()),
          ext_fields: JSON.stringify({
            proxyStatus: '0',
            model: 'iPhone12,5',
            osVersion: '17.0.2',
            IDFV: this._device.toUpperCase()
          }),
          app_name: 'bbs_cn',
          device_fp: '38d7ee834d1e9'
        }
      },
      createVerification: {
        url: `${hostRecord}game_record/app/card/wapi/createVerification`,
        query: 'is_high=true'
      },
      verifyVerification: {
        url: `${hostRecord}game_record/app/card/wapi/verifyVerification`,
        body: {
          geetest_challenge: data.geetest_challenge || data.challenge,
          geetest_validate: data.geetest_validate || data.validate,
          geetest_seccode: data.geetest_seccode || data.seccode || `${data.geetest_validate || data.validate}|jordan`
        }
      }
    }
  }

  getUrl(type, data = {}) {
    let urlMap = this.urlMap(data)
    if (!urlMap[type]) return false

    let { url, query = '', body = '' } = urlMap[type]

    if (query) url += `?${query}`
    if (body) body = JSON.stringify(body)

    let headers = this.getHeaders(query, body)
    return { url, headers, body }
  }

  getServer() {
    let uid = this.uid
    this.isSr = this.game === 'sr'
    switch (String(uid)[0]) {
      case '5':
        return this.isSr ? 'prod_qd_cn' : 'cn_qd01'
      case '6':
        return this.isSr ? 'prod_official_usa' : 'os_usa'
      case '7':
        return this.isSr ? 'prod_official_euro' : 'os_euro'
      case '8':
        return this.isSr ? 'prod_official_asia' : 'os_asia'
      case '9':
        return this.isSr ? 'prod_official_cht' : 'os_cht'
      default:
        return this.isSr ? 'prod_gf_cn' : 'cn_gf01'
    }
  }

  async getData(type, data = {}) {
    if (!this._device_fp && type !== 'getFp') {
      const fpRes = await this.getData('getFp')
      this._device_fp = fpRes?.data?.device_fp || ''
    }

    let { url, headers, body } = this.getUrl(type, data)
    if (!url) return false

    headers.Cookie = this.cookie
    if (this._device_fp && type !== 'getFp') {
      headers['x-rpc-device_fp'] = this._device_fp
    }
    if (data.headers) {
      headers = { ...headers, ...data.headers }
    }

    let param = {
      headers,
      timeout: 10000,
      method: body ? 'post' : 'get',
      ...(body ? { body } : {})
    }

    let response
    try {
      response = await fetch(url, param)
    } catch (error) {
      logger.error(error.toString())
      return false
    }

    if (!response.ok) return false
    const res = await response.json()
    if (!res) return false
    res.api = type
    return res
  }

  getHeaders(query = '', body = '') {
    const challengeGame = this.game === 'zzz' ? '8' : this.game === 'sr' ? '6' : '2'
    return {
      'x-rpc-device_id': this._device,
      'x-rpc-app_version': '2.73.1',
      'x-rpc-client_type': '5',
      'x-rpc-challenge_game': challengeGame,
      'User-Agent': `Mozilla/5.0 (Linux; Android 12; ${this._device}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/111.0.5563.116 Mobile Safari/537.36 miHoYoBBS/2.73.1`,
      'X-Requested-With': 'com.mihoyo.hyperion',
      Origin: 'https://act.mihoyo.com',
      Referer: 'https://act.mihoyo.com/',
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      DS: this.getDs(query, body)
    }
  }

  getDs(q = '', b = '') {
    let n = 'xV8v4Qu54lUKrEYFZkJhB8cuOh9Asafs'
    let t = Math.round(Date.now() / 1000)
    let r = Math.floor(Math.random() * 900000 + 100000)
    let DS = md5(`salt=${n}&t=${t}&r=${r}&b=${b}&q=${q}`)
    return `${t},${r},${DS}`
  }

  getGuid() {
    return crypto.randomUUID()
  }
}
