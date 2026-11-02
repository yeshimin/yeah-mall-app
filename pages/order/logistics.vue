<template>
  <view class="logistics-page">
    <view v-if="loading" class="page-state loading-state">
      <view class="loading-spinner" />
      <text class="state-title">物流信息加载中</text>
      <text class="state-description">正在查询最新物流轨迹</text>
    </view>

    <view v-else-if="loadError" class="page-state">
      <view class="state-icon">
        <AppIcon name="truck" tone="brand" :size="48" />
      </view>
      <text class="state-title">物流信息加载失败</text>
      <text class="state-description">{{ loadError }}</text>
      <button class="retry-button" @click="load">重新加载</button>
    </view>

    <view v-else-if="!hasLogistics" class="page-state">
      <view class="state-icon">
        <AppIcon name="box" tone="brand" :size="48" />
      </view>
      <text class="state-title">暂无物流轨迹</text>
      <text class="state-description">商家发货后，物流进度会展示在这里</text>
    </view>

    <template v-else>
      <view class="logistics-summary">
        <view class="summary-icon">
          <AppIcon name="truck" tone="brand" :size="44" />
        </view>
        <view class="summary-copy">
          <text class="company-name">{{ companyName }}</text>
          <view class="tracking-number">
            <text>{{ trackingNo }}</text>
            <button @click="copyTrackingNo">复制</button>
          </view>
        </view>
        <text class="status-tag" :class="`status-${statusMeta.tone}`">{{ statusMeta.label }}</text>
      </view>

      <view
        v-if="products.length"
        class="order-summary"
        :class="{ 'single-product': products.length === 1 }"
        @click="viewOrder"
      >
        <view class="product-images">
          <image
            v-for="product in previewProducts"
            :key="product.skuId"
            :src="getStoragePreviewUrl(product.spuMainImage) || '/static/logo.png'"
            mode="aspectFill"
          />
          <text v-if="products.length > previewProducts.length">+{{ products.length - previewProducts.length }}</text>
        </view>
        <view class="order-copy">
          <text class="order-title">{{ productSummary }}</text>
          <text class="order-description">查看订单中的全部商品</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="30" />
      </view>

      <view class="timeline-section">
        <view class="timeline-header">
          <text>物流轨迹</text>
          <text v-if="latestUpdateTime">更新于 {{ latestUpdateTime }}</text>
        </view>
        <view class="timeline-list">
          <view
            v-for="(node, index) in timelineNodes"
            :key="`${node.time}-${node.content}-${index}`"
            class="timeline-item"
            :class="{ active: index === 0 }"
          >
            <view class="timeline-axis">
              <view class="timeline-dot" />
              <view v-if="index < timelineNodes.length - 1" class="timeline-line" />
            </view>
            <view class="timeline-copy">
              <text class="timeline-content">{{ node.content }}</text>
              <text class="timeline-time">{{ node.time }} · {{ node.source }}</text>
            </view>
          </view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { fetchOrderDetail, queryTracking } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const orderId = ref('')
const order = ref({})
const products = ref([])
const logisticsInfo = ref({})
const loading = ref(true)
const loadError = ref('')

const trackingResult = computed(() => logisticsInfo.value?.result || {})
const trackingNo = computed(() => trackingResult.value.no || order.value.trackingNo || '')
const companyName = computed(() => trackingResult.value.company || order.value.deliveryProviderCode || '物流信息')
const previewProducts = computed(() => products.value.slice(0, 2))
const totalQuantity = computed(() => products.value.reduce(
  (total, item) => total + Number(item.quantity || 0), 0
))
const productSummary = computed(() => {
  const name = products.value[0]?.spuName || '订单商品'
  return products.value.length > 1 || totalQuantity.value > 1
    ? `${name}等 ${totalQuantity.value} 件商品`
    : name
})

