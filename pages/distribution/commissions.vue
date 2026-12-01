<template>
  <view class="distribution-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="佣金明细"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <view class="filter-section">
      <scroll-view class="tab-scroll" scroll-x :show-scrollbar="false">
        <view class="tab-row">
          <view
            v-for="tab in tabs"
            :key="tab.value"
            class="tab-chip"
            :class="{ active: activeStatus === tab.value }"
            @click="switchTab(tab.value)"
          >
            {{ tab.label }}
          </view>
        </view>
      </scroll-view>
    </view>

    <view v-if="pageLoading" class="page-state">佣金加载中...</view>
    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="佣金加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadCommissions(true)"
    />
    <EmptyState
      v-else-if="!records.length"
      class="state-empty"
      icon="ticket"
      title="暂无佣金记录"
      description="好友下单并完成订单后，佣金会显示在这里。"
    />

    <view v-else class="commission-section">
      <view v-for="item in records" :key="item.id" class="commission-row">
        <view class="commission-head">
          <text class="commission-order">{{ item.orderNo }}</text>
          <text class="commission-status" :class="statusClass(item)">{{ statusText(item) }}</text>
        </view>
        <view class="commission-body">
          <image class="commission-image" :src="item.spuMainImage || '/static/logo.png'" mode="aspectFill" />
          <view class="commission-main">
            <text class="commission-name">{{ item.spuName || '商品' }}</text>
            <text class="commission-sku">{{ item.skuName || '' }}</text>
            <text class="commission-time">{{ formatDateTime(item.createTime) }}</text>
          </view>
          <view class="commission-amount">
            <text :class="Number(item.amount) < 0 ? 'minus' : ''">{{ Number(item.amount) < 0 ? '' : '+' }}¥{{ money(item.amount) }}</text>
            <small>{{ item.level === 1 ? '一级' : '二级' }} · {{ Number(item.rate || 0).toFixed(2) }}%</small>
          </view>
        </view>
        <view v-if="item.remark" class="commission-remark">{{ item.remark }}</view>
      </view>
      <button v-if="hasMore" class="more-btn" :loading="loading" @click="loadCommissions(false)">加载更多</button>
      <ListBoundary v-else text="没有更多佣金记录了" />
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchDistributionCommissions } from '@/utils/distribution.js'

const navBarHeight = ref(0)
const shopId = ref('')
const activeStatus = ref('')
const records = ref([])
const current = ref(1)
const pages = ref(1)
const loading = ref(false)
const pageLoading = ref(true)
const pageError = ref('')
let loaded = false

const tabs = [
  { label: '全部', value: '' },
  { label: '待生效', value: '1' },
  { label: '待结算', value: '2' },
  { label: '可打款', value: 'available' },
  { label: '已打款', value: '4' },
  { label: '已取消', value: '5' },
]

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function money(value) {
  return Math.abs(Number(value || 0)).toFixed(2)
}

function formatDateTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function isAvailable(item) {
  if (item.status !== '2' || !item.availableTime) return false
  return new Date(String(item.availableTime).replace(/-/g, '/')).getTime() <= Date.now()
}

function statusText(item) {
  if (item.commissionType === 2) return '退款追回'
  if (item.status === '2' && isAvailable(item)) return '可打款'
  return {
    '1': '待生效',
    '2': '待结算',
    '3': '打款中',
    '4': '已打款',
    '5': '已取消',
  }[item.status] || '-'
}

function statusClass(item) {
  if (item.commissionType === 2) return 'danger'
  if (item.status === '2' && isAvailable(item)) return 'success'
  return {
    '1': 'muted',
    '2': 'warning',
    '3': 'warning',
    '4': 'success',
    '5': 'muted',
  }[item.status] || 'muted'
}

