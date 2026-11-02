<template>
  <view class="page">
    <view class="orders-entry" @click="openOrders">
      <AppIcon name="order" tone="brand" :size="34" />
      <text>兑换记录</text>
      <AppIcon name="chevron" tone="muted" :size="30" />
    </view>

    <scroll-view scroll-x class="category-scroll" :show-scrollbar="false">
      <view class="category-row">
        <view class="category-chip" :class="{ active: !categoryId }" @click="selectCategory('')">全部</view>
        <view
          v-for="item in categories"
          :key="item.id"
          class="category-chip"
          :class="{ active: categoryId === item.id }"
          @click="selectCategory(item.id)"
        >{{ item.name }}</view>
      </view>
    </scroll-view>

    <view v-if="!initialized || (loading && !products.length)" class="state">正在准备积分好物...</view>
    <view v-else-if="loadError && !products.length" class="state">
      <text>{{ loadError }}</text>
      <text class="state-retry" @click="initializePage">重新加载</text>
    </view>
    <view v-else-if="!products.length" class="state empty-state">
      <AppIcon name="box" tone="muted" :size="60" />
      <text class="state-title">当前分类暂无可兑换商品</text>
      <text class="state-copy">可以看看其他分类的积分好物</text>
    </view>
    <view v-else class="product-list">
      <view v-for="item in products" :key="item.id" class="product-item" @click="openDetail(item.id)">
        <image class="product-image" :src="imageUrl(item.mainImage)" mode="aspectFill" />
        <view class="product-copy">
          <text class="product-type">{{ productTypeText(item.productType) }}</text>
          <text class="product-name">{{ item.name }}</text>
          <view class="product-meta">
            <text>{{ displayNumber(item.minPointsPrice) }} 积分起</text>
            <text v-if="item.stock != null" class="meta-separator">·</text>
            <text v-if="item.stock != null" :class="{ 'sold-out': Number(item.stock) <= 0 }">
              {{ Number(item.stock) <= 0 ? '已售罄' : `库存 ${item.stock}` }}
            </text>
          </view>
        </view>
        <AppIcon name="chevron" tone="muted" :size="30" />
      </view>
    </view>
    <view v-if="loading && products.length" class="more-state">加载中...</view>
    <ListBoundary v-else-if="!hasMore && products.length" text="积分商品已全部展示" />
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { fetchPointsMallCategories, fetchPointsMallProducts } from '@/utils/api.js'
import { getPointsProductTypeText } from '@/utils/pointsMall.js'

const categories = ref([])
const products = ref([])
const categoryId = ref('')
const current = ref(1)
const loading = ref(false)
const hasMore = ref(true)
const loadError = ref('')
const initialized = ref(false)
const pageSize = 12

function imageUrl(key) { return key ? getStoragePreviewUrl(key) : '/static/logo.png' }
function productTypeText(value) { return getPointsProductTypeText(value) || '积分商品' }
function displayNumber(value) { return value == null || value === '' ? '--' : value }

async function loadBase() {
  categories.value = await fetchPointsMallCategories() || []
}

async function loadProducts(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  if (reset) { current.value = 1; products.value = []; hasMore.value = true }
  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchPointsMallProducts({ current: current.value, size: pageSize, categoryId: categoryId.value || undefined })
    const records = data?.records || []
    products.value = reset ? records : products.value.concat(records)
    hasMore.value = Number(data?.current || current.value) < Number(data?.pages || 0)
    if (hasMore.value) current.value += 1
  } catch (error) {
    loadError.value = error?.message || '积分商品加载失败，请稍后重试'
    uni.showToast({ title: error.message || '积分商品加载失败', icon: 'none' })
  } finally { loading.value = false }
}

function selectCategory(id) { categoryId.value = id; loadProducts(true) }
function openDetail(id) { uni.navigateTo({ url: `/pages/points-mall/detail?id=${id}` }) }
function openOrders() { uni.navigateTo({ url: '/pages/points-mall/orders' }) }

async function initializePage() {
  initialized.value = false
  loadError.value = ''
  try {
    await loadBase()
    await loadProducts(true)
  } catch (error) {
    loadError.value = error?.message || '积分商城暂不可用，请稍后重试'
  } finally {
    initialized.value = true
  }
}

onLoad(initializePage)
onReachBottom(() => loadProducts())
onPullDownRefresh(async () => {
  try {
    await initializePage()
  } finally {
    uni.stopPullDownRefresh()
  }
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 16rpx 24rpx calc(56rpx + env(safe-area-inset-bottom));
  color: var(--ym-ink);
  background: #fff;
}

.orders-entry {
  display: grid;
  min-height: 84rpx;
  grid-template-columns: 48rpx minmax(0, 1fr) 40rpx;
  align-items: center;
  box-sizing: border-box;
  margin-bottom: 20rpx;
  padding: 0 4rpx 18rpx;
  border-bottom: 1rpx solid var(--ym-line);
  color: var(--ym-ink);
}

.orders-entry text {
  font-size: 22rpx;
  font-weight: 600;
}

.category-scroll {
  margin-bottom: 24rpx;
  white-space: nowrap;
}

.category-row {
  display: inline-flex;
  gap: 14rpx;
}

.category-chip {
  display: inline-flex;
  min-height: 68rpx;
  align-items: center;
  box-sizing: border-box;
  padding: 0 26rpx;
  color: var(--ym-muted);
  border: 0;
  border-radius: 999rpx;
  background: var(--ym-surface);
  font-size: 24rpx;
}

.category-chip.active {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
  font-weight: 700;
}

.product-list {
  display: flex;
  flex-direction: column;
}

.product-item {
  display: grid;
  min-height: 168rpx;
  grid-template-columns: 136rpx minmax(0, 1fr) 40rpx;
  align-items: center;
  gap: 18rpx;
  box-sizing: border-box;
  padding: 26rpx 32rpx;
  border-bottom: 1rpx solid var(--ym-line);
  background: #fff;
}

.product-item:active {
  opacity: 0.82;
}

.product-image {
  width: 136rpx;
  height: 116rpx;
  border-radius: 12rpx;
  background: var(--ym-paper);
}

.product-copy {
  display: flex;
  min-width: 0;
  align-items: flex-start;
  flex-direction: column;
  gap: 8rpx;
}

.product-name {
  max-width: 100%;
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.product-type {
  display: inline-flex;
  min-height: 40rpx;
  align-items: center;
  box-sizing: border-box;
  padding: 0 12rpx;
  color: var(--ym-muted);
  border: 1rpx solid var(--ym-line-strong);
  border-radius: 8rpx;
  background: var(--ym-surface-subtle);
  font-size: 22rpx;
  font-weight: 600;
}

.product-meta {
  display: flex;
  align-items: center;
  gap: 7rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  font-weight: 500;
}

.product-meta text:first-child {
  color: var(--ym-muted);
}

.product-meta .meta-separator {
  color: var(--ym-muted);
  opacity: .65;
}

.product-meta .sold-out {
  color: var(--ym-price);
}

.state,
.more-state {
  padding: 96rpx 0;
  color: var(--ym-muted);
  text-align: center;
  font-size: 26rpx;
}

.more-state {
  padding: 36rpx 0;
}

.state-retry { display: block; margin-top: 18rpx; color: var(--ym-brand); }

.empty-state {
  display: flex;
  min-height: 560rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16rpx;
}

.state-title {
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
  font-weight: 600;
}

.state-copy {
  color: var(--ym-muted);
  font-size: 21rpx;
}
</style>