const statusMeta = computed(() => {
  const status = String(trackingResult.value.status || '')
  const detail = String(trackingResult.value.status_detail || '').toUpperCase()
  if (status === '1' || detail.includes('SIGN')) return { label: '已签收', tone: 'success' }
  if (status === '4' || detail.includes('DELIVER')) return { label: '派送中', tone: 'warning' }
  if (['2', '3', '5'].includes(status) || /(ABNORMAL|FAIL|RETURN)/.test(detail)) {
    return { label: '物流异常', tone: 'danger' }
  }
  if (!providerNodes.value.length) return { label: '等待揽收', tone: 'neutral' }
  return { label: '运输中', tone: 'info' }
})

const providerNodes = computed(() => {
  const list = trackingResult.value.list
  if (!Array.isArray(list)) return []
  return list.map((item) => ({
    time: item.datetime || '-',
    content: item.remark || '物流状态已更新',
    source: '物流轨迹'
  }))
})

const timelineNodes = computed(() => {
  const nodes = [...providerNodes.value]
  if (order.value.shipTime) {
    nodes.push({
      time: order.value.shipTime,
      content: '商家已发货，物流信息已提交',
      source: '订单节点'
    })
  }
  return nodes
})

const latestUpdateTime = computed(() => formatLatestUpdateTime(timelineNodes.value[0]?.time))
const hasLogistics = computed(() => Boolean(trackingNo.value && timelineNodes.value.length))

