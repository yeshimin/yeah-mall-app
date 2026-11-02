<template>
  <view class="page">
    <view class="activity-intro">
      <text class="intro-kicker">LIMITED SALE</text>
      <text class="intro-title">限时好价，按活动选购</text>
      <text class="intro-copy">活动结束后仍可查看商品与价格记录，下架后不再展示。</text>
    </view>

    <view v-if="!initialized && !activities.length" class="page-state">秒杀活动加载中...</view>
    <EmptyState
      v-else-if="loadError && !activities.length"
      icon="clock"
      title="秒杀活动加载失败"
      :description="loadError"
      action-text="重新加载"
      fill
      @action="loadActivities(true)"
    />
    <EmptyState
      v-else-if="!activities.length"
      icon="clock"
      title="暂无秒杀活动"
      description="平台暂时没有可浏览的秒杀活动"
      fill
    />

    <view v-else class="activity-list">
      <view v-for="activity in activities" :key="activity.id" class="activity-card" @click="openActivity(activity)">
        <image class="activity-image" :src="activity.coverImage" mode="aspectFill" @error="useFallbackImage(activity)" />
        <view class="activity-copy">
          <view class="activity-meta">
            <text class="status-tag" :class="{ active: activity.status === '5' }">{{ statusText(activity.status) }}</text>
            <text class="activity-time">{{ formatRange(activity.activityBeginTime, activity.activityEndTime) }}</text>
          </view>
          <text class="activity-name">{{ activity.name }}</text>
          <text class="activity-description">{{ activity.description || '精选商品限时优惠，库存售完即止。' }}</text>
          <view class="activity-link">
            <text>查看活动商品</text>
            <AppIcon name="chevron" tone="brand" :size="24" />
          </view>
        </view>
      </view>
    </view>

    <view v-if="loadingMore" class="load-more">加载中...</view>
    <ListBoundary v-else-if="initialized && activities.length && !hasMore" text="没有更多活动了" />
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onPullDownRefresh, onReachBottom } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { authRequest } from '@/utils/auth.js'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'

const activities = ref([])
const current = ref(1)
const hasMore = ref(true)
const loading = ref(false)
const loadingMore = ref(false)
const initialized = ref(false)
const loadError = ref('')
const pageSize = 10

function request(options) {
  return new Promise((resolve, reject) => authRequest(options, resolve, reject))
}

function normalizeActivity(item) {
  return {
    ...item,
    id: String(item.id),
    status: String(item.status || ''),
    coverImage: item.coverImage ? getStoragePreviewUrl(item.coverImage) : '/static/logo.png'
  }
}

async function loadActivities(reset = false) {
  if (loading.value || (!reset && !hasMore.value)) return
  if (reset) {
    current.value = 1
    hasMore.value = true
  }

  loading.value = true
  loadingMore.value = !reset && activities.value.length > 0
  loadError.value = ''
  try {
    const res = await request({
      url: `${BASE_API}/app/seckill/queryActivity?current=${current.value}&size=${pageSize}`,
      method: 'GET',
      header: { 'Content-Type': 'application/json' }
    })
    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '秒杀活动加载失败')
    }

    const data = res.data.data || {}
    const records = (data.records || []).map(normalizeActivity)
    activities.value = reset ? records : activities.value.concat(records)
    const page = Number(data.current || current.value)
    const pages = Number(data.pages || 0)
    hasMore.value = page < pages
    if (hasMore.value) current.value = page + 1
  } catch (error) {
    loadError.value = error?.message || '网络错误，请稍后重试'
    if (!reset && activities.value.length) {
      uni.showToast({ title: loadError.value, icon: 'none' })
    }
  } finally {
    loading.value = false
    loadingMore.value = false
    initialized.value = true
  }
}

function useFallbackImage(activity) {
  activity.coverImage = '/static/logo.png'
}

function statusText(status) {
  return String(status) === '5' ? '进行中' : '已结束'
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

function openActivity(activity) {
  uni.navigateTo({
    url: `/pages/seckill/product-list?activityId=${encodeURIComponent(activity.id)}`
  })
}

onLoad(() => loadActivities(true))
onReachBottom(() => loadActivities(false))
onPullDownRefresh(async () => {
  try {
    await loadActivities(true)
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

.activity-intro {
  display: flex;
  flex-direction: column;
  padding: 36rpx 32rpx 34rpx;
  border-bottom: 16rpx solid var(--ym-paper);
  background: #fff;
}

.intro-kicker {
  color: var(--ym-brand);
  font-size: 20rpx;
  letter-spacing: 4rpx;
}

.intro-title {
  margin-top: 14rpx;
  color: var(--ym-ink);
  font-size: 36rpx;
  font-weight: 700;
}

.intro-copy {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.6;
}

.activity-list { background: #fff; }

.activity-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 26rpx;
  padding: 30rpx 32rpx;
  background: #fff;
  -webkit-tap-highlight-color: transparent;
}

.activity-card::after {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 0;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.activity-card:last-child::after { display: none; }
.activity-card:active { background: var(--ym-surface-subtle); }

.activity-image {
  width: 192rpx;
  height: 192rpx;
  flex: 0 0 192rpx;
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface-subtle);
}

.activity-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.activity-meta {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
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
  font-size: 20rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-name {
  overflow: hidden;
  margin-top: 14rpx;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-description {
  display: -webkit-box;
  overflow: hidden;
  margin-top: 9rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
  line-height: 1.5;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.activity-link {
  display: flex;
  align-items: center;
  gap: 4rpx;
  margin-top: 16rpx;
  color: var(--ym-brand);
  font-size: 23rpx;
  font-weight: 600;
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
