<template>
	<view class="auth-page">
		<view class="auth-brand">
			<image v-if="shopApp && brandLogo" class="auth-mark auth-logo" :src="brandLogo" mode="aspectFill" />
			<view v-else class="auth-mark">{{ brandInitial }}</view>
			<view class="auth-brand-copy"><text>{{ brandName }}</text><text>{{ brandTagline }}</text></view>
		</view>
		<view class="auth-intro">
			<text class="auth-eyebrow">WELCOME BACK</text>
			<text class="auth-title">欢迎回来</text>
			<text class="auth-subtitle">登录后继续浏览商品并管理你的订单</text>
		</view>
		<view class="auth-form">
			<text class="field-label">手机号</text>
			<view class="auth-field" :class="{ focused: activeField === 'mobile' }">
				<view class="field-icon user-icon"></view>
				<input v-model="mobile" class="field-input" type="number" maxlength="11" confirm-type="next" placeholder="请输入手机号" @focus="activeField = 'mobile'" @blur="activeField = ''" />
			</view>
			<text class="field-label code-label">验证码</text>
			<view class="code-row">
				<view class="auth-field code-field" :class="{ focused: activeField === 'code' }">
					<view class="field-icon check-icon"></view>
					<input v-model="smsCode" class="field-input" type="number" maxlength="6" confirm-type="done" placeholder="请输入验证码" @focus="activeField = 'code'" @blur="activeField = ''" @confirm="handleLogin" />
				</view>
				<button class="code-btn" :disabled="sendingCode || countdown > 0" @click="sendCode">
					{{ countdown === 0 ? '获取验证码' : `${countdown}s 后重试` }}
				</button>
			</view>
		</view>
		<view class="auth-agreement" @click="accepted = !accepted">
			<view class="agreement-check" :class="{ active: accepted }"><text v-if="accepted" class="agreement-tick">✓</text></view>
			<text>我已阅读并同意</text>
			<navigator class="agreement-link" url="/pages/profile/about?type=legal" @click.stop>服务协议与隐私政策</navigator>
		</view>
		<button class="auth-submit" :disabled="loggingIn" @click="handleLogin">{{ loggingIn ? '登录中...' : '登录' }}</button>
		<view class="auth-skip" role="button" hover-class="auth-skip--pressed" @click="handleSkip">先逛逛，稍后登录</view>
		<view class="auth-switch"><text>还没有会员账号？</text><navigator url="/pages/register/index">立即注册</navigator></view>
	</view>
</template>
	
<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { skipAuthToBrowse } from '@/utils/auth.js'
import { ensureMallAppContext, getMallAppContext, isShopAppBuild } from '@/utils/mall-app-context.js'
import wsManager from '@/utils/websocket.js'
import { bindCurrentWxIdentity } from '@/utils/wx-identity.js'
import { recordAcceptedLegalDocuments } from '@/utils/api.js'
import {
  captureInviteCodeFromQuery,
  clearPendingInviteCode,
  getPendingInviteCode
} from '@/utils/distribution.js'

const TAB_BAR_PAGES = new Set([
  '/pages/index/index',
  '/pages/category/category',
  '/pages/cart/cart',
  '/pages/profile/profile'
])

const mobile = ref('')
const smsCode = ref('')
const sendingCode = ref(false)
const countdown = ref(0)
const redirectUrl = ref('')
const accepted = ref(false)
const activeField = ref('')
const loggingIn = ref(false)
const shopApp = isShopAppBuild()
const mallAppContext = ref(getMallAppContext())
const brandName = computed(() => shopApp ? (mallAppContext.value?.shopName || '品牌商城') : 'YEAH MALL')
const brandTagline = computed(() => shopApp ? '生活好物，认真挑选' : 'SIMPLE COMMERCE')
const brandInitial = computed(() => String(brandName.value || 'Y').slice(0, 1).toUpperCase())
const brandLogo = computed(() => shopApp && mallAppContext.value?.shopLogo ? getStoragePreviewUrl(mallAppContext.value.shopLogo) : '')

let timer = null

function clearTimer() {
  if (!timer) {
    return
  }

  clearInterval(timer)
  timer = null
}

function validateMobile() {
  if (!mobile.value) {
    uni.showToast({
      title: '请输入手机号',
      icon: 'none'
    })
    return false
  }

  const reg = /^1[3-9]\d{9}$/
  if (!reg.test(mobile.value)) {
    uni.showToast({
      title: '手机号格式不正确',
      icon: 'none'
    })
    return false
  }

  return true
}

function startCountdown() {
  countdown.value = 60
  clearTimer()

  timer = setInterval(() => {
    if (countdown.value > 0) {
      countdown.value -= 1
      return
    }

    clearTimer()
  }, 1000)
}

