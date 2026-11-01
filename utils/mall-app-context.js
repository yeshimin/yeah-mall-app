import { BASE_API } from './config.js'

const HEADER_APP_TARGET = 'X-Mall-App-Target'
const STORAGE_KEY = 'yeah-mall-app-context'
const PLATFORM_TARGET = 'platform'
const ERROR_REASON_INVALID_TARGET = 'INVALID_TARGET'
const ERROR_REASON_UNAVAILABLE = 'UNAVAILABLE'

const rawTarget = import.meta.env.VITE_MALL_APP_TARGET || PLATFORM_TARGET
export const MALL_APP_TARGET = String(rawTarget).trim() || PLATFORM_TARGET

let context = null
let loadingPromise = null
let loadError = null
let contextValidated = false
let interceptorInstalled = false

export function isShopAppBuild() {
  return MALL_APP_TARGET.toLowerCase() !== PLATFORM_TARGET
}

function targetsMatch(left, right) {
  return String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase()
}

function isExpectedContext(value) {
  if (!value || value.available === false) {
    return false
  }
  if (isShopAppBuild()) {
    return value.appMode === 'SHOP' && targetsMatch(value.appTarget, MALL_APP_TARGET)
  }
  return value.appMode === 'PLATFORM' && targetsMatch(value.appTarget, PLATFORM_TARGET)
}

function createContextError(message, reason) {
  const error = new Error(message)
  error.mallAppContextReason = reason
  return error
}

function clearCachedContext() {
  context = null
  uni.removeStorageSync(STORAGE_KEY)
}

export function isMallAppContextInvalidError(error) {
  return error?.mallAppContextReason === ERROR_REASON_INVALID_TARGET
}

export function getMallAppContext() {
  if (context) {
    return context
  }
  const stored = uni.getStorageSync(STORAGE_KEY)
  if (isExpectedContext(stored)) {
    context = stored
  }
  return context
}

export function getMallAppContextError() {
  return loadError
}

export function installMallAppRequestInterceptor() {
  if (interceptorInstalled) {
    return
  }
  const injectTarget = (args = {}) => {
    if (!String(args.url || '').startsWith(BASE_API)) {
      return
    }
    args.header = {
      ...(args.header || {}),
      [HEADER_APP_TARGET]: MALL_APP_TARGET
    }
  }
  uni.addInterceptor('request', { invoke: injectTarget })
  uni.addInterceptor('uploadFile', { invoke: injectTarget })
  interceptorInstalled = true
}

export function ensureMallAppContext(force = false) {
  if (!force && context && contextValidated) {
    return Promise.resolve(context)
  }
  if (loadingPromise) {
    return loadingPromise
  }

  loadError = null
  contextValidated = false
  loadingPromise = new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}/app/context`,
      method: 'GET',
      success: (res) => {
        if (res.statusCode === 200 && res.data && res.data.code === 0 && isExpectedContext(res.data.data)) {
          context = res.data.data
          contextValidated = true
          uni.setStorageSync(STORAGE_KEY, context)
          resolve(context)
          return
        }
        const responseContext = res.data?.data
        const invalidTarget = res.statusCode === 200 && res.data?.code === 0
        loadError = createContextError(
          responseContext?.unavailableReason || (res.data && res.data.message) || '商城配置加载失败',
          invalidTarget ? ERROR_REASON_INVALID_TARGET : ERROR_REASON_UNAVAILABLE
        )
        if (invalidTarget) {
          clearCachedContext()
        }
        reject(loadError)
      },
      fail: (error) => {
        loadError = createContextError(
          error?.errMsg || error?.message || '商城配置加载失败',
          ERROR_REASON_UNAVAILABLE
        )
        reject(loadError)
      },
      complete: () => {
        loadingPromise = null
      }
    })
  })
  return loadingPromise
}
