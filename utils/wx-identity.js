import { BASE_API } from './config.js'

let bindingPromise = null

/**
 * 将当前微信小程序身份绑定到已登录的手机号会员账号。
 */
export function bindCurrentWxIdentity() {
  const token = uni.getStorageSync('token')
  if (!token) {
    return Promise.resolve(false)
  }
  if (bindingPromise) {
    return bindingPromise
  }

  // #ifdef MP-WEIXIN
  bindingPromise = new Promise((resolve, reject) => {
    uni.login({
      provider: 'weixin',
      success: ({ code }) => {
        if (!code) {
          reject(new Error('微信登录凭证为空'))
          return
        }
        uni.request({
          url: `${BASE_API}/app/auth/bindWxIdentity`,
          method: 'POST',
          header: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          data: { code },
          success: (res) => {
            if (res.statusCode === 200 && res.data?.code === 0) {
              resolve(true)
              return
            }
            reject(new Error(res.data?.message || '微信身份绑定失败'))
          },
          fail: reject
        })
      },
      fail: reject
    })
  }).finally(() => {
    bindingPromise = null
  })
  return bindingPromise
  // #endif

  // #ifndef MP-WEIXIN
  return Promise.resolve(false)
  // #endif
}
