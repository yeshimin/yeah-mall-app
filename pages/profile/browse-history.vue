<template>
  <view class="page">
    <view v-if="(!loaded || loading) && items.length === 0" class="state">
      <view class="loading-dot"></view>
      <text class="state-title">正在加载浏览足迹</text>
      <text class="state-desc">请稍候，正在整理最近浏览的商品</text>
    </view>
    <EmptyState
      v-else-if="loadError && items.length === 0"
      icon="close"
      tone="danger"
      title="浏览足迹加载失败"
      :description="loadError"
      action-text="重新加载"
      fill
      @action="load(true)"
    />
    <EmptyState
      v-else-if="items.length === 0"
      icon="clock"
      title="暂未浏览商品"
      description="浏览过的商品会按时间记录在这里"
      fill
    />
    <template v-else>
      <view v-for="(group, groupIndex) in historyGroups" :key="group.key" class="history-group">
        <view class="history-heading">
          <text>{{ group.label }} · 浏览 {{ group.items.length }} 件商品</text>
          <text v-if="groupIndex === 0" class="clear" @click="clear">清空</text>
        </view>
        <view class="product-list">
          <view
            v-for="item in group.items"
            :key="item.id"
            class="product-card"
            :class="{ 'is-invalid': !item.available }"
            @click="openProduct(item)"
          >
            <image class="image" :src="imageUrl(item.mainImage)" mode="aspectFill" lazy-load />
            <view class="history-remove" aria-label="删除浏览记录" @click.stop="remove(item)">
              <AppIcon name="close" tone="muted" :size="26" />
            </view>
            <view class="content">
              <text class="name">{{ item.name || '商品已失效' }}</text>
              <view class="meta-row">
                <text class="price">¥{{ price(item.minPrice) }}</text>
                <text class="time">{{ timeLabel(item.lastBrowseTime) }}</text>
              </view>
            </view>
          </view>
        </view>
      </view>
    </template>
    <ListBoundary v-if="items.length && noMore" text="没有更多浏览记录了" />
    <view v-else-if="items.length" class="footer">上拉加载更多</view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { authRequest } from '@/utils/auth.js'

const items = ref([])
const current = ref(1)
const loading = ref(false)
const noMore = ref(false)
const loadError = ref('')
const loaded = ref(false)

const historyGroups = computed(() => {
  const groups = new Map()
  items.value.forEach((item) => {
    const key = dateKey(item.lastBrowseTime)
    if (!groups.has(key)) {
      groups.set(key, { key, label: dateLabel(key), items: [] })
    }
    groups.get(key).items.push(item)
  })
  return Array.from(groups.values())
})

function load(reset = false) {
  if (loading.value || (!reset && noMore.value)) return
  if (reset) { current.value = 1; noMore.value = false; items.value = []; loaded.value = false }
  loading.value = true
  loadError.value = ''
  authRequest({ url: `${BASE_API}/app/productBrowseHistory/query?current=${current.value}&size=20`, method: 'GET' }, (res) => {
    if (res.statusCode !== 200 || res.data?.code !== 0) {
      loadError.value = res.data?.message || '浏览足迹加载失败'
      loading.value = false
      loaded.value = true
      return
    }
    const data = res.data?.data || {}
    const records = data.records || []
    items.value = reset ? records : items.value.concat(records)
    noMore.value = Number(data.current || current.value) >= Number(data.pages || 1)
    if (!noMore.value) current.value += 1
    loading.value = false
    loaded.value = true
  }, () => {
    loadError.value = '网络错误，请稍后重试'
    loading.value = false
    loaded.value = true
  })
}

function remove(item) {
  authRequest({ url: `${BASE_API}/app/productBrowseHistory/remove`, method: 'POST',
    header: { 'Content-Type': 'application/json' }, data: { id: item.id } }, (res) => {
    if (res.data?.code === 0) items.value = items.value.filter((value) => value.id !== item.id)
  })
}