function formatLatestUpdateTime(value) {
  if (!value) return ''
  const normalized = value.includes(' ') && !value.includes('T')
    ? value.replace(/-/g, '/')
    : value
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const targetDay = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const dayDifference = Math.round((today.getTime() - targetDay.getTime()) / 86400000)
  const pad = (number) => String(number).padStart(2, '0')
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`

  if (dayDifference === 0) return `今天 ${time}`
  if (dayDifference === 1) return `昨天 ${time}`
  if (date.getFullYear() === now.getFullYear()) {
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`
  }
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${time}`
}

function copyTrackingNo() {
  if (!trackingNo.value) return
  uni.setClipboardData({
    data: trackingNo.value,
    success: () => uni.showToast({ title: '运单号已复制', icon: 'none' })
  })
}

function viewOrder() {
  uni.navigateTo({ url: `/pages/order/detail?orderId=${encodeURIComponent(orderId.value)}` })
}

async function load() {
  if (!orderId.value) {
    loading.value = false
    loadError.value = '订单参数错误'
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const detail = await fetchOrderDetail(orderId.value)
    order.value = detail?.order || {}
    products.value = detail?.shopProducts || []
    logisticsInfo.value = detail?.deliveryTracking || {}

    if (!order.value.trackingNo) {
      loading.value = false
      return
    }

    try {
      logisticsInfo.value = await queryTracking(orderId.value)
    } catch (trackingError) {
      // 实时查询失败时保留订单详情中的最近一次成功轨迹。
      if (!logisticsInfo.value?.result) {
        throw trackingError
      }
    }
  } catch (error) {
    console.error('获取物流信息失败:', error)
    loadError.value = error?.message || '网络波动或物流服务暂不可用'
  } finally {
    loading.value = false
  }
}

onLoad((options = {}) => {
  orderId.value = options.orderId || ''
  load()
})
</script>

<style scoped>
.logistics-page {
  min-height: 100vh;
  box-sizing: border-box;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.page-state {
  display: flex;
  min-height: 100vh;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 60rpx 48rpx 140rpx;
  text-align: center;
  background: #fff;
}

.state-icon {
  display: flex;
  width: 116rpx;
  height: 116rpx;
  align-items: center;
  justify-content: center;
  border-radius: 34rpx;
  background: var(--ym-brand-soft);
}

.state-title {
  margin-top: 30rpx;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}

.state-description {
  max-width: 500rpx;
  margin-top: 14rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.65;
}

.retry-button {
  min-width: 200rpx;
  height: 72rpx;
  margin-top: 40rpx;
  line-height: 72rpx;
  border: 0;
  border-radius: 18rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
}

.loading-spinner {
  width: 56rpx;
  height: 56rpx;
  box-sizing: border-box;
  border: 6rpx solid var(--ym-brand-soft);
  border-top-color: var(--ym-brand);
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}

.logistics-summary {
  display: grid;
  min-height: 172rpx;
  box-sizing: border-box;
  grid-template-columns: 88rpx minmax(0, 1fr) auto;
  align-items: center;
  gap: 22rpx;
  padding: 30rpx 32rpx;
  background: #fff;
}

.summary-icon {
  display: flex;
  width: 88rpx;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  border-radius: 24rpx;
  background: var(--ym-brand-soft);
}

.summary-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 10rpx;
}

.company-name {
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 700;
}

.tracking-number {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 14rpx;
}

.tracking-number text {
  overflow: hidden;
  color: var(--ym-muted);
  font-family: var(--ym-font-mono);
  font-size: 22rpx;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.tracking-number button {
  flex: 0 0 auto;
  height: auto;
  margin: 0;
  padding: 0;
  line-height: 1.4;
  border: 0;
  color: var(--ym-brand);
  background: transparent;
  font-size: 22rpx;
}

.status-tag {
  padding: 7rpx 14rpx;
  border-radius: 9rpx;
  font-size: 21rpx;
  white-space: nowrap;
}

.status-success,
.status-info {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.status-warning {
  color: #a66d12;
  background: var(--ym-warning-soft);
}

.status-danger {
  color: var(--ym-price);
  background: var(--ym-price-soft);
}

.status-neutral {
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
}

.order-summary {
  display: grid;
  min-height: 164rpx;
  box-sizing: border-box;
  grid-template-columns: 208rpx minmax(0, 1fr) 30rpx;
  align-items: center;
  gap: 20rpx;
  margin-top: var(--ym-section-gap);
  padding: 26rpx 32rpx;
  background: #fff;
}

.order-summary.single-product {
  grid-template-columns: 108rpx minmax(0, 1fr) 30rpx;
}

.product-images {
  display: flex;
  width: 208rpx;
  align-items: center;
}

.single-product .product-images {
  width: 108rpx;
}

.product-images image {
  width: 108rpx;
  height: 108rpx;
  flex: 0 0 108rpx;
  box-sizing: border-box;
  border: 4rpx solid #fff;
  border-radius: 18rpx;
  background: var(--ym-surface-subtle);
}

.product-images image + image {
  margin-left: -36rpx;
}

.product-images > text {
  display: flex;
  width: 48rpx;
  height: 48rpx;
  align-items: center;
  justify-content: center;
  margin-left: -16rpx;
  box-sizing: border-box;
  border: 4rpx solid #fff;
  border-radius: 16rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.order-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 10rpx;
}

.order-title,
.order-description {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.order-title {
  color: var(--ym-ink);
  font-size: 25rpx;
  font-weight: 600;
}

.order-description {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.timeline-section {
  margin-top: var(--ym-section-gap);
  padding: 30rpx 32rpx 38rpx;
  background: #fff;
}

.timeline-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 28rpx;
}

.timeline-header text:first-child {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.timeline-header text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.timeline-item {
  display: grid;
  min-height: 132rpx;
  grid-template-columns: 40rpx minmax(0, 1fr);
  gap: 18rpx;
}

.timeline-axis {
  position: relative;
  height: 100%;
}

.timeline-dot {
  position: relative;
  z-index: 2;
  width: 20rpx;
  height: 20rpx;
  box-sizing: border-box;
  border: 4rpx solid var(--ym-line-strong);
  border-radius: 50%;
  background: #fff;
}

.timeline-line {
  position: absolute;
  top: 22rpx;
  bottom: -4rpx;
  left: 9rpx;
  width: 2rpx;
  background: var(--ym-line);
}

.timeline-item.active .timeline-dot {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
  box-shadow: 0 0 0 8rpx var(--ym-brand-soft);
}

.timeline-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12rpx;
}

.timeline-content {
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
  line-height: 1.55;
}

.timeline-item.active .timeline-content {
  color: var(--ym-ink);
  font-weight: 600;
}

.timeline-time {
  color: var(--ym-muted);
  font-size: 21rpx;
}

button::after {
  border: 0;
}
</style>
