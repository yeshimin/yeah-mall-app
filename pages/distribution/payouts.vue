<template>
  <view class="distribution-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="打款记录"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <view v-if="pageLoading" class="page-state">打款记录加载中...</view>
    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="打款记录加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadPayouts(true)"
    />
    <EmptyState
      v-else-if="!records.length"
      class="state-empty"
      icon="order"
      title="暂无打款记录"
      description="商家完成线下打款并确认后，记录会显示在这里。"
    />

    <view v-else class="payout-section">
      <view v-for="item in records" :key="item.id" class="payout-row">
        <view class="payout-head">
          <text class="payout-no">{{ item.payoutNo }}</text>
          <text class="payout-status" :class="statusClass(item.status)">{{ statusText(item.status) }}</text>
        </view>
        <text class="payout-amount">¥{{ money(item.amount) }}</text>
        <view class="payout-meta">
          <text>佣金 {{ item.commissionCount }} 笔</text>
          <text>{{ item.paidTime ? `打款于 ${formatDateTime(item.paidTime)}` : `创建于 ${formatDateTime(item.createTime)}` }}</text>
        </view>
        <view v-if="item.transactionNo" class="payout-txn">流水号 {{ item.transactionNo }}</view>
        <view v-if="item.remark" class="payout-remark">{{ item.remark }}</view>
      </view>
      <button v-if="hasMore" class="more-btn" :loading="loading" @click="loadPayouts(false)">加载更多</button>
      <ListBoundary v-else text="没有更多打款记录了" />
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchDistributionPayouts } from '@/utils/distribution.js'

const navBarHeight = ref(0)
const shopId = ref('')
const records = ref([])
const current = ref(1)
const pages = ref(1)
const loading = ref(false)
const pageLoading = ref(true)
const pageError = ref('')
let loaded = false

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function money(value) {
  return Number(value || 0).toFixed(2)
}

function formatDateTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

function statusText(status) {
  return { '1': '待打款', '2': '已打款', '3': '已取消' }[status] || '-'
}

function statusClass(status) {
  return status === '2' ? 'success' : status === '1' ? 'warning' : 'muted'
}

async function loadPayouts(reset = false) {
  if (loading.value) return
  if (reset) {
    current.value = 1
    records.value = []
    pageLoading.value = true
    pageError.value = ''
  }
  loading.value = true
  try {
    const result = await fetchDistributionPayouts({
      shopId: shopId.value,
      current: current.value,
      size: 10,
    })
    const list = result?.records || []
    records.value = reset ? list : [...records.value, ...list]
    pages.value = Number(result?.pages || 1)
    if (current.value < pages.value) current.value += 1
    loaded = true
  } catch (error) {
    pageError.value = error?.message || '打款记录加载失败'
  } finally {
    loading.value = false
    pageLoading.value = false
  }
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
  loadPayouts(true)
})

// 401 被弹到登录页后返回时 onLoad 不会重跑，未成功加载过则补载
onShow(() => {
  if (!loaded && !loading.value) loadPayouts(true)
})

onReachBottom(() => {
  if (!loading.value && current.value <= pages.value) loadPayouts(false)
})
</script>

<style scoped>
.distribution-page {
  min-height: 100vh;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
  background: var(--ym-paper);
  box-sizing: border-box;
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
.payout-section {
  margin-top: 16rpx;
  padding: 0 32rpx;
  background: var(--ym-surface);
}
.payout-row {
  padding: 28rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}
.payout-row:last-of-type {
  border-bottom: 0;
}
.payout-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.payout-no {
  color: var(--ym-muted);
  font-size: 22rpx;
  font-family: var(--ym-font-mono);
}
.payout-status {
  flex: none;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  font-size: 20rpx;
}
.payout-status.success {
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
}
.payout-status.warning {
  background: var(--ym-warning-soft);
  color: var(--ym-warning);
}
.payout-status.muted {
  background: #f1f3f1;
  color: var(--ym-muted);
}
.payout-amount {
  display: block;
  margin-top: 18rpx;
  color: var(--ym-price);
  font-size: 48rpx;
  font-weight: 700;
  font-family: var(--ym-font-display);
}
.payout-meta {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 8rpx 16rpx;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
}
.payout-txn {
  margin-top: 14rpx;
  padding-top: 12rpx;
  border-top: 1rpx dashed var(--ym-line);
  color: var(--ym-muted);
  font-size: 22rpx;
}
.payout-remark {
  margin-top: 10rpx;
  color: var(--ym-disabled);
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