function persistUserInfo(token) {
  uni.setStorageSync('token', token)

  try {
    const base64Url = token.split('.')[1]
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
    const jsonPayload = decodeURIComponent(
      atob(base64).split('').map((char) => {
        return `%${(`00${char.charCodeAt(0).toString(16)}`).slice(-2)}`
      }).join('')
    )
    const payload = JSON.parse(jsonPayload)

    if (payload && payload.aud) {
      uni.setStorageSync('userId', payload.aud)
    }
  } catch (error) {
    console.error('解析 token 失败', error)
  }
}

function navigateAfterLogin() {
  const currentRedirect = redirectUrl.value
  const pages = getCurrentPages()

  // 统计栈顶连续的登录页数量：token 过期时并发 401 可能压入多个登录页，
  // 只回退一层会停在另一个登录页上。
  let loginDepth = 0
  for (let i = pages.length - 1; i >= 0; i--) {
    if (pages[i].route === 'pages/login/index') loginDepth++
    else break
  }
  const belowCount = pages.length - loginDepth

  if (currentRedirect) {
    const redirectPath = currentRedirect.split('?')[0]
    const gotoTarget = () => {
      if (TAB_BAR_PAGES.has(redirectPath)) {
        uni.switchTab({ url: redirectPath })
      } else {
        uni.redirectTo({ url: currentRedirect })
      }
    }
    if (loginDepth > 1 && belowCount > 0) {
      // 先退掉多余的登录页，只留一层由 redirectTo 替换，避免返回时又见到登录页
      uni.navigateBack({ delta: loginDepth - 1, complete: gotoTarget })
    } else {
      gotoTarget()
    }
    return
  }

  if (loginDepth > 1) {
    if (belowCount > 0) {
      // 一次性退掉全部重复登录页，回到登录前的业务页面
      uni.navigateBack({ delta: loginDepth })
    } else {
      uni.switchTab({ url: '/pages/index/index' })
    }
    return
  }

  if (pages.length > 1) {
    uni.navigateBack()
    return
  }

  uni.switchTab({ url: '/pages/index/index' })
}

function handleSkip() {
  // 跳过登录：原页面可匿名浏览则退回原页面，否则回首页。
  // 不清理 pendingInviteCode，之后登录/注册仍会带上并绑定邀请关系。
  skipAuthToBrowse()
}

function sendCode() {
  if (!validateMobile() || sendingCode.value || countdown.value > 0) {
    return
  }

  sendingCode.value = true
  uni.request({
    url: `${BASE_API}/app/auth/sendSmsCode`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      mobile: mobile.value
    },
    success: (res) => {
      if (res.data && res.data.code === 0) {
        uni.showToast({
          title: '验证码已发送',
          icon: 'success'
        })
        startCountdown()
        return
      }

      uni.showToast({
        title: (res.data && res.data.message) || '发送失败',
        icon: 'none'
      })
    },
    fail: (error) => {
      console.error('发送验证码失败', error)
      uni.showToast({
        title: '发送失败，请稍后重试',
        icon: 'none'
      })
    },
    complete: () => {
      sendingCode.value = false
    }
  })
}

function handleLogin() {
  if (loggingIn.value) {
    return
  }
  if (!validateMobile()) {
    return
  }

  if (!smsCode.value) {
    uni.showToast({
      title: '请输入验证码',
      icon: 'none'
    })
    return
  }

  if (!accepted.value) {
    uni.showToast({ title: '请先阅读并同意服务协议与隐私政策', icon: 'none' })
    return
  }

  loggingIn.value = true
  uni.request({
    url: `${BASE_API}/app/auth/login`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      mobile: mobile.value,
      smsCode: smsCode.value,
      terminal: 'app',
      ...(getPendingInviteCode() ? { inviteCode: getPendingInviteCode() } : {})
    },
    success: (res) => {
      const token = res.data && res.data.data && res.data.data.token
      if (res.data && res.data.code === 0 && token) {
        clearPendingInviteCode()
        persistUserInfo(token)
        uni.showToast({
          title: '登录成功',
          icon: 'success'
        })

        recordAcceptedLegalDocuments().catch((error) => {
          console.warn('协议同意记录失败，将在下次登录时重试', error)
        })

        wsManager.init()

        // 手机号账号是统一主账号；微信身份只作为当前小程序下的登录与支付身份关联。
        bindCurrentWxIdentity().catch((error) => {
          console.warn('微信身份绑定失败，将在下次启动时重试', error)
        })

        setTimeout(() => {
          navigateAfterLogin()
        }, 1000)
        return
      }

      uni.showToast({
        title: (res.data && res.data.message) || '登录失败',
        icon: 'none'
      })
    },
    fail: (error) => {
      console.error('登录失败', error)
      uni.showToast({
        title: '登录失败，请稍后重试',
        icon: 'none'
      })
    },
    complete: () => {
      loggingIn.value = false
    }
  })
}

onLoad((options = {}) => {
  redirectUrl.value = options.redirect ? decodeURIComponent(options.redirect) : ''
  captureInviteCodeFromQuery(options)
  if (shopApp) {
    ensureMallAppContext().then((value) => {
      mallAppContext.value = value
    }).catch(() => {})
  }
})

onBeforeUnmount(() => {
  clearTimer()
})
</script>

