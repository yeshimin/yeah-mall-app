<template>
  <view class="page">
    <view v-if="activity" class="activity-summary">
      <view class="summary-meta">
        <text class="status-tag" :class="{ active: activity.purchasable }">{{ activityStatusText }}</text>
        <text class="activity-time">活动时间 · {{ formatRange(activity.activityBeginTime, activity.activityEndTime) }}</text>
      </view>
      <text class="activity-name">{{ activity.name }}</text>
      <text class="activity-copy">{{ activitySummaryText }}</text>
    </view>

    <scroll-view v-if="activity && sessions.length" scroll-x class="session-scroll" :show-scrollbar="false">
      <view class="session-row">
        <view
          v-for="session in sessionOptions"
          :key="session.id"
          class="session-tab"
          :class="{ active: selectedSessionId === session.id }"
          @click="selectSession(session.id)"
        >
          <text class="session-name">{{ session.displayName || session.name }}</text>
          <text class="session-status">{{ sessionStatusText(session) }}</text>
        </view>
      </view>
    </scroll-view>

    <view v-if="(!initialized || loading) && !products.length" class="page-state">秒杀商品加载中...</view>
    <EmptyState
      v-else-if="loadError && !products.length"
      icon="clock"
      title="秒杀商品加载失败"
      :description="loadError"
      action-text="重新加载"
      fill
      @action="initializePage"
    />
    <EmptyState
      v-else-if="!products.length"
      icon="box"
      title="当前场次暂无商品"
      description="可以切换其他场次继续浏览"
      fill
    />

    <view v-else class="product-list">
      <view v-for="product in products" :key="product.id" class="product-row" @click="openProduct(product)">
        <image class="product-image" :src="product.image" mode="aspectFill" @error="useFallbackImage(product)" />
        <view class="product-copy">
          <text class="product-name">{{ product.name }}</text>
          <text class="product-meta">{{ product.shopName || product.mchName || '商城店铺' }} · {{ sessionDisplayName(product) }}</text>
          <view class="product-price-row">
            <view class="price-copy">
              <text class="seckill-price"><text class="price-symbol">¥</text>{{ product.seckillPrice }}</text>
              <text class="origin-price">¥{{ product.originalPrice }}</text>
            </view>
            <text class="product-sales">已售 {{ product.sales }}</text>
          </view>
        </view>
        <view class="buy-button" :class="{ disabled: !canBuy(product) }" @click.stop="handleBuy(product)">
          {{ productButtonText(product) }}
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
import { authRequest } from '@/utils/auth.js'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'

const activityId = ref('')
const activity = ref(null)
const sessions = ref([])
const selectedSessionId = ref('')
const products = ref([])
const current = ref(1)
const hasMore = ref(true)
const loading = ref(false)
const loadingMore = ref(false)
const initialized = ref(false)
const loadError = ref('')
const pageSize = 10

const sessionOptions = computed(() => [
  { id: '', name: '全部', status: activity.value?.purchasable ? '进行中' : '仅查看' },
  ...sessions.value
])

const activityStatusText = computed(() => activity.value?.purchasable ? '进行中' : '已结束')
const activitySummaryText = computed(() => activity.value?.purchasable
  ? '选择当前场次商品，秒杀库存售完即止。'
  : '活动已经结束，商品仅供查看。')

function request(options) {
  return new Promise((resolve, reject) => authRequest(options, resolve, reject))
}

async function fetchActivityDetail() {
  const res = await request({
    url: `${BASE_API}/app/seckill/queryActivityDetail?id=${encodeURIComponent(activityId.value)}`,
    method: 'GET',
    header: { 'Content-Type': 'application/json' }
  })
  if (res.statusCode !== 200 || res.data.code !== 0) {
    throw new Error((res.data && res.data.message) || '秒杀活动加载失败')
  }
  activity.value = res.data.data || null
  sessions.value = (activity.value?.sessions || []).map((item) => ({
    ...item,
    id: String(item.id),
    displayName: formatSessionName(item)
  }))
  const currentSession = sessions.value.find((item) => item.purchasable)
  selectedSessionId.value = currentSession ? currentSession.id : ''
}

async function loadProducts(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  if (reset) {
    current.value = 1
    hasMore.value = true
    products.value = []
  }

  loading.value = true
  loadingMore.value = !reset && products.value.length > 0
  loadError.value = ''
  try {
    const sessionQuery = selectedSessionId.value
      ? `&sessionId=${encodeURIComponent(selectedSessionId.value)}`
      : ''
    const res = await request({
      url: `${BASE_API}/app/seckill/queryProduct?activityId=${encodeURIComponent(activityId.value)}${sessionQuery}&current=${current.value}&size=${pageSize}`,
      method: 'GET',
      header: { 'Content-Type': 'application/json' }
    })
    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '秒杀商品加载失败')
    }

    const data = res.data.data || {}
    const records = (data.records || []).map((item) => ({
      ...item,
      id: String(item.id),
      sessionId: String(item.sessionId || ''),
      image: item.mainImage ? getStoragePreviewUrl(item.mainImage) : '/static/logo.png',
      seckillPrice: formatPrice(item.minSeckillPrice),
      originalPrice: formatPrice(item.minOriginPrice),
      sales: Number(item.sales || 0)
    }))
    products.value = reset ? records : products.value.concat(records)
    const page = Number(data.current || current.value)
    const pages = Number(data.pages || 0)
    hasMore.value = page < pages
    if (hasMore.value) current.value = page + 1
  } catch (error) {
    loadError.value = error?.message || '网络错误，请稍后重试'
    if (!reset && products.value.length) {
      uni.showToast({ title: loadError.value, icon: 'none' })
    }
  } finally {
    loading.value = false
    loadingMore.value = false
  }
}

