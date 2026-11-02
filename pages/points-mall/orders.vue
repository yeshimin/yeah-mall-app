<template>
  <view class="page">
    <CustomNavBar
      :show-back="true"
      :show-search="false"
      :flat-back="true"
      title="兑换记录"
      :transparent="false"
      :show-shadow="false"
      background-color="#ffffff"
      @height-calculated="handleNavBarHeightCalculated"
      @back="goBack"
    />
    <view :style="{ height: `${navBarHeight}px` }"></view>

    <scroll-view scroll-x class="tabs" :show-scrollbar="false">
      <view class="tab-row">
        <view v-for="tab in tabs" :key="tab.value" class="tab" :class="{ active: status === tab.value }" @click="switchTab(tab.value)">{{ tab.label }}</view>
      </view>
    </scroll-view>
    <view v-if="loadError && !orders.length && !loading" class="empty">
      <text>{{ loadError }}</text>
      <text class="state-retry" @click="loadOrders(true)">重新加载</text>
    </view>
    <view v-else-if="loaded && !orders.length && !loading" class="empty">
      <AppIcon name="order" tone="muted" :size="60" />
      <text>暂无相关兑换记录</text>
      <text>兑换积分商品后可在这里查看进度</text>
    </view>
    <view v-for="order in orders" :key="order.id" class="order-card" @click="openDetail(order.id)">
      <view class="order-head"><text class="order-no">{{ order.orderNo }}</text><text :class="['status', statusClass(order.status)]">{{ statusText(order.status) }}</text></view>
      <view class="goods-row">
        <image :src="imageUrl(order.productImage)" mode="aspectFill" />
        <view class="goods-copy"><text>{{ order.productName }}</text><text>{{ order.skuName }} × {{ order.quantity }}</text><text>{{ displayNumber(order.totalPoints) }} 积分</text></view>
        <AppIcon name="chevron" tone="muted" :size="30" />
      </view>
      <view class="order-foot"><text>{{ formatDateTime(order.createTime) }}</text><text>{{ fulfillmentText(order.fulfillmentType) }}</text></view>
    </view>
    <view v-if="loading || !loaded" class="state">加载中...</view>
    <ListBoundary v-else-if="orders.length && !hasMore" text="没有更多兑换记录了" />
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { fetchPointsOrders } from '@/utils/api.js'
import {
  getPointsFulfillmentText,
  getPointsOrderStatusClass,
  getPointsOrderStatusText,
  POINTS_ORDER_STATUS_OPTIONS,
} from '@/utils/pointsMall.js'

const tabs = [{ value: '', label: '全部' }, ...POINTS_ORDER_STATUS_OPTIONS]
const navBarHeight = ref(0)
const status = ref('')
const orders = ref([])
const current = ref(1)
const loading = ref(false)
const hasMore = ref(true)
const loaded = ref(false)
const loadError = ref('')
const pageSize = 10

function imageUrl(key) { return key ? getStoragePreviewUrl(key) : '/static/logo.png' }
function formatDateTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}
function handleNavBarHeightCalculated(event) { navBarHeight.value = event.plusHeight }
function goBack() {
  const pages = getCurrentPages()
  const previous = pages[pages.length - 2]
  if (previous?.route === 'pages/points-mall/list') {
    uni.navigateBack()
    return
  }
  uni.redirectTo({ url: '/pages/points-mall/list' })
}
function statusText(value) { return getPointsOrderStatusText(value) }
function statusClass(value) { return getPointsOrderStatusClass(value) }
function fulfillmentText(value) { return getPointsFulfillmentText(value) }
function displayNumber(value) { return value == null || value === '' ? '--' : value }
function openDetail(id) { uni.navigateTo({ url: `/pages/points-mall/order-detail?id=${id}` }) }
function switchTab(value) { status.value = value; loadOrders(true) }

async function loadOrders(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  if (reset) { current.value = 1; orders.value = []; hasMore.value = true }
  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchPointsOrders({ current: current.value, size: pageSize, status: status.value || undefined })
    const records = data?.records || []
    orders.value = reset ? records : orders.value.concat(records)
    hasMore.value = Number(data?.current || current.value) < Number(data?.pages || 0)
    if (hasMore.value) current.value += 1
    loaded.value = true
  } catch (error) {
    loadError.value = error?.message || '积分订单加载失败，请稍后重试'
  }
  finally { loading.value = false; loaded.value = true }
}

onLoad(() => loadOrders(true))
onShow(() => { if (loaded.value) loadOrders(true) })
onReachBottom(() => loadOrders())
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding: 0 0 40rpx;
  background: #fff;
}

.tabs {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 24rpx;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.98);
}

.tab-row {
  display: inline-flex;
  gap: 14rpx;
}

.tab {
  display: inline-flex;
  min-height: 64rpx;
  align-items: center;
  box-sizing: border-box;
  padding: 0 26rpx;
  color: var(--ym-muted);
  border: 0;
  border-radius: 999rpx;
  background: var(--ym-surface);
  font-size: 24rpx;
}

.tab.active {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
  font-weight: 700;
}

.order-card {
  margin-bottom: 0;
  padding: 28rpx 32rpx;
  border: 0;
  border-bottom: 1rpx solid var(--ym-line);
  border-radius: 0;
  background: #fff;
}

.order-head,
.order-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.status {
  display: inline-flex;
  min-height: 40rpx;
  align-items: center;
  box-sizing: border-box;
  padding: 0 12rpx;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: 8rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 22rpx;
  font-weight: 600;
}

.points-status-pending { color: var(--ym-warning); border-color: #ead3b1; background: var(--ym-warning-soft); }
.points-status-shipped { color: var(--ym-muted); }
.points-status-completed { color: var(--ym-brand); border-color: #bcd4c7; background: var(--ym-brand-soft); }
.points-status-canceled { color: var(--ym-muted); }

.order-no {
  font-family: var(--ym-font-mono);
  letter-spacing: -.02em;
}

.goods-row {
  display: grid;
  grid-template-columns: 132rpx minmax(0, 1fr) 40rpx;
  align-items: center;
  gap: 20rpx;
  margin: 24rpx 0;
}

.goods-row image {
  width: 132rpx;
  height: 132rpx;
  flex: 0 0 132rpx;
  border-radius: var(--ym-radius-control);
}

.goods-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 9rpx;
  color: var(--ym-ink-secondary);
  font-size: 24rpx;
}

.goods-copy text:first-child {
  color: var(--ym-ink);
  font-weight: 700;
}

.goods-copy text:nth-child(2) {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.goods-copy text:last-child {
  margin-top: auto;
  color: var(--ym-price);
  font-size: 22rpx;
  font-weight: 700;
}

.order-foot {
  padding-top: 0;
  border-top: 0;
}

.empty,
.state {
  padding: 120rpx 0;
  color: var(--ym-muted);
  text-align: center;
  font-size: 26rpx;
}

.empty {
  display: flex;
  min-height: 560rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16rpx;
}

.empty text:nth-of-type(1) {
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
  font-weight: 600;
}

.empty text:nth-of-type(2) {
  font-size: 21rpx;
}

.state {
  padding: 36rpx 0;
}

.state-retry { display: block; margin-top: 18rpx; color: var(--ym-brand); }
</style>
