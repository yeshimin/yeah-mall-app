<template>
  <view class="pay-result-page">
    <view v-if="loading" class="page-state">正在确认支付结果...</view>
    <view v-else-if="loadError" class="page-state error-state">
      <text>{{ loadError }}</text>
      <button @click="reloadResult">重新加载</button>
    </view>

    <template v-else>
      <view class="result-hero">
        <view class="result-icon" :class="`state-${displayState}`">
          <AppIcon :name="stateMeta.icon" :tone="stateMeta.tone" :size="62" />
        </view>
        <text class="result-title">{{ stateMeta.title }}</text>
        <text class="result-description">{{ stateMeta.description }}</text>
      </view>

      <view class="result-info">
        <view class="info-row">
          <text>订单编号</text>
          <text class="info-value mono">{{ payResultInfo.orderNo || orderNo }}</text>
        </view>
        <view class="info-row">
          <text>{{ displayState === 'success' ? '支付金额' : '应付金额' }}</text>
          <text class="amount-value">¥{{ payAmount }}</text>
        </view>
        <view v-if="displayState === 'success' && payResultInfo.paySuccessTime" class="info-row">
          <text>支付时间</text>
          <text class="info-value">{{ formatTime(payResultInfo.paySuccessTime) }}</text>
        </view>
      </view>

      <view v-if="displayState === 'processing'" class="processing-note">
        <view class="processing-dot" />
        <text>页面将自动刷新支付结果</text>
      </view>

      <view class="action-placeholder" />
      <view class="action-bar">
        <template v-if="displayState === 'success'">
          <button @click="goHome">返回首页</button>
          <button class="primary" @click="viewOrder">查看订单</button>
        </template>
        <template v-else-if="displayState === 'processing' || displayState === 'timeout'">
          <button @click="viewOrder">查看订单</button>
          <button class="primary" :disabled="refreshing" @click="refreshResult">
            {{ refreshing ? '刷新中...' : '刷新结果' }}
          </button>
        </template>
        <template v-else>
          <button @click="viewOrder">查看订单</button>
          <button class="primary" :disabled="paying" @click="retryPayment">
            {{ paying ? '加载中...' : '重新支付' }}
          </button>
        </template>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { mockPayOrder, fetchPaymentInfo, queryPayOrderInfo, queryPayResult } from '@/utils/api.js'

const MAX_POLLING_COUNT = 30
const POLLING_INTERVAL = 2000

const orderNo = ref('')
const orderId = ref('')
const payResultType = ref('')
const payResultInfo = ref({})
const loading = ref(true)
const loadError = ref('')
const refreshing = ref(false)
const paying = ref(false)
const pollingCount = ref(0)
const timedOut = ref(false)

let pollingTimer = null

const displayState = computed(() => {
  if (payResultInfo.value.paySuccess) return 'success'
  if (timedOut.value) return 'timeout'
  if (payResultType.value === 'cancel') return 'cancel'
  if (payResultType.value === 'fail') return 'failed'
  return 'processing'
})

const stateMeta = computed(() => ({
  success: {
    icon: 'check',
    tone: 'brand',
    title: '支付成功',
    description: '支付结果已确认，订单状态已更新。'
  },
  processing: {
    icon: 'clock',
    tone: 'brand',
    title: '支付处理中',
    description: '正在确认支付结果，请稍候片刻。'
  },
  timeout: {
    icon: 'clock',
    tone: 'muted',
    title: '支付结果确认超时',
    description: '已停止自动查询，请手动刷新或稍后在订单详情中查看。'
  },
  cancel: {
    icon: 'close',
    tone: 'muted',
    title: '支付已取消',
    description: '订单仍为待付款，可以稍后继续支付。'
  },
  failed: {
    icon: 'close',
    tone: 'danger',
    title: '支付失败',
    description: '本次支付未完成，请重新尝试。'
  }
})[displayState.value])

const payAmount = computed(() => {
  const value = Number(payResultInfo.value.payAmount || 0)
  return Number.isFinite(value) ? value.toFixed(2) : '0.00'
})

function stopPolling() {
  if (pollingTimer) {
    clearTimeout(pollingTimer)
    pollingTimer = null
  }
}

