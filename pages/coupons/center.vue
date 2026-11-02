<template>
  <view class="container">
    <view class="coupon-center-note">
      <view class="note-icon">
        <AppIcon name="ticket" tone="white" :size="38" />
      </view>
      <view class="note-copy">
        <text class="note-title">{{ shopApp ? '店铺好券' : '全场好券' }}</text>
        <text class="note-desc">领取后可在确认订单时选择使用</text>
      </view>
    </view>

    <scroll-view class="filter-tabs" scroll-x :show-scrollbar="false">
      <view class="filter-tabs-inner">
        <view
          v-for="tab in tabs"
          :key="tab.id"
          class="tab-item"
          :class="{ active: activeTab === tab.id }"
          @click="switchTab(tab.id)"
        >
          {{ tab.name }}
        </view>
      </view>
    </scroll-view>

    <scroll-view
      class="coupon-list"
      scroll-y
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view v-if="loading && coupons.length === 0" class="state">
        <view class="loading-dot"></view>
        <text class="state-title">正在加载好券</text>
        <text class="state-desc">请稍候，正在查找当前可领取的优惠券</text>
      </view>

      <view v-else-if="loadError && coupons.length === 0" class="state">
        <view class="state-icon">
          <AppIcon name="ticket" tone="muted" :size="40" />
        </view>
        <text class="state-title">领券中心加载失败</text>
        <text class="state-desc">{{ loadError }}</text>
        <text class="state-retry" @click="retry">重新加载</text>
      </view>

      <view v-else-if="coupons.length === 0" class="state">
        <view class="state-icon">
          <AppIcon name="ticket" tone="muted" :size="40" />
        </view>
        <text class="state-title">暂无可领取优惠券</text>
        <text class="state-desc">商家发布新优惠券后会展示在这里</text>
      </view>

      <template v-else>
        <CouponCard
          v-for="coupon in coupons"
          :key="coupon.id"
          :coupon="coupon"
          center
          :claimed="hasReachedLimit(coupon)"
          @action="claimCoupon"
        />
        <view v-if="loadingMore" class="loading-more">继续加载中...</view>
        <ListBoundary v-if="noMore && !loadingMore" text="本页优惠券已全部展示" />
      </template>
    </scroll-view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CouponCard from '@/components/coupon-card.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { BASE_API } from '@/utils/config.js'
import { authRequest } from '@/utils/auth.js'
import { isShopAppBuild } from '@/utils/mall-app-context.js'

const shopApp = isShopAppBuild()
const tabs = [
  { id: 'all', name: '全部', useRange: null },
  { id: 'shop', name: '店铺通用', useRange: 1 },
  { id: 'product', name: '指定商品', useRange: 2 },
  { id: 'category', name: '指定品类', useRange: 3 }
]

const activeTab = ref('all')
const coupons = ref([])
const loading = ref(true)
const loadError = ref('')
const refreshing = ref(false)
const loadingMore = ref(false)
const noMore = ref(false)
const pagination = reactive({ currentPage: 1, pageSize: 10 })

const currentUseRange = computed(() => tabs.find((tab) => tab.id === activeTab.value)?.useRange ?? null)

function switchTab(tabId) {
  if (activeTab.value === tabId) return
  activeTab.value = tabId
  coupons.value = []
  pagination.currentPage = 1
  noMore.value = false
  loadError.value = ''
  fetchCoupons()
}

function onRefresh() {
  if (refreshing.value) return
  refreshing.value = true
  pagination.currentPage = 1
  noMore.value = false
  fetchCoupons()
}

function onLoadMore() {
  if (loading.value || loadingMore.value || noMore.value) return
  loadingMore.value = true
  pagination.currentPage += 1
  fetchCoupons()
}

function retry() {
  pagination.currentPage = 1
  noMore.value = false
  fetchCoupons()
}

function fetchCoupons() {
  const requestedPage = pagination.currentPage
  if (requestedPage === 1) {
    loading.value = true
    loadError.value = ''
  }
  const params = [`current=${requestedPage}`, `size=${pagination.pageSize}`]
  if (currentUseRange.value !== null) {
    params.push(`useRange=${currentUseRange.value}`)
  }

  authRequest({
    url: `${BASE_API}/app/coupon/centerList?${params.join('&')}`,
    method: 'GET',
    header: { 'Content-Type': 'application/json' }
  }, (res) => {
    if (res.statusCode === 200 && res.data?.code === 0) {
      const pageData = res.data?.data || {}
      const records = (pageData.records || []).map(normalizeCoupon)
      coupons.value = requestedPage === 1 ? records : coupons.value.concat(records)
      noMore.value = Number(pageData.current || requestedPage) >= Number(pageData.pages || 1)
    } else {
      loadError.value = res.data?.message || '领券中心加载失败'
      if (requestedPage > 1) pagination.currentPage -= 1
    }
    finishLoading()
  }, () => {
    loadError.value = '网络错误，请稍后重试'
    if (requestedPage > 1) pagination.currentPage -= 1
    finishLoading()
  }, '/pages/coupons/center')
}

