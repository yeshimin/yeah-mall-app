import { BASE_API } from './config.js'
import { getToken, handleAuthFailure } from './auth.js'

const PENDING_INVITE_KEY = 'pendingInviteCode'

function authHeader() {
  const header = { 'Content-Type': 'application/json' }
  const token = getToken()
  if (token) {
    header.Authorization = `Bearer ${token}`
  }
  return header
}

function request(options = {}) {
  return new Promise((resolve, reject) => {
    uni.request({
      url: `${BASE_API}${options.url}`,
      method: options.method || 'GET',
      data: options.data || {},
      header: { ...authHeader(), ...(options.header || {}) },
      success: (res) => {
        const body = res.data || {}
        if (res.statusCode === 200 && body.code === 0) {
          resolve(body.data)
          return
        }
        if (res.statusCode === 401 || body.code === 401) {
          const error = new Error('AUTH_401')
          handleAuthFailure()
          reject(error)
          return
        }
        reject(new Error(body.message || '请求失败'))
      },
      fail: (error) => reject(error),
    })
  })
}

export function savePendingInviteCode(inviteCode) {
  const code = String(inviteCode || '').trim().toUpperCase()
  if (!code) return
  uni.setStorageSync(PENDING_INVITE_KEY, code)
}

export function getPendingInviteCode() {
  return String(uni.getStorageSync(PENDING_INVITE_KEY) || '').trim()
}

export function clearPendingInviteCode() {
  uni.removeStorageSync(PENDING_INVITE_KEY)
}

const MY_INVITE_KEY = 'myInviteCode'

/**
 * 缓存当前推广员自己的邀请码，供店铺页/商品页分享时携带。
 */
export function saveMyInviteCode(inviteCode) {
  const code = String(inviteCode || '').trim().toUpperCase()
  if (!code) return
  uni.setStorageSync(MY_INVITE_KEY, code)
}

/**
 * 读取缓存的自己邀请码（未开通推广员时为空串）。
 */
export function getMyInviteCode() {
  return String(uni.getStorageSync(MY_INVITE_KEY) || '').trim()
}

/**
 * 构造携带邀请码的店铺链接，按运行端返回不同形式：
 * - H5：完整网页地址（hash 路由），可直接发给好友打开
 * - 小程序：页面路径（仅分享场景使用，对外分享走原生分享卡片）
 * - App：deep link（TODO 注册 scheme 后可直接唤起）
 */
export function buildShopInviteLink(shopId, inviteCode) {
  const query = `shopId=${encodeURIComponent(shopId || '')}${inviteCode ? `&inviteCode=${encodeURIComponent(inviteCode)}` : ''}`
  let link = ''
  // #ifdef H5
  link = `${window.location.origin}${window.location.pathname}#/pages/shop/detail?${query}`
  // #endif
  // #ifdef MP-WEIXIN
  link = `/pages/shop/detail?${query}`
  // #endif
  // #ifdef APP-PLUS
  link = `yeahmall://shop?${query}`
  // #endif
  return link
}

export function captureInviteCodeFromQuery(query = {}) {
  const code = query.inviteCode || query.invite
  if (code) {
    savePendingInviteCode(code)
  }
  return String(code || '').trim().toUpperCase()
}

export function fetchDistributionCenter(shopId) {
  return request({
    url: '/app/distribution/center',
    data: shopId ? { shopId } : {},
  })
}

/**
 * 我推广的店铺列表（跨店铺，各自独立的推广数据）
 */
export function fetchMyDistributionShops() {
  return request({
    url: '/app/distribution/myShops',
  })
}

export function applyDistributionPromoter(shopId, remark = '') {
  return request({
    url: '/app/distribution/apply',
    method: 'POST',
    data: { shopId, remark },
  })
}

export function bindDistributionInvite(inviteCode, shopId) {
  const normalizedShopId = String(shopId || '').trim()
  return request({
    url: '/app/distribution/bind',
    method: 'POST',
    data: {
      inviteCode,
      ...(normalizedShopId ? { shopId: normalizedShopId } : {})
    },
  })
}

export function recordDistributionVisit(inviteCode) {
  return request({
    url: '/app/distribution/visit',
    method: 'POST',
    data: { inviteCode },
  })
}

export function fetchDistributionTeam(shopId, level) {
  return request({
    url: '/app/distribution/team',
    data: { shopId, ...(level ? { level } : {}) },
  })
}

export function fetchDistributionCommissions({ shopId, status = '', current = 1, size = 10 } = {}) {
  return request({
    url: '/app/distribution/commissions',
    data: {
      ...(shopId ? { shopId } : {}),
      ...(status ? { status } : {}),
      current,
      size,
    },
  })
}

export function fetchDistributionPayouts({ shopId, current = 1, size = 10 } = {}) {
  return request({
    url: '/app/distribution/payouts',
    data: {
      ...(shopId ? { shopId } : {}),
      current,
      size,
    },
  })
}