async function initializePage() {
  initialized.value = false
  loadError.value = ''
  try {
    await fetchActivityDetail()
    await loadProducts(true)
  } catch (error) {
    loadError.value = error?.message || '秒杀活动暂不可用'
  } finally {
    initialized.value = true
  }
}

function selectSession(id) {
  if (selectedSessionId.value === id || loading.value) return
  selectedSessionId.value = id
  loadProducts(true)
}

function sessionForProduct(product) {
  return sessions.value.find((item) => item.id === String(product.sessionId || ''))
}

function sessionDisplayName(product) {
  return sessionForProduct(product)?.displayName || product.sessionName || '秒杀场次'
}

function formatSessionName(session) {
  const text = String(session?.beginTime || '').replace('T', ' ')
  const matched = text.match(/\s(\d{2}:\d{2})/)
  return matched ? `${matched[1]} 场` : (session?.name || '秒杀场次')
}

function canBuy(product) {
  return activity.value?.purchasable === true && sessionForProduct(product)?.purchasable === true
}

function productButtonText(product) {
  if (activity.value?.purchasable !== true) return '已结束'
  const session = sessionForProduct(product)
  if (!session) return '查看'
  return session.purchasable ? '抢购' : sessionStatusText(session)
}

function handleBuy(product) {
  if (!canBuy(product)) return
  openProduct(product)
}

function openProduct(product) {
  uni.navigateTo({
    url: `/pages/product/detail?productId=${encodeURIComponent(product.id)}&scene=seckill&activityId=${encodeURIComponent(activityId.value)}`
  })
}

function sessionStatusText(session) {
  if (session.id === '') return session.status
  if (session.purchasable) return '进行中'
  const now = parseDate(activity.value?.serverTime)
  const begin = parseDate(session.beginTime)
  const end = parseDate(session.endTime)
  if (now && begin && now < begin) return '未开始'
  if (now && end && now > end) return '已结束'
  return activity.value?.purchasable ? '不可抢购' : '已结束'
}

function parseDate(value) {
  if (!value) return null
  const date = new Date(String(value).replace('T', ' ').replace(/-/g, '/'))
  return Number.isNaN(date.getTime()) ? null : date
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

function useFallbackImage(product) {
  product.image = '/static/logo.png'
}

onLoad((options = {}) => {
  activityId.value = options.activityId ? decodeURIComponent(options.activityId) : ''
  if (!activityId.value) {
    loadError.value = '缺少秒杀活动ID'
    initialized.value = true
    return
  }
  initializePage()
})

onReachBottom(() => loadProducts(false))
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

.summary-meta {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.status-tag {
  flex: 0 0 auto;
  padding: 5rpx 12rpx;
  color: var(--ym-muted);
  border-radius: 8rpx;
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.status-tag.active {
  color: var(--ym-price);
  background: var(--ym-price-soft);
}

.activity-time {
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-name {
  margin-top: 16rpx;
  color: var(--ym-ink);
  font-size: 34rpx;
  font-weight: 700;
}

.activity-copy {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.55;
}

.session-scroll {
  width: 100%;
  border-bottom: 1rpx solid var(--ym-line);
  background: #fff;
  white-space: nowrap;
}

.session-row { display: inline-flex; padding: 0 16rpx; }

.session-tab {
  position: relative;
  display: flex;
  min-width: 156rpx;
  height: 104rpx;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  color: var(--ym-muted);
}

.session-tab::after {
  position: absolute;
  right: 44rpx;
  bottom: 0;
  left: 44rpx;
  height: 4rpx;
  border-radius: 4rpx;
  background: transparent;
  content: '';
}

.session-tab.active { color: var(--ym-brand); }
.session-tab.active::after { background: var(--ym-brand); }
.session-name { font-size: 25rpx; font-weight: 600; }
.session-status { margin-top: 7rpx; font-size: 20rpx; }

.product-list { background: #fff; }

.product-row {
  position: relative;
  display: grid;
  grid-template-columns: 180rpx minmax(0, 1fr) 104rpx;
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

.product-image {
  width: 180rpx;
  height: 168rpx;
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface-subtle);
}

.product-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.product-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-meta {
  overflow: hidden;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 21rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.product-price-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12rpx;
  margin-top: 20rpx;
}

.price-copy { display: flex; align-items: baseline; gap: 10rpx; }
.seckill-price { color: var(--ym-price); font-size: 36rpx; font-weight: 700; }
.price-symbol { font-size: 22rpx; }
.origin-price { color: var(--ym-muted); font-size: 20rpx; text-decoration: line-through; }
.product-sales { flex: 0 0 auto; color: var(--ym-muted); font-size: 20rpx; }

.buy-button {
  display: flex;
  height: 64rpx;
  align-self: end;
  align-items: center;
  justify-content: center;
  margin-bottom: 2rpx;
  color: #fff;
  border-radius: 16rpx;
  background: var(--ym-price);
  font-size: 20rpx;
  font-weight: 600;
  white-space: nowrap;
}

.buy-button.disabled {
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
}

.page-state,
.load-more {
  padding: 96rpx 32rpx;
  color: var(--ym-muted);
  text-align: center;
  font-size: 26rpx;
}

.load-more { padding: 32rpx; }

:deep(.list-boundary-line) {
  width: 72rpx;
  height: 2rpx;
  background: var(--ym-line);
}
</style>