function requestResult() {
  const currentOrderId = payResultInfo.value.orderId || orderId.value
  if (currentOrderId) return queryPayResult(currentOrderId)
  return queryPayOrderInfo(orderNo.value)
}

function formatTime(timeStr) {
  if (!timeStr) return ''
  const normalized = timeStr.includes(' ') && !timeStr.includes('T')
    ? timeStr.replace(/-/g, '/')
    : timeStr
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return timeStr
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

function schedulePolling() {
  stopPolling()
  if (displayState.value !== 'processing') return
  if (pollingCount.value >= MAX_POLLING_COUNT) {
    timedOut.value = true
    return
  }
  pollingTimer = setTimeout(pollResult, POLLING_INTERVAL)
}

async function pollResult() {
  if (pollingCount.value >= MAX_POLLING_COUNT) return
  pollingCount.value += 1
  try {
    payResultInfo.value = await requestResult()
    if (payResultInfo.value.paySuccess) {
      stopPolling()
      return
    }
  } catch (error) {
    console.error('查询支付结果失败:', error)
  }
  schedulePolling()
}

async function loadResult() {
  loading.value = true
  loadError.value = ''
  timedOut.value = false
  stopPolling()
  try {
    payResultInfo.value = await requestResult()
    loading.value = false
    if (displayState.value === 'processing') schedulePolling()
  } catch (error) {
    loading.value = false
    loadError.value = error?.message || '支付结果加载失败，请稍后重试'
  }
}

function reloadResult() {
  pollingCount.value = 0
  loadResult()
}

async function refreshResult() {
  if (refreshing.value) return
  const wasTimedOut = timedOut.value
  refreshing.value = true
  payResultType.value = ''
  stopPolling()
  try {
    payResultInfo.value = await requestResult()
    timedOut.value = false
    pollingCount.value = 0
    if (!payResultInfo.value.paySuccess) schedulePolling()
  } catch (error) {
    timedOut.value = wasTimedOut
    if (!wasTimedOut) schedulePolling()
    uni.showToast({ title: error?.message || '刷新支付结果失败', icon: 'none' })
  } finally {
    refreshing.value = false
  }
}

function getPaymentMethod(paymentData = {}) {
  const method = String(paymentData.paymentMethod || paymentData.tradeType || '').toUpperCase()
  if (method === 'WX_H5' || method === 'H5') return 'WX_H5'
  if (method === 'MOCK' || paymentData.mockPayment === true) return 'MOCK'
  return 'JSAPI'
}

function requestPaymentOnce(paymentData) {
  if (typeof uni.requestPayment !== 'function') return Promise.resolve('unsupported')
  return new Promise((resolve) => {
    uni.requestPayment({
      provider: 'wxpay',
      timeStamp: paymentData.timestamp,
      nonceStr: paymentData.nonceStr,
      package: paymentData.packageStr,
      signType: paymentData.signType,
      paySign: paymentData.paySign,
      success: () => resolve('success'),
      fail: (error) => resolve(error.errMsg === 'requestPayment:fail cancel' ? 'cancel' : 'fail')
    })
  })
}

async function retryPayment() {
  if (paying.value) return
  const currentOrderId = payResultInfo.value.orderId || orderId.value
  if (!currentOrderId) {
    uni.showToast({ title: '订单信息错误', icon: 'none' })
    return
  }

  paying.value = true
  try {
    // 支付方式以订单已固化结果为准，不使用页面参数切换真实订单与模拟支付订单。
    const paymentData = await fetchPaymentInfo(currentOrderId)
    const paymentMethod = getPaymentMethod(paymentData)
    if (paymentMethod === 'MOCK') {
      const result = await mockPayOrder(currentOrderId)
      payResultType.value = result.paySuccess ? 'success' : 'fail'
      await refreshResult()
      return
    }
    if (paymentMethod === 'WX_H5') {
      if (!paymentData.h5Url) throw new Error('获取H5支付链接失败')
      // #ifdef H5
      window.location.href = paymentData.h5Url
      // #endif
      // #ifndef H5
      uni.showToast({ title: 'H5支付仅可在H5客户端使用', icon: 'none' })
      // #endif
      return
    }

    const result = await requestPaymentOnce(paymentData)
    if (result === 'unsupported') {
      uni.showToast({ title: '当前环境不支持微信支付', icon: 'none' })
      return
    }
    payResultType.value = result
    if (result === 'success') {
      timedOut.value = false
      pollingCount.value = 0
      await refreshResult()
    }
  } catch (error) {
    uni.showToast({ title: error?.message || '获取支付信息失败', icon: 'none' })
  } finally {
    paying.value = false
  }
}

function viewOrder() {
  const currentOrderId = payResultInfo.value.orderId || orderId.value
  if (currentOrderId) {
    uni.navigateTo({ url: `/pages/order/detail?orderId=${encodeURIComponent(currentOrderId)}` })
    return
  }
  uni.navigateTo({ url: '/pages/order/list' })
}

function goHome() {
  uni.switchTab({ url: '/pages/index/index' })
}

onLoad((options = {}) => {
  orderId.value = options.orderId || ''
  orderNo.value = options.orderNo || ''
  payResultType.value = options.payResultType || ''
  if (!orderId.value && !orderNo.value) {
    loading.value = false
    loadError.value = '订单参数错误'
    return
  }
  loadResult()
})

onUnload(stopPolling)
</script>

<style scoped>
.pay-result-page {
  min-height: 100vh;
  box-sizing: border-box;
  color: var(--ym-ink);
  background: #fff;
}

.page-state {
  display: flex;
  min-height: 100vh;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 24rpx;
  padding: 40rpx;
  color: var(--ym-muted);
  text-align: center;
}

.error-state button {
  height: 72rpx;
  padding: 0 32rpx;
  line-height: 72rpx;
  border: 0;
  border-radius: var(--ym-radius-control);
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
}

.result-hero {
  display: flex;
  min-height: 484rpx;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 68rpx 56rpx 60rpx;
  text-align: center;
}

.result-icon {
  display: flex;
  width: 132rpx;
  height: 132rpx;
  align-items: center;
  justify-content: center;
  border-radius: 40rpx;
  background: var(--ym-brand-soft);
}

.result-icon.state-processing {
  background: #fff7e8;
}

.result-icon.state-timeout {
  background: var(--ym-surface-subtle);
}

.result-icon.state-cancel {
  background: var(--ym-surface-subtle);
}

.result-icon.state-failed {
  background: var(--ym-price-soft);
}

.result-title {
  margin-top: 36rpx;
  color: var(--ym-ink);
  font-size: 40rpx;
  font-weight: 700;
}

.result-description {
  max-width: 500rpx;
  margin-top: 16rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.7;
}

.result-info {
  padding: 32rpx;
  border-top: 20rpx solid var(--ym-paper);
  background: #fff;
}

.info-row {
  display: flex;
  min-height: 72rpx;
  align-items: center;
  justify-content: space-between;
  gap: 32rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.info-value {
  overflow: hidden;
  color: var(--ym-ink-secondary);
  text-align: right;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.amount-value {
  color: var(--ym-price);
  font-size: 34rpx;
  font-weight: 700;
}

.mono {
  font-family: var(--ym-font-mono);
}

.processing-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 14rpx;
  margin: 28rpx 32rpx 0;
  padding: 20rpx;
  border-radius: 18rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 22rpx;
}

.processing-dot {
  width: 14rpx;
  height: 14rpx;
  border-radius: 50%;
  background: var(--ym-warning);
  box-shadow: 0 0 0 8rpx var(--ym-warning-soft);
  animation: pulse 1.4s infinite;
}

@keyframes pulse {
  0%, 100% { opacity: 0.45; transform: scale(0.8); }
  50% { opacity: 1; transform: scale(1); }
}

.action-placeholder {
  height: 148rpx;
  height: calc(148rpx + env(safe-area-inset-bottom));
}

.action-bar {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: 0;
  left: 0;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 18rpx;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 -12rpx 36rpx rgba(18, 38, 29, 0.04);
}

.action-bar button {
  height: 84rpx;
  margin: 0;
  line-height: 84rpx;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: 18rpx;
  color: var(--ym-ink-secondary);
  background: #fff;
  font-size: 26rpx;
  font-weight: 600;
}

.action-bar button.primary {
  color: #fff;
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}

.action-bar button[disabled] {
  opacity: 0.65;
}

button::after {
  border: 0;
}
</style>
