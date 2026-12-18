export async function startVerification({ id, button, status, basePath = '', fetchImpl = fetch, loadSdk = defaultLoadSdk, sdk = globalThis } = {}) {
  let started = false, finished = false, captcha
  const setStatus = message => { status.textContent = message }
  const post = async (route, body) => {
    const response = await fetchImpl(`${basePath}/GTest/${route}/${id}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(15000) })
    if (!response.ok) throw new Error('Verification request rejected')
  }
  const formatErr = err => {
    if (!err) return ''
    if (typeof err === 'string') return err.slice(0, 180)
    const parts = [err.error_code, err.code, err.msg, err.message].filter(Boolean)
    return (parts.length ? parts.join(' | ') : String(err)).slice(0, 180)
  }
  const fail = async (reason, detail = '') => {
    if (finished) return
    finished = true; button.disabled = true
    setStatus(detail ? `验证失败（${detail}），请返回机器人获取新链接。` : '验证已结束，请返回机器人获取新链接。')
    try { await post('fail', detail ? { reason, detail } : { reason }) } catch { /* TTL remains the fallback when delivery fails. */ }
    try { captcha?.destroy?.() } catch { /* Already terminal. */ }
  }
  const onSuccess = async challenge => {
    if (finished) return
    finished = true; button.disabled = true
    let data
    try { data = captcha.getValidate() } catch { finished = false; await fail('manual_invalid_result'); return }
    if (!data) {
      finished = false
      await fail('manual_invalid_result'); return
    }
    const proof = challenge.captchaVersion === 4 ? {
      captchaVersion: 4, captchaId: challenge.captchaId,
      lotNumber: data.lot_number, captchaOutput: data.captcha_output,
      passToken: data.pass_token, genTime: data.gen_time,
    } : data
    try { await post('validate', proof); setStatus('验证已提交，请返回机器人查看业务结果。') }
    catch {
      setStatus('提交未确认，请返回机器人获取新链接。')
      try { await post('fail', { reason: 'manual_submission_failed' }) } catch { /* Never resend a proof. */ }
    }
    try { captcha?.destroy?.() } catch { /* Already terminal. */ }
  }
  const run = async () => {
    if (started || finished) return
    started = true; button.disabled = true; setStatus('正在准备验证…')
    let challenge
    try {
      // 并行领取参数与预加载极验 v3 SDK，消除串行等待
      const [response] = await Promise.all([
        fetchImpl(`${basePath}/GTest/register/${id}`, { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(15000) }),
        loadSdk(3).catch(() => {})
      ])
      if (!response.ok) throw new Error('Unavailable (' + response.status + ')')
      challenge = await response.json()
      const v4 = challenge.captchaVersion === 4
      await loadSdk(v4 ? 4 : 3)
      if (finished) return
      const initialize = v4 ? sdk.initGeetest4 : sdk.initGeetest
      if (typeof initialize !== 'function') throw new Error('SDK unavailable')
      const config = v4 ? {
        captchaId: challenge.captchaId, product: 'bind',
        onError: err => { void fail('manual_sdk_error', 'v4_init: ' + formatErr(err)) },
        ...(challenge.riskType !== undefined ? { riskType: challenge.riskType } : {}),
        ...(challenge.userInfo !== undefined ? { userInfo: challenge.userInfo } : {}),
      } : {
        gt: challenge.gt, challenge: challenge.challenge, product: 'bind',
        hideRefresh: true, new_captcha: Boolean(challenge.new_captcha ?? true), offline: challenge.success === false || challenge.success === 0,
      }
      initialize(config, instance => {
        if (finished) { instance.destroy?.(); return }
        captcha = instance
        try {
          captcha.onError(err => { void fail('manual_sdk_error', 'sdk_onError: ' + formatErr(err)) })
          captcha.onClose(() => { void fail('manual_closed') })
          if (v4) captcha.onFail(() => { void fail('manual_invalid_result') })
          captcha.onSuccess(() => { void onSuccess(challenge) })
          captcha.onReady(() => {
            if (finished) return
            setStatus('请完成弹出的验证。')
            try {
              if (v4) captcha.showCaptcha()
              else captcha.verify()
            } catch (err) { void fail('manual_sdk_error', 'verify_call: ' + formatErr(err)) }
          })
        } catch (err) { void fail('manual_sdk_error', 'bind_hooks: ' + formatErr(err)) }
      })
    } catch (err) { await fail('manual_sdk_error', 'setup: ' + formatErr(err)) }
  }
  button.addEventListener('click', run)
  // 页面加载完成后自动发起验证，免去手动点按钮延迟
  void run()
  return { fail }
}

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = src
    script.onload = resolve
    script.onerror = () => reject(new Error('load failed: ' + src))
    document.head.append(script)
  })
}

async function defaultLoadSdk(version) {
  if (version === 4) {
    if (typeof globalThis.initGeetest4 === 'function') return
    return await loadScript('https://static.geetest.com/v4/gt4.js')
  }
  if (typeof globalThis.initGeetest === 'function') return
  try {
    return await loadScript('https://static.geetest.com/static/tools/gt.js')
  } catch {
    return await loadScript('https://static.geevisit.com/static/tools/gt.js')
  }
}

if (typeof document !== 'undefined') {
  const match = location.pathname.match(/^(.*)\/GTest\/([A-Za-z0-9_-]{32})$/)
  const id = match?.[2]
  const button = document.getElementById('verify'), status = document.getElementById('status')
  if (id && button && status) void startVerification({ id, button, status, basePath: match[1] })
}