async function loadCommissions(reset = false) {
  if (loading.value) return
  if (reset) {
    current.value = 1
    records.value = []
    pageLoading.value = true
    pageError.value = ''
  }
  loading.value = true
  try {
    const result = await fetchDistributionCommissions({
      shopId: shopId.value,
      status: activeStatus.value,
      current: current.value,
      size: 10,
    })
    const list = result?.records || []
    records.value = reset ? list : [...records.value, ...list]
    pages.value = Number(result?.pages || 1)
    if (current.value < pages.value) current.value += 1
    loaded = true
  } catch (error) {
    pageError.value = error?.message || '佣金加载失败'
  } finally {
    loading.value = false
    pageLoading.value = false
  }
}

function switchTab(status) {
  if (activeStatus.value === status) return
  activeStatus.value = status
  loadCommissions(true)
}

function goBack() {
  const pagesList = getCurrentPages()
  if (pagesList.length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/profile/profile' })
}

onLoad((options = {}) => {
  shopId.value = options.shopId || ''
  loadCommissions(true)
})

// 401 被弹到登录页后返回时 onLoad 不会重跑，未成功加载过则补载
onShow(() => {
  if (!loaded && !loading.value) loadCommissions(true)
})

onReachBottom(() => {
  if (!loading.value && current.value <= pages.value) loadCommissions(false)
})
</script>

<style scoped>
.distribution-page {
  min-height: 100vh;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
  background: var(--ym-paper);
  box-sizing: border-box;
}
.filter-section {
  padding: 20rpx 32rpx;
  background: var(--ym-surface);
}
.tab-scroll {
  white-space: nowrap;
}
.tab-row {
  display: inline-flex;
  gap: 14rpx;
}
.tab-chip {
  display: inline-flex;
  min-height: 64rpx;
  align-items: center;
  padding: 0 26rpx;
  border-radius: 999rpx;
  background: var(--ym-surface-subtle);
  color: var(--ym-muted);
  font-size: 24rpx;
}
.tab-chip.active {
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
  font-weight: 700;
}
.page-state {
  display: flex;
  min-height: 50vh;
  align-items: center;
  justify-content: center;
  color: var(--ym-muted);
  font-size: 26rpx;
}
.state-empty {
  margin-top: 16rpx;
}
.commission-section {
  margin-top: 16rpx;
  padding: 0 32rpx;
  background: var(--ym-surface);
}
.commission-row {
  padding: 28rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}
.commission-row:last-of-type {
  border-bottom: 0;
}
.commission-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.commission-order {
  color: var(--ym-muted);
  font-size: 22rpx;
  font-family: var(--ym-font-mono);
}
.commission-status {
  flex: none;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
}
.commission-status.success {
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
}
.commission-status.warning {
  background: var(--ym-warning-soft);
  color: var(--ym-warning);
}
.commission-status.danger {
  background: var(--ym-price-soft);
  color: var(--ym-danger);
}
.commission-status.muted {
  background: #f1f3f1;
  color: var(--ym-muted);
}
.commission-body {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 20rpx;
}
.commission-image {
  width: 112rpx;
  height: 112rpx;
  flex: none;
  border-radius: 16rpx;
  background: var(--ym-image-placeholder);
}
.commission-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.commission-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.commission-sku {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.commission-time {
  color: var(--ym-disabled);
  font-size: 20rpx;
}
.commission-amount {
  flex: none;
  text-align: right;
}
.commission-amount text {
  display: block;
  color: var(--ym-price);
  font-size: 30rpx;
  font-weight: 700;
}
.commission-amount text.minus {
  color: var(--ym-muted);
}
.commission-amount small {
  display: block;
  margin-top: 6rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
}
.commission-remark {
  margin-top: 16rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--ym-line);
  color: var(--ym-muted);
  font-size: 22rpx;
}
.more-btn {
  display: block;
  margin: 8rpx auto 0;
  color: var(--ym-brand);
  background: transparent;
  font-size: 24rpx;
}
.more-btn::after {
  border: 0;
}
</style>
