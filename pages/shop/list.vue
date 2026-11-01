<template>
  <view class="shop-list-page">
    <view class="search-panel">
      <view class="search-field">
        <AppIcon name="search" tone="muted" :size="34" />
        <input v-model="keyword" class="search-input" placeholder="搜索店铺" confirm-type="search" @confirm="search" />
      </view>
      <button class="search-button" @click="search">搜索</button>
    </view>

    <view v-if="loading && !shops.length" class="page-state">正在加载店铺...</view>
    <EmptyState
      v-else-if="error && !shops.length"
      icon="close"
      tone="danger"
      title="店铺加载失败"
      :description="error"
      action-text="重新加载"
      fill
      @action="loadShops(true)"
    />
    <EmptyState
      v-else-if="!shops.length"
      :icon="searchedKeyword ? 'search' : 'store'"
      :title="searchedKeyword ? '没有找到相关店铺' : '暂无店铺'"
      :description="searchedKeyword ? '换个关键词试试' : '店铺入驻后会显示在这里'"
      fill
    />

    <view v-else class="shop-list">
      <view v-for="shop in shops" :key="shop.id" class="shop-card" @click="openShop(shop)">
        <image v-if="shop.shopLogo && !shop.logoFailed" class="shop-logo" :src="previewUrl(shop.shopLogo)" mode="aspectFill" @error="shop.logoFailed = true" />
        <view v-else class="shop-logo-placeholder">{{ shopInitial(shop.shopName) }}</view>
        <view class="shop-copy">
          <text class="shop-name">{{ shop.shopName || '未命名店铺' }}</text>
          <text class="shop-products">商品 {{ shop.productCount || 0 }} 件</text>
        </view>
        <AppIcon name="chevron" tone="muted" :size="34" />
      </view>
    </view>

    <view v-if="shops.length && (loading || hasMore)" class="list-footer-state">{{ loading ? '正在加载更多...' : '继续上滑加载' }}</view>
    <ListBoundary v-else-if="shops.length" text="没有更多店铺了" />
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import AppIcon from '@/components/app-icon.vue'
import { fetchShops } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const keyword = ref('')
const searchedKeyword = ref('')
const shops = ref([])
const current = ref(1)
const pages = ref(1)
const loading = ref(false)
const error = ref('')
const pageSize = 10
const hasMore = computed(() => current.value < pages.value)

function previewUrl(fileKey) {
  return getStoragePreviewUrl(fileKey)
}

function shopInitial(name) {
  return String(name || '店').trim().slice(0, 1)
}

function openShop(shop) {
  uni.navigateTo({
    url: `/pages/shop/detail?shopId=${encodeURIComponent(shop.id)}&shopName=${encodeURIComponent(shop.shopName || '')}`
  })
}

async function loadShops(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  loading.value = true
  error.value = ''
  const targetPage = reset ? 1 : current.value + 1
  try {
    const result = await fetchShops({ current: targetPage, size: pageSize, keyword: searchedKeyword.value || undefined })
    const records = (result?.records || []).map((shop) => ({ ...shop, logoFailed: false }))
    shops.value = reset ? records : shops.value.concat(records)
    current.value = Number(result?.current || targetPage)
    pages.value = Number(result?.pages || 1)
  } catch (loadError) {
    error.value = loadError?.message || '请稍后重试'
  } finally {
    loading.value = false
  }
}

function search() {
  searchedKeyword.value = keyword.value.trim()
  loadShops(true)
}

onLoad(() => loadShops(true))
onReachBottom(() => loadShops())
onPullDownRefresh(async () => {
  try {
    await loadShops(true)
  } finally {
    uni.stopPullDownRefresh()
  }
})
</script>

<style scoped>
.shop-list-page { min-height: 100vh; box-sizing: border-box; padding-bottom: 48rpx; background: var(--ym-surface); }
.search-panel { display: grid; grid-template-columns: minmax(0, 1fr) 128rpx; gap: 16rpx; padding: 24rpx; background: var(--ym-surface); }
.search-field { display: flex; height: 72rpx; align-items: center; gap: 16rpx; box-sizing: border-box; padding: 0 22rpx; border: 1rpx solid var(--ym-line); border-radius: var(--ym-radius-control); background: var(--ym-surface); }
.search-icon { position: relative; width: 28rpx; height: 28rpx; flex: 0 0 28rpx; box-sizing: border-box; border: 3rpx solid var(--ym-muted); border-radius: 50%; }
.search-icon-handle { position: absolute; right: -8rpx; bottom: -6rpx; width: 10rpx; height: 3rpx; border-radius: 2rpx; background: var(--ym-muted); transform: rotate(45deg); transform-origin: left center; }
.search-input { min-width: 0; height: 72rpx; flex: 1; padding: 0; border: 0; background: transparent; font-size: 26rpx; }
.search-button { width: 128rpx; height: 72rpx; margin: 0; padding: 0; color: #fff; border-radius: var(--ym-radius-control); background: var(--ym-brand); font-size: 24rpx; font-weight: 700; line-height: 72rpx; }
.shop-list { background: var(--ym-surface); }
.shop-card { display: flex; min-height: 180rpx; align-items: center; gap: 20rpx; box-sizing: border-box; padding: 28rpx 32rpx; border: 0; background: var(--ym-surface); }
.shop-logo, .shop-logo-placeholder { width: 124rpx; height: 124rpx; flex: 0 0 124rpx; border-radius: 20rpx; }
.shop-logo { background: var(--ym-surface-subtle); }
.shop-logo-placeholder { display: flex; align-items: center; justify-content: center; color: #fff; background: var(--ym-brand); font-size: 40rpx; font-weight: 800; }
.shop-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 14rpx; }
.shop-name { overflow: hidden; color: var(--ym-ink); font-size: 28rpx; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
.shop-products { color: var(--ym-muted); font-size: 22rpx; }
.page-state { display: flex; min-height: 480rpx; align-items: center; justify-content: center; flex-direction: column; color: var(--ym-muted); text-align: center; }
.state-title { color: var(--ym-ink); font-size: 30rpx; font-weight: 700; }.state-copy { margin-top: 10rpx; font-size: 24rpx; }
.retry-button { min-width: 176rpx; height: 72rpx; margin-top: 28rpx; color: #fff; border-radius: var(--ym-radius-control); background: var(--ym-brand); font-size: 25rpx; line-height: 72rpx; }
.list-footer-state { display: flex; min-height: 92rpx; align-items: center; justify-content: center; box-sizing: border-box; padding: 24rpx 32rpx 16rpx; color: var(--ym-muted); font-size: 21rpx; text-align: center; }
</style>
