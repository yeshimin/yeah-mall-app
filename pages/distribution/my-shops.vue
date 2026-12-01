<template>
  <view class="distribution-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="我的推广"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <EmptyState
      v-if="!authenticated"
      icon="user"
      title="登录后查看我的推广"
      description="登录后可查看你推广的店铺、团队与佣金。"
      action-text="去登录"
      fill
      @action="goLogin"
    />

    <view v-else-if="pageLoading" class="page-state">推广店铺加载中...</view>

    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="推广信息加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadPage"
    />

    <EmptyState
      v-else-if="shops.length === 0"
      icon="store"
      title="还没有推广任何店铺"
      description="进入店铺页申请成为推广员，审核通过后这里会展示该店铺的推广数据。"
      action-text="去逛逛"
      fill
      @action="goHome"
    />

    <view v-else class="shop-list">
      <view
        v-for="shop in shops"
        :key="shop.shopId"
        class="section shop-card"
        @click="openShop(shop)"
      >
        <image
          v-if="shop.shopLogo"
          class="shop-logo"
          :src="getStoragePreviewUrl(shop.shopLogo)"
          mode="aspectFill"
        />
        <view v-else class="shop-logo shop-logo-placeholder">
          <AppIcon name="store" tone="brand" :size="36" />
        </view>
        <view class="shop-copy">
          <view class="shop-head">
            <text class="shop-name">{{ shop.shopName || '店铺' }}</text>
            <text class="status-pill" :class="statusClass(shop)">{{ statusText(shop) }}</text>
          </view>
          <view v-if="shop.promoterStatus === '2'" class="shop-stats">
            <view class="shop-stat">
              <text class="shop-stat-label">累计佣金</text>
              <text class="shop-stat-value">¥{{ money(shop.totalCommission) }}</text>
            </view>
            <view class="shop-stat">
              <text class="shop-stat-label">可打款</text>
              <text class="shop-stat-value">¥{{ money(shop.availableCommission) }}</text>
            </view>
          </view>
          <text v-else class="shop-hint">{{ statusHint(shop) }}</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="28" />
      </view>
      <text class="list-tip">各店铺的团队、佣金与邀请码相互独立，点击卡片查看对应店铺</text>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import { isAuthenticated } from '@/utils/auth.js'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { fetchMyDistributionShops } from '@/utils/distribution.js'

const navBarHeight = ref(0)
const authenticated = ref(isAuthenticated())
const pageLoading = ref(false)
const pageError = ref('')
const shops = ref([])

function money(value) {
  return Number(value || 0).toFixed(2)
}

function statusText(shop) {
  return {
    '1': '审核中',
    '2': '推广员',
    '3': '已拒绝',
    '4': '已停用',
  }[shop.promoterStatus] || '未申请'
}

function statusClass(shop) {
  return {
    success: shop.promoterStatus === '2',
    warning: shop.promoterStatus === '1',
    danger: shop.promoterStatus === '3' || shop.promoterStatus === '4',
  }
}

function statusHint(shop) {
  if (shop.promoterStatus === '1') return '申请审核中，通过后可查看该店推广数据'
  if (shop.promoterStatus === '3') return '申请未通过，可到店铺页重新申请'
  if (shop.promoterStatus === '4') return '推广员身份已停用，如有疑问请联系商家'
  return '查看该店铺推广中心'
}

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

async function loadPage() {
  if (!authenticated.value) return
  pageLoading.value = true
  pageError.value = ''
  try {
    const list = await fetchMyDistributionShops()
    shops.value = list || []
    if (shops.value.length === 1) {
      // 仅推广一家店铺时直跳该店推广中心，跳过列表
      const only = shops.value[0]
      uni.redirectTo({
        url: `/pages/distribution/center?shopId=${encodeURIComponent(only.shopId)}&shopName=${encodeURIComponent(only.shopName || '')}`,
      })
    }
  } catch (error) {
    if (error?.message === 'AUTH_401') {
      authenticated.value = false
      return
    }
    pageError.value = error?.message || '推广信息加载失败'
  } finally {
    pageLoading.value = false
  }
}

function openShop(shop) {
  uni.navigateTo({
    url: `/pages/distribution/center?shopId=${encodeURIComponent(shop.shopId)}&shopName=${encodeURIComponent(shop.shopName || '')}`,
  })
}

function goBack() {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/profile/profile' })
}

function goLogin() {
  uni.navigateTo({ url: '/pages/login/index' })
}

function goHome() {
  uni.switchTab({ url: '/pages/index/index' })
}

onLoad(() => {
  loadPage()
})

// 登录成功返回本页时 onLoad 不会重跑；从推广中心返回时也刷新列表状态
let firstShow = true
onShow(() => {
  if (firstShow) {
    firstShow = false
    return
  }
  if (isAuthenticated()) authenticated.value = true
  if (authenticated.value) loadPage()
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
.shop-list {
  padding-top: 16rpx;
}
.section {
  margin-top: 16rpx;
  padding: 28rpx 32rpx;
  background: var(--ym-surface);
}
.shop-card {
  display: flex;
  align-items: center;
  gap: 24rpx;
  margin-top: 0;
  margin-bottom: 16rpx;
}
.shop-logo {
  width: 96rpx;
  height: 96rpx;
  flex: none;
  border-radius: 24rpx;
  background: var(--ym-brand-soft);
}
.shop-logo-placeholder {
  display: grid;
  place-items: center;
}
.shop-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}
.shop-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
}
.shop-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}
.status-pill {
  flex: none;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
  font-size: 20rpx;
  white-space: nowrap;
}
.status-pill.warning {
  background: var(--ym-warning-soft);
  color: var(--ym-warning);
}
.status-pill.danger {
  background: var(--ym-price-soft);
  color: var(--ym-danger);
}
.shop-stats {
  display: flex;
  gap: 40rpx;
}
.shop-stat {
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.shop-stat-label {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.shop-stat-value {
  color: var(--ym-price);
  font-size: 30rpx;
  font-weight: 700;
  font-family: var(--ym-font-display);
}
.shop-hint {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.list-tip {
  display: block;
  margin: 8rpx 32rpx 0;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.65;
  text-align: center;
}
.state-empty {
  margin-top: 16rpx;
}
</style>