function normalizeCoupon(item) {
  return {
    id: item.id,
    shopId: item.shopId,
    shopName: item.shopName,
    name: item.name,
    type: item.type,
    amount: item.amount,
    discount: item.discount,
    minAmount: item.minAmount,
    quantity: item.quantity,
    received: item.received,
    receivedCount: Number(item.receivedCount || 0),
    perLimit: item.perLimit,
    useRange: item.useRange,
    targetId: item.targetId,
    isSupportGroupBuy: item.isSupportGroupBuy,
    beginTime: item.beginTime,
    endTime: item.endTime
  }
}

function hasReachedLimit(coupon) {
  const perLimit = Number(coupon.perLimit || 0)
  return perLimit > 0 && Number(coupon.receivedCount || 0) >= perLimit
}

function claimCoupon(coupon) {
  if (hasReachedLimit(coupon)) return
  authRequest({
    url: `${BASE_API}/app/coupon/receive`,
    method: 'POST',
    header: { 'Content-Type': 'application/json' },
    data: { id: coupon.id }
  }, (res) => {
    if (res.statusCode === 200 && res.data?.code === 0) {
      coupon.receivedCount = Number(coupon.receivedCount || 0) + 1
      coupon.received = Number(coupon.received || 0) + 1
      uni.showToast({ title: '领取成功', icon: 'success', duration: 1500 })
      return
    }
    uni.showToast({ title: res.data?.message || '领取失败', icon: 'none', duration: 1500 })
  }, () => {
    uni.showToast({ title: '领取失败，请重试', icon: 'none', duration: 1500 })
  }, '/pages/coupons/center')
}

function finishLoading() {
  loading.value = false
  refreshing.value = false
  loadingMore.value = false
}

onLoad(() => fetchCoupons())
</script>

<style scoped>
.container {
  display: flex;
  height: 100vh;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
  background: var(--ym-paper);
}

.coupon-center-note {
  display: grid;
  width: calc(100% - 48rpx);
  height: 104rpx;
  grid-template-columns: 76rpx minmax(0, 1fr);
  flex: 0 0 104rpx;
  align-items: center;
  gap: 20rpx;
  box-sizing: border-box;
  margin: 20rpx 24rpx 0;
  padding: 0 24rpx;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.note-icon {
  display: grid;
  width: 76rpx;
  height: 76rpx;
  place-items: center;
  border-radius: 20rpx;
  background: var(--ym-brand);
}

.note-copy { display: flex; min-width: 0; flex-direction: column; gap: 8rpx; }
.note-title { color: var(--ym-ink); font-size: 26rpx; font-weight: 600; }
.note-desc { color: var(--ym-muted); font-size: 20rpx; }

.filter-tabs {
  width: 100%;
  flex: 0 0 80rpx;
  box-sizing: border-box;
  white-space: nowrap;
}

.filter-tabs-inner {
  display: inline-flex;
  gap: 14rpx;
  padding: 18rpx 24rpx 2rpx;
}

.tab-item {
  display: flex;
  height: 60rpx;
  align-items: center;
  justify-content: center;
  padding: 0 22rpx;
  border-radius: 30rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 21rpx;
}

.tab-item.active { color: var(--ym-brand); background: var(--ym-brand-soft); font-weight: 600; }

.coupon-list {
  height: 0;
  min-height: 0;
  flex: 1;
  box-sizing: border-box;
  padding: 16rpx 24rpx 32rpx;
}

.state {
  display: flex;
  min-height: 58vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 72rpx 40rpx;
  box-sizing: border-box;
  text-align: center;
}

.state-icon {
  display: grid;
  width: 88rpx;
  height: 88rpx;
  place-items: center;
  margin-bottom: 24rpx;
  border-radius: 24rpx;
  background: var(--ym-surface);
}

.state-title { color: var(--ym-ink); font-size: 28rpx; font-weight: 600; }
.state-desc { margin-top: 12rpx; color: var(--ym-muted); font-size: 23rpx; line-height: 1.6; }
.state-retry { margin-top: 28rpx; padding: 18rpx 36rpx; border-radius: var(--ym-radius-control); color: #fff; background: var(--ym-brand); font-size: 24rpx; }

.loading-dot {
  width: 28rpx;
  height: 28rpx;
  margin-bottom: 24rpx;
  border: 4rpx solid var(--ym-line);
  border-top-color: var(--ym-brand);
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

.loading-more { padding: 24rpx; color: var(--ym-muted); font-size: 22rpx; text-align: center; }

@keyframes loading-spin { to { transform: rotate(360deg); } }
</style>
