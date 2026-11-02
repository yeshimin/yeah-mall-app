<template>
  <view class="container">
    <view class="coupon-entry-section">
      <view class="coupon-center-entry" @click="openCouponCenter">
        <view class="entry-icon">
          <AppIcon name="ticket" tone="white" :size="34" />
        </view>
        <view class="entry-copy">
          <text class="entry-title">{{ shopApp ? '领取店铺优惠券' : '更多店铺好券等你领' }}</text>
          <text class="entry-desc">领取后可在确认订单时选择使用</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="30" />
      </view>
    </view>

    <view class="coupon-tabs">
      <view
        v-for="tab in tabs"
        :key="tab.id"
        class="tab-item"
        :class="{ active: activeTab === tab.id }"
        @click="switchTab(tab.id)"
      >
        <text>{{ tab.name }}</text>
      </view>
    </view>

    <scroll-view
      class="coupon-list"
      scroll-y
      refresher-enabled
      :refresher-triggered="refreshing"
      @refresherrefresh="onRefresh"
      @scrolltolower="onLoadMore"
    >
      <view v-if="loading && currentCoupons.length === 0" class="state">
        <view class="loading-dot"></view>
        <text class="state-title">正在加载优惠券</text>
        <text class="state-desc">请稍候，正在整理你的优惠券</text>
      </view>

      <view v-else-if="loadError && currentCoupons.length === 0" class="state">
        <view class="state-icon">
          <AppIcon name="ticket" tone="muted" :size="40" />
        </view>
        <text class="state-title">优惠券加载失败</text>
        <text class="state-desc">{{ loadError }}</text>
        <text class="state-retry" @click="retry">重新加载</text>
      </view>

      <view v-else-if="currentCoupons.length === 0" class="state">
        <view class="state-icon">
          <AppIcon name="ticket" tone="muted" :size="40" />
        </view>
        <text class="state-title">{{ emptyTitle }}</text>
        <text class="state-desc">{{ emptyDescription }}</text>
        <text v-if="activeTab === 'available'" class="state-retry" @click="openCouponCenter">去领券</text>
      </view>

      <template v-else>
        <CouponCard
          v-for="coupon in currentCoupons"
          :key="coupon.id"
          :coupon="coupon"
          :state="couponState"
          @action="useCoupon"
        />
        <view v-if="loadingMore" class="loading-more">继续加载中...</view>
        <ListBoundary v-if="noMore && !loadingMore" text="没有更多优惠券了" />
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
  { id: 'available', name: '可使用', condition: 1 },
  { id: 'used', name: '已使用', condition: 2 },
  { id: 'expired', name: '已失效', condition: 3 }
]

const activeTab = ref('available')
const availableCoupons = ref([])
const usedCoupons = ref([])
const expiredCoupons = ref([])
const loading = ref(true)
const loadError = ref('')
const refreshing = ref(false)
const loadingMore = ref(false)
const noMore = ref(false)
const pagination = reactive({ currentPage: 1, pageSize: 10 })

const currentCoupons = computed(() => currentListRef().value)
const couponState = computed(() => activeTab.value === 'used' ? 'used' : activeTab.value === 'expired' ? 'expired' : 'available')
const emptyTitle = computed(() => activeTab.value === 'used' ? '暂无已使用优惠券' : activeTab.value === 'expired' ? '暂无已失效优惠券' : '暂无可用优惠券')
const emptyDescription = computed(() => activeTab.value === 'available' ? '领取优惠券后会显示在这里' : '优惠券状态变化后会显示在这里')

function currentListRef() {
  if (activeTab.value === 'used') return usedCoupons
  if (activeTab.value === 'expired') return expiredCoupons
  return availableCoupons
}

function currentCondition() {
  return tabs.find((tab) => tab.id === activeTab.value)?.condition || 1
}

function switchTab(tabId) {
  if (activeTab.value === tabId) return
  activeTab.value = tabId
  pagination.currentPage = 1
  noMore.value = false
  loadError.value = ''
  currentListRef().value = []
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
  authRequest({
    url: `${BASE_API}/app/coupon/receiveList?condition=${currentCondition()}&current=${requestedPage}&size=${pagination.pageSize}`,
    method: 'GET',
    header: { 'Content-Type': 'application/json' }
  }, (res) => {
    if (res.statusCode === 200 && res.data?.code === 0) {
      const pageData = res.data?.data || {}
      const records = (pageData.records || []).map(normalizeCoupon)
      const target = currentListRef()
      target.value = requestedPage === 1 ? records : target.value.concat(records)
      noMore.value = Number(pageData.current || requestedPage) >= Number(pageData.pages || 1)
    } else {
      loadError.value = res.data?.message || '优惠券加载失败'
      if (requestedPage > 1) pagination.currentPage -= 1
    }
    finishLoading()
  }, () => {
    loadError.value = '网络错误，请稍后重试'
    if (requestedPage > 1) pagination.currentPage -= 1
    finishLoading()
  }, '/pages/coupons/list')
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
    useRange: item.useRange,
    targetId: item.targetId,
    isSupportGroupBuy: item.isSupportGroupBuy,
    beginTime: item.beginTime,
    endTime: item.endTime,
    isUsed: item.isUsed,
    usedTime: item.usedTime
  }
}

function finishLoading() {
  loading.value = false
  refreshing.value = false
  loadingMore.value = false
}

function openCouponCenter() {
  uni.navigateTo({ url: '/pages/coupons/center' })
}

function useCoupon(coupon) {
  if (Number(coupon.useRange) === 2 && coupon.targetId) {
    uni.navigateTo({ url: `/pages/product/detail?id=${encodeURIComponent(coupon.targetId)}` })
    return
  }
  if (Number(coupon.useRange) === 3 && coupon.targetId) {
    uni.navigateTo({ url: `/pages/product/list?categoryId=${encodeURIComponent(coupon.targetId)}` })
    return
  }
  if (coupon.shopId) {
    uni.navigateTo({
      url: `/pages/shop/detail?shopId=${encodeURIComponent(coupon.shopId)}&shopName=${encodeURIComponent(coupon.shopName || '')}`
    })
    return
  }
  uni.navigateTo({ url: '/pages/product/list' })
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

.coupon-tabs {
  display: flex;
  height: 80rpx;
  flex: 0 0 80rpx;
  border-bottom: 1rpx solid var(--ym-line);
  background: var(--ym-surface);
}

.tab-item {
  display: flex;
  position: relative;
  flex: 1;
  align-items: center;
  justify-content: center;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.tab-item.active {
  color: var(--ym-brand);
  font-weight: 600;
}

.tab-item.active::after {
  position: absolute;
  right: 24rpx;
  bottom: 0;
  left: 24rpx;
  height: 4rpx;
  border-radius: 2rpx;
  background: var(--ym-brand);
  content: '';
}

.coupon-entry-section {
  flex: 0 0 auto;
  box-sizing: border-box;
  padding: 20rpx 24rpx;
  background: var(--ym-surface);
}

.coupon-center-entry {
  display: grid;
  width: 100%;
  height: 96rpx;
  grid-template-columns: 64rpx minmax(0, 1fr) 36rpx;
  align-items: center;
  gap: 18rpx;
  box-sizing: border-box;
  padding: 0 22rpx;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.entry-icon {
  display: grid;
  width: 64rpx;
  height: 64rpx;
  place-items: center;
  border-radius: 18rpx;
  background: var(--ym-brand);
}

.entry-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 6rpx;
}

.entry-title {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 23rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.entry-desc { color: var(--ym-muted); font-size: 20rpx; }

.coupon-list {
  height: 0;
  min-height: 0;
  flex: 1;
  box-sizing: border-box;
  padding: 20rpx 24rpx 32rpx;
}

.state {
  display: flex;
  min-height: 60vh;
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
