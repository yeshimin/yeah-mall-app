// 认证相关工具函数
import wsManager from './websocket.js';

/**
 * 解析JWT token获取payload
 * @param {string} token JWT token
 * @returns {object|null} 解析后的payload对象
 */
function parseJwt(token) {
	try {
		const base64Url = token.split('.')[1]
		const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
		const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
			return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
		}).join(''))
		
		return JSON.parse(jsonPayload)
	} catch (error) {
		console.error('解析JWT token失败', error)
		return null
	}
}

/**
 * 检查用户是否已登录
 * @returns {boolean} 是否已登录
 */
export function isAuthenticated() {
	const token = uni.getStorageSync('token')
	return !!token
}

/**
 * 获取用户ID
 * @returns {string|null} 用户ID
 */
export function getUserId() {
	// 首先尝试从本地存储获取userId
	let userId = uni.getStorageSync('userId')
	if (userId) {
		return userId
	}
	
	// 如果本地存储中没有userId，尝试从token中解析
	const token = uni.getStorageSync('token')
	if (token) {
		const payload = parseJwt(token)
		if (payload && payload.aud) {
			// 保存userId到本地存储以便下次直接获取
			uni.setStorageSync('userId', payload.aud)
			return payload.aud
		}
	}
	
	return null
}

/**
 * 获取认证token
 * @returns {string|null} 认证token
 */
export function getToken() {
	return uni.getStorageSync('token') || null
}

/**
 * 清除认证信息
 */
export function clearAuthInfo() {
	uni.removeStorageSync('token')
	uni.removeStorageSync('userId')
	// 关闭 WebSocket 连接
	wsManager.close()
}

/**
 * 认证失败跳转登录页的防重入标记。
 * token 过期时一个页面常有多个并发请求同时返回 401，会重复调用本函数。
 */
let authFailureRedirecting = false

/**
 * 判断当前栈顶是否已是登录页
 */
function isTopPageLogin() {
	const pages = getCurrentPages()
	const top = pages[pages.length - 1]
	return Boolean(top && top.route === 'pages/login/index')
}

/**
 * 处理认证失败
 * @param {Function} callback 回调函数
 * @param {string} redirect 登录后跳转的页面路径
 */
export function handleAuthFailure(callback, redirect) {
	// 清除本地认证信息
	clearAuthInfo()

	// 执行回调函数（如果提供），防重入不影响各请求自身的清理
	if (typeof callback === 'function') {
		callback()
	}

	// 已有跳转在进行，或栈顶已是登录页时不再重复压栈
	if (authFailureRedirecting || isTopPageLogin()) {
		return
	}
	authFailureRedirecting = true

	// 显示提示信息
	uni.showToast({
		title: '请先登录',
		icon: 'none'
	})

	// 跳转到登录页面
	setTimeout(() => {
		// 等待 toast 期间可能已经通过其他途径进入登录页，再次确认避免重复压栈
		if (isTopPageLogin()) {
			authFailureRedirecting = false
			return
		}
		uni.navigateTo({
			url: redirect
				? `/pages/login/index?redirect=${encodeURIComponent(redirect)}`
				: '/pages/login/index',
			complete: () => {
				authFailureRedirecting = false
			}
		})
	}, 1000)
}

/**
 * 可匿名浏览的公开页面（后端对应 @PublicAccess 接口）。
 * "先逛逛"仅在登录页下方是这些页面时退回原页面，其余回首页，
 * 避免退回需登录页后再次 401 被弹回登录页形成循环。
 */
const PUBLIC_ROUTES = new Set([
	'pages/index/index',
	'pages/category/category',
	'pages/product/list',
	'pages/product/detail',
	'pages/product/reviews',
	'pages/shop/list',
	'pages/shop/detail',
	'pages/seckill/list',
	'pages/seckill/product-list',
	'pages/group-buy/list',
	'pages/group-buy/product-list',
	'pages/points-mall/list',
	'pages/points-mall/detail',
	'pages/coupons/center',
	'pages/profile/about',
	'pages/profile/privacy'
])

/**
 * 跳过登录直接浏览。
 * 页面栈下方是公开页时按登录页深度一次性退回原页面，否则回首页。
 */
export function skipAuthToBrowse() {
	const pages = getCurrentPages()
	if (!pages.length) {
		uni.switchTab({ url: '/pages/index/index' })
		return
	}

	// 统计栈顶连续的登录/注册页数量（并发 401 可能压入多个登录页）
	let authDepth = 0
	for (let i = pages.length - 1; i >= 0; i--) {
		const route = pages[i].route
		if (route === 'pages/login/index' || route === 'pages/register/index') {
			authDepth++
		} else {
			break
		}
	}

	const belowIndex = pages.length - 1 - authDepth
	const belowRoute = belowIndex >= 0 ? pages[belowIndex].route : ''

	if (belowRoute && PUBLIC_ROUTES.has(belowRoute)) {
		if (authDepth > 0) {
			uni.navigateBack({ delta: authDepth })
		} else {
			uni.navigateBack()
		}
		return
	}

	// 下方是需登录页（订单/购物车/我的等）或登录页就是首屏：回首页
	uni.switchTab({ url: '/pages/index/index' })
}

/**
 * 发送带认证的请求
 * @param {Object} options 请求选项
 * @param {Function} successCallback 成功回调
 * @param {Function} errorCallback 错误回调
 * @param {string} redirect 登录后跳转的页面路径
 */
export function authRequest(options, successCallback, errorCallback, redirect) {
	// 添加认证头
	const token = getToken()
	if (token) {
		options.header = options.header || {}
		options.header['Authorization'] = `Bearer ${token}`
	}
	
	// 发送请求
	uni.request({
		...options,
		success: (res) => {
			// 检查认证失败
			if (res.statusCode === 401 || (res.data && res.data.code === 401)) {
				handleAuthFailure(null, redirect)
				if (typeof errorCallback === 'function') {
					errorCallback(res)
				}
				return
			}
			
			// 调用成功回调
			if (typeof successCallback === 'function') {
				successCallback(res)
			}
		},
		fail: (err) => {
			// 调用错误回调
			if (typeof errorCallback === 'function') {
				errorCallback(err)
			}
		}
	})
}

export default {
	isAuthenticated,
	getUserId,
	getToken,
	clearAuthInfo,
	handleAuthFailure,
	skipAuthToBrowse,
	authRequest
}