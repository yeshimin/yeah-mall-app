<template>
  <view class="page">
    <view class="activity-summary">
      <view class="summary-meta">
        <text class="status-tag" :class="{ active: activityPurchasable }">{{ activityStatusText }}</text>
        <text class="activity-time">{{ formatRange(activityBeginTime, activityEndTime) }}</text>
      </view>
      <text class="activity-name">{{ activityName }}</text>
      <text class="activity-copy">{{ activitySummaryText }}</text>
    </view>

    <view v-if="!initialized && !products.length" class="page-state">拼团商品加载中...</view>
    <EmptyState
      v-else-if="loadError && !products.length"
      icon="users"
      title="拼团商品加载失败"
      :description="loadError"
      action-text="重新加载"
      fill
      @action="loadProducts(true)"
    />
    <EmptyState
      v-else-if="!products.length"
      icon="box"
      title="暂无拼团商品"
      description="当前活动暂时没有可浏览的商品"
      fill
    />

    <view v-else class="product-list">
      <view v-for="product in products" :key="product.id" class="product-row" @click="openProduct(product)">
        <image class="product-image" :src="product.image" mode="aspectFill" @error="useFallbackImage(product)" />
        <view class="product-copy">
          <text class="product-name">{{ product.name }}</text>
          <text class="product-meta">{{ formatCount(product.minPeople) }} 人成团 · 已售 {{ formatCount(product.sales) }}</text>
          <view class="product-price-row">
            <view class="price-copy">
              <text class="group-price"><text class="price-symbol">¥</text>{{ formatPrice(product.minGroupPrice) }}</text>
              <text v-if="hasPriceRange(product)" class="price-suffix">起</text>
              <text class="origin-price">¥{{ formatPrice(product.minOriginPrice) }}</text>
            </view>
            <text class="product-stock">库存 {{ formatCount(product.groupStock) }}</text>
          </view>
        </view>
        <view class="buy-button" :class="{ ended: !activityPurchasable }" @click.stop="openProduct(product)">
          {{ activityPurchasable ? '去拼团' : '查看' }}
        </view>
      </view>
    </view>

    <view v-if="loadingMore" class="load-more">加载中...</view>
    <ListBoundary v-else-if="initialized && products.length && !hasMore" text="活动商品已全部展示" />
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { authRequest } from '@/utils/auth.js'

const activityId = ref('')
const activityName = ref('拼团活动')
const activityStatus = ref('')
const activityPurchasable = ref(false)
const activityBeginTime = ref('')
const activityEndTime = ref('')
const products = ref([])
const current = ref(1)
const pageSize = 10
const hasMore = ref(true)
const loading = ref(false)
const loadingMore = ref(false)
const initialized = ref(false)
const loadError = ref('')

const activityStatusText = computed(() => {
  if (activityStatus.value === '6') return '已结束'
  return activityPurchasable.value ? '进行中' : '暂不可参与'
})

const activitySummaryText = computed(() => activityPurchasable.value
  ? '活动结束后仅成团订单可由商家安排发货。'
  : '当前活动不可继续参团，商品与拼团结果仍可查看。')

function request(options) {
  return new Promise((resolve, reject) => authRequest(options, resolve, reject))
}

async function loadProducts(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  if (!activityId.value) {
    loadError.value = '缺少拼团活动ID'
    initialized.value = true
    return
  }
  if (reset) {
    current.value = 1
    hasMore.value = true
  }

  loading.value = true
  loadingMore.value = !reset && products.value.length > 0
  loadError.value = ''
  try {
    const res = await request({
      url: `${BASE_API}/app/groupBuy/queryProduct?activityId=${encodeURIComponent(activityId.value)}&current=${current.value}&size=${pageSize}`,
      method: 'GET'
    })
    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '拼团商品加载失败')
    }

    const data = res.data.data || {}
    const records = (data.records || []).map((item) => ({
      ...item,
      id: String(item.id),
      image: item.mainImage ? getStoragePreviewUrl(item.mainImage) : '/static/logo.png'
    }))
    if (records.length) {
      const activity = records[0]
      activityName.value = activity.activityName || activityName.value
      activityStatus.value = String(activity.activityStatus || activityStatus.value)
      activityBeginTime.value = activity.activityBeginTime || activityBeginTime.value
      activityEndTime.value = activity.activityEndTime || activityEndTime.value
      if (typeof activity.activityPurchasable === 'boolean') {
        activityPurchasable.value = activity.activityPurchasable
      }
    }
    products.value = reset ? records : products.value.concat(records)
    const page = Number(data.current || current.value)
    const pages = Number(data.pages || 0)
    hasMore.value = page < pages
    if (hasMore.value) current.value = page + 1
  } catch (error) {
    loadError.value = error?.message || '网络错误，请稍后重试'
    if (products.value.length) {
      uni.showToast({ title: loadError.value, icon: 'none' })
    }
  } finally {
    loading.value = false
    loadingMore.value = false
    initialized.value = true
  }
}

function useFallbackImage(product) {
  product.image = '/static/logo.png'
}

function formatShortTime(value) {
  if (!value) return '--'
  const text = String(value).replace('T', ' ')
  const matched = text.match(/^\d{4}-(\d{2})-(\d{2})\s+(\d{2}:\d{2})/)
  if (!matched) return text
  return `${Number(matched[1])}月${Number(matched[2])}日 ${matched[3]}`
}

function formatRange(beginTime, endTime) {
  const begin = formatShortTime(beginTime)
  const end = formatShortTime(endTime)
  const beginDate = String(beginTime || '').replace('T', ' ').slice(0, 10)
  const endDate = String(endTime || '').replace('T', ' ').slice(0, 10)
  if (beginDate && beginDate === endDate && end !== '--') {
    return `${begin} – ${String(endTime).replace('T', ' ').slice(11, 16)}`
  }
  return `${begin} – ${end}`
}

function formatPrice(value) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? '--' : Number(value).toFixed(2)
}

function hasPriceRange(product) {
  const minPrice = Number(product.minGroupPrice)
  const maxPrice = Number(product.maxGroupPrice)
  return Number.isFinite(minPrice) && Number.isFinite(maxPrice) && maxPrice > minPrice
}

function formatCount(value) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? '--' : Number(value)
}

function openProduct(product) {
  const query = [
    `productId=${encodeURIComponent(product.id)}`,
    'scene=groupBuy',
    `activityId=${encodeURIComponent(activityId.value)}`,
    `activityBeginTime=${encodeURIComponent(activityBeginTime.value)}`,
    `activityEndTime=${encodeURIComponent(activityEndTime.value)}`
  ].join('&')
  uni.navigateTo({ url: `/pages/product/detail?${query}` })
}

onLoad((options = {}) => {
  activityId.value = options.activityId ? decodeURIComponent(options.activityId) : ''
  activityName.value = options.activityName ? decodeURIComponent(options.activityName) : '拼团活动'
  activityStatus.value = options.activityStatus ? decodeURIComponent(options.activityStatus) : ''
  activityPurchasable.value = options.activityPurchasable === '1'
  activityBeginTime.value = options.activityBeginTime ? decodeURIComponent(options.activityBeginTime) : ''
  activityEndTime.value = options.activityEndTime ? decodeURIComponent(options.activityEndTime) : ''
  loadProducts(true)
})

onReachBottom(() => loadProducts(false))
onPullDownRefresh(async () => {
  try {
    await loadProducts(true)
  } finally {
    uni.stopPullDownRefresh()
  }
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: calc(32rpx + env(safe-area-inset-bottom));
  color: var(--ym-ink);
  background: #fff;
}

.activity-summary {
  display: flex;
  flex-direction: column;
  padding: 30rpx 32rpx 32rpx;
  border-bottom: 16rpx solid var(--ym-paper);
  background: #fff;
}

.summary-meta { display: flex; min-width: 0; align-items: center; justify-content: space-between; gap: 20rpx; }

.status-tag {
  flex: 0 0 auto;
  padding: 5rpx 12rpx;
  color: var(--ym-muted);
  border-radius: 8rpx;
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.status-tag.active { color: var(--ym-brand); background: var(--ym-brand-soft); }
.activity-time { overflow: hidden; color: var(--ym-muted); font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.activity-name { margin-top: 16rpx; color: var(--ym-ink); font-size: 34rpx; font-weight: 700; }
.activity-copy { margin-top: 10rpx; color: var(--ym-muted); font-size: 24rpx; line-height: 1.55; }
.product-list { background: #fff; }

.product-row {
  position: relative;
  display: grid;
  grid-template-columns: 180rpx minmax(0, 1fr) 116rpx;
  align-items: center;
  gap: 22rpx;
  padding: 28rpx 32rpx;
  background: #fff;
  -webkit-tap-highlight-color: transparent;
}

.product-row::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.product-row:active { background: var(--ym-surface-subtle); }
.product-image { width: 180rpx; height: 180rpx; border-radius: var(--ym-radius-control); background: var(--ym-surface-subtle); }
.product-copy { display: flex; min-width: 0; flex-direction: column; }
.product-name { display: -webkit-box; overflow: hidden; color: var(--ym-ink); font-size: 28rpx; font-weight: 700; line-height: 1.4; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.product-meta { overflow: hidden; margin-top: 12rpx; color: var(--ym-muted); font-size: 21rpx; text-overflow: ellipsis; white-space: nowrap; }
.product-price-row { display: flex; align-items: baseline; justify-content: space-between; gap: 12rpx; margin-top: 18rpx; }
.price-copy { display: flex; min-width: 0; align-items: baseline; gap: 10rpx; }
.group-price { color: var(--ym-price); font-size: 36rpx; font-weight: 700; }
.price-symbol { font-size: 22rpx; }
.price-suffix { margin-left: -4rpx; color: var(--ym-price); font-size: 20rpx; }
.origin-price { color: var(--ym-muted); font-size: 20rpx; text-decoration: line-through; }
.product-stock { flex: 0 0 auto; color: var(--ym-muted); font-size: 20rpx; }

.buy-button {
  display: flex;
  height: 64rpx;
  align-self: end;
  align-items: center;
  justify-content: center;
  margin-bottom: 2rpx;
  color: #fff;
  border-radius: 16rpx;
  background: var(--ym-brand);
  font-size: 23rpx;
  font-weight: 600;
  white-space: nowrap;
}

.buy-button.ended { color: var(--ym-brand); background: var(--ym-brand-soft); }
.page-state,
.load-more { padding: 96rpx 32rpx; color: var(--ym-muted); font-size: 26rpx; text-align: center; }
.load-more { padding: 32rpx; }

:deep(.list-boundary-line) {
  width: 72rpx;
  height: 2rpx;
  background: var(--ym-line);
}
</style>