function clear() {
  if (items.value.length === 0) return
  uni.showModal({ title: '提示', content: '确认清空全部浏览足迹吗？', success: ({ confirm }) => {
    if (!confirm) return
    authRequest({ url: `${BASE_API}/app/productBrowseHistory/clear`, method: 'POST' }, (res) => {
      if (res.data?.code === 0) {
        items.value = []
        noMore.value = true
      }
    })
  } })
}

function openProduct(item) {
  if (item.available) uni.navigateTo({ url: `/pages/product/detail?id=${item.id}` })
}
function imageUrl(fileKey) { return getStoragePreviewUrl(fileKey) || '/static/logo.png' }
function price(value) {
  if (value == null || value === '' || !Number.isFinite(Number(value))) return '--'
  return Number(value).toFixed(2)
}

function dateKey(value) {
  const text = String(value || '')
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : 'unknown'
}

function dateLabel(key) {
  if (key === 'unknown') return '较早'
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (key === formatDateKey(today)) return '今天'
  if (key === formatDateKey(yesterday)) return '昨天'
  return `${Number(key.slice(5, 7))}月${Number(key.slice(8, 10))}日`
}

function formatDateKey(date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function timeLabel(value) {
  const text = String(value || '')
  return /^\d{4}-\d{2}-\d{2}\s\d{2}:\d{2}/.test(text) ? text.slice(11, 16) : '-'
}

onLoad(() => load(true))
onReachBottom(() => load())
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0 0 32rpx;
  background: var(--ym-surface);
}

.history-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 68rpx;
  padding: 8rpx 24rpx 0;
  color: var(--ym-muted);
  background: var(--ym-surface);
  font-size: 22rpx;
}

.clear {
  padding: 12rpx 0 12rpx 24rpx;
  color: var(--ym-brand);
  font-size: 22rpx;
  font-weight: 500;
}

.product-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 20rpx;
  padding: 12rpx 24rpx 24rpx;
  background: var(--ym-surface);
}

.product-card {
  display: flex;
  position: relative;
  min-width: 0;
  align-items: stretch;
  gap: 0;
  flex-direction: column;
  box-sizing: border-box;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.product-card.is-invalid {
  opacity: 0.62;
}

.image {
  width: 100%;
  height: 276rpx;
  flex: 0 0 276rpx;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.history-remove {
  display: grid;
  position: absolute;
  top: 14rpx;
  right: 14rpx;
  width: 52rpx;
  height: 52rpx;
  place-items: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  box-shadow: 0 4rpx 14rpx rgba(18, 38, 29, 0.08);
}

.content {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  justify-content: space-between;
  gap: 20rpx;
  padding: 18rpx 18rpx 20rpx;
}

.name {
  display: block;
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.price {
  color: var(--ym-price);
  font-size: 36rpx;
  font-weight: 700;
  line-height: 1;
}

.time {
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.meta-row {
  display: flex;
  min-height: 36rpx;
  align-items: center;
  justify-content: space-between;
  gap: 12rpx;
}

.state {
  display: flex;
  min-height: 62vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  box-sizing: border-box;
  padding: 96rpx 48rpx;
  color: var(--ym-muted);
  text-align: center;
}

.state-icon {
  display: grid;
  width: 88rpx;
  height: 88rpx;
  place-items: center;
  margin-bottom: 24rpx;
  border-radius: 24rpx;
  background: var(--ym-surface-subtle);
}

.state-title {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
}

.state-desc {
  max-width: 480rpx;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
  line-height: 1.6;
}

.state-retry {
  display: inline-flex;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  margin-top: 28rpx;
  padding: 0 36rpx;
  border-radius: var(--ym-radius-control);
  color: #fff;
  background: var(--ym-brand);
  font-size: 24rpx;
  font-weight: 600;
}

.loading-dot {
  width: 28rpx;
  height: 28rpx;
  margin-bottom: 24rpx;
  border: 4rpx solid var(--ym-line);
  border-top-color: var(--ym-brand);
  border-radius: 50%;
  animation: loading-spin 0.8s linear infinite;
}

@keyframes loading-spin {
  to { transform: rotate(360deg); }
}

.footer {
  padding: 28rpx 0 12rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
  text-align: center;
}

@media (min-width: 768px) {
  .product-list {
    gap: 24rpx;
  }
}
</style>