<style scoped>
.auth-page { min-height: 100vh; box-sizing: border-box; padding: calc(var(--status-bar-height, 0px) + 78rpx) 48rpx 48rpx; color: var(--ym-ink); background: #fff; }
.auth-brand { display: flex; align-items: center; gap: 20rpx; }
.auth-mark { display: flex; width: 96rpx; height: 96rpx; align-items: center; justify-content: center; border-radius: 28rpx; color: #fff; background: var(--ym-brand); font-size: 46rpx; font-weight: 700; }
.auth-logo { display: block; object-fit: cover; }
.auth-brand-copy { display: flex; flex-direction: column; gap: 6rpx; }
.auth-brand-copy text:first-child { font-size: 25rpx; font-weight: 700; letter-spacing: 1rpx; }
.auth-brand-copy text:last-child { color: var(--ym-muted); font-size: 20rpx; letter-spacing: 4rpx; }
.auth-intro { display: flex; margin-top: 92rpx; flex-direction: column; }
.auth-eyebrow { color: var(--ym-brand); font-size: 20rpx; font-weight: 700; letter-spacing: 4rpx; }
.auth-title { margin-top: 18rpx; font-size: 48rpx; font-weight: 700; }
.auth-subtitle { margin-top: 12rpx; color: var(--ym-muted); font-size: 24rpx; line-height: 1.6; }
.auth-form { margin-top: 54rpx; }
.field-label { display: block; margin-bottom: 14rpx; color: var(--ym-ink-secondary); font-size: 23rpx; }
.code-label { margin-top: 28rpx; }
.auth-field { display: grid; height: 92rpx; grid-template-columns: 44rpx minmax(0, 1fr); align-items: center; gap: 10rpx; box-sizing: border-box; padding: 0 24rpx; border: 1rpx solid transparent; border-radius: 20rpx; background: var(--ym-surface-subtle); transition: border-color .18s, background-color .18s; }
.auth-field.focused { border-color: var(--ym-line-strong); background: #fff; }
.field-input { width: 100%; height: 92rpx; color: var(--ym-ink); font-size: 25rpx; }
.field-icon { position: relative; width: 32rpx; height: 32rpx; color: var(--ym-muted); }
.user-icon::before { position: absolute; top: 2rpx; left: 9rpx; width: 12rpx; height: 12rpx; border: 2rpx solid currentColor; border-radius: 50%; content: ''; }
.user-icon::after { position: absolute; right: 4rpx; bottom: 2rpx; left: 4rpx; height: 13rpx; border: 2rpx solid currentColor; border-bottom: 0; border-radius: 18rpx 18rpx 0 0; content: ''; }
.check-icon::after { position: absolute; top: 7rpx; left: 5rpx; width: 18rpx; height: 10rpx; border-bottom: 3rpx solid currentColor; border-left: 3rpx solid currentColor; transform: rotate(-45deg); content: ''; }
.code-row { display: grid; grid-template-columns: minmax(0, 1fr) 204rpx; gap: 16rpx; }
.code-btn { width: 204rpx; height: 92rpx; margin: 0; padding: 0 12rpx; border-radius: 20rpx; color: var(--ym-brand); background: var(--ym-brand-soft); font-size: 23rpx; font-weight: 700; line-height: 92rpx; white-space: nowrap; }
.code-btn[disabled] { color: var(--ym-muted); background: var(--ym-paper); }
.auth-agreement { display: flex; align-items: center; flex-wrap: wrap; gap: 8rpx; margin-top: 34rpx; color: var(--ym-muted); font-size: 21rpx; }
.agreement-check { display: flex; width: 32rpx; height: 32rpx; align-items: center; justify-content: center; box-sizing: border-box; border: 1rpx solid var(--ym-line-strong); border-radius: 50%; color: #fff; }
.agreement-check.active { border-color: var(--ym-brand); background: var(--ym-brand); }
.agreement-tick { color: #fff; font-size: 21rpx; font-weight: 700; line-height: 1; }
.agreement-link { color: var(--ym-brand); font-weight: 600; }
.auth-submit { width: 100%; height: 92rpx; margin-top: 34rpx; border-radius: 20rpx; color: #fff; background: var(--ym-brand); font-size: 28rpx; font-weight: 700; line-height: 92rpx; }
.auth-submit[disabled] { color: rgba(255,255,255,.82); background: var(--ym-brand-disabled); }
.auth-submit::after, .code-btn::after { border: 0; }
.auth-skip { display: flex; height: 76rpx; align-items: center; justify-content: center; margin-top: 22rpx; border-radius: 18rpx; color: var(--ym-muted); background: var(--ym-surface-subtle); font-size: 24rpx; }
.auth-skip--pressed { opacity: .72; }
.auth-switch { display: flex; align-items: center; justify-content: center; gap: 10rpx; margin-top: 34rpx; color: var(--ym-muted); font-size: 22rpx; }
.auth-switch navigator { color: var(--ym-brand); font-weight: 700; }
</style>
