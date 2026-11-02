<template>
  <view class="page">
    <view class="rule-note">
      <view class="rule-icon"><AppIcon name="users" tone="brand" :size="38" /></view>
      <view class="rule-copy">
        <text class="rule-title">活动结束统一结算</text>
        <text class="rule-description">满团后等待活动结束，成团订单才可由商家安排发货</text>
      </view>
    </view>

    <view v-if="!initialized && !activities.length" class="page-state">拼团活动加载中...</view>
    <EmptyState
      v-else-if="loadError && !activities.length"
      icon="users"
      title="拼团活动加载失败"
      :description="loadError"
      action-text="重新加载"
      fill
      @action="loadActivities(true)"
    />
    <EmptyState
      v-else-if="!activities.length"
      icon="users"
      title="暂无拼团活动"
      description="平台暂时没有可浏览的拼团活动"
      fill
    />

    <view v-else class="activity-list">
      <view v-for="activity in activities" :key="activity.id" class="activity-card" @click="openActivity(activity)">
        <image class="activity-image" :src="activity.coverImage" mode="aspectFill" @error="useFallbackImage(activity)" />
        <view class="activity-copy">
          <view class="activity-meta">
            <text class="status-tag" :class="{ active: isActivityPurchasable(activity) }">{{ statusText(activity) }}</text>
            <text class="people-tag">{{ formatCount(activity.minPeople) }} 人成团</text>
          </view>
          <text class="activity-name">{{ activity.name }}</text>
          <text v-if="activity.description" class="activity-description">{{ activity.description }}</text>
          <text class="activity-time">{{ formatRange(activity.activityBeginTime, activity.activityEndTime) }}</text>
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
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { authRequest } from '@/utils/auth.js'

const activities = ref([])
const current = ref(1)
const pageSize = 10
const hasMore = ref(true)
const loading = ref(false)
const loadingMore = ref(false)
const initialized = ref(false)
const loadError = ref('')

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
      url: `${BASE_API}/app/groupBuy/queryActivity?current=${current.value}&size=${pageSize}`,
      method: 'GET'
    })
    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '拼团活动加载失败')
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
    if (activities.value.length) {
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

function parseDate(value) {
  if (!value) return null
  const date = new Date(String(value).replace('T', ' ').replace(/-/g, '/'))
  return Number.isNaN(date.getTime()) ? null : date
}

function isActivityPurchasable(activity) {
  if (String(activity.status) !== '5' || activity.isEnabled === false) return false
  const now = Date.now()
  const begin = parseDate(activity.activityBeginTime)
  const end = parseDate(activity.activityEndTime)
  return (!begin || now >= begin.getTime()) && (!end || now <= end.getTime())
}

function statusText(activity) {
  if (String(activity.status) === '6') return '已结束'
  return isActivityPurchasable(activity) ? '进行中' : '暂不可参与'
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

function formatCount(value) {
  return value == null || value === '' || !Number.isFinite(Number(value)) ? '--' : Number(value)
}

function openActivity(activity) {
  const query = [
    `activityId=${encodeURIComponent(activity.id)}`,
    `activityName=${encodeURIComponent(activity.name || '')}`,
    `activityStatus=${encodeURIComponent(activity.status || '')}`,
    `activityPurchasable=${isActivityPurchasable(activity) ? '1' : '0'}`,
    `activityBeginTime=${encodeURIComponent(activity.activityBeginTime || '')}`,
    `activityEndTime=${encodeURIComponent(activity.activityEndTime || '')}`
  ].join('&')
  uni.navigateTo({ url: `/pages/group-buy/product-list?${query}` })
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

.rule-note {
  display: grid;
  grid-template-columns: 72rpx minmax(0, 1fr);
  align-items: center;
  gap: 22rpx;
  padding: 30rpx 32rpx;
  border-bottom: 16rpx solid var(--ym-paper);
  background: #fff;
}

.rule-icon {
  display: grid;
  width: 72rpx;
  height: 72rpx;
  place-items: center;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.rule-copy { display: flex; min-width: 0; flex-direction: column; }
.rule-title { color: var(--ym-ink); font-size: 26rpx; font-weight: 700; }
.rule-description { margin-top: 8rpx; color: var(--ym-muted); font-size: 21rpx; line-height: 1.5; }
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

.activity-card + .activity-card { border-top: 2rpx solid var(--ym-line); }

.activity-card:active { background: var(--ym-surface-subtle); }

.activity-image {
  width: 192rpx;
  height: 192rpx;
  flex: 0 0 192rpx;
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface-subtle);
}

.activity-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; }
.activity-meta { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }

.status-tag {
  flex: 0 0 auto;
  padding: 5rpx 12rpx;
  color: var(--ym-muted);
  border-radius: 8rpx;
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.status-tag.active { color: var(--ym-brand); background: var(--ym-brand-soft); }
.people-tag { color: var(--ym-brand); font-size: 20rpx; font-weight: 600; }
.activity-name { overflow: hidden; margin-top: 14rpx; color: var(--ym-ink); font-size: 30rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.activity-description { display: -webkit-box; overflow: hidden; margin-top: 9rpx; color: var(--ym-muted); font-size: 23rpx; line-height: 1.5; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
.activity-time { overflow: hidden; margin-top: 12rpx; color: var(--ym-muted); font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }
.activity-link { display: flex; align-items: center; gap: 4rpx; margin-top: 16rpx; color: var(--ym-brand); font-size: 23rpx; font-weight: 600; }

.page-state,
.load-more { padding: 96rpx 32rpx; color: var(--ym-muted); font-size: 26rpx; text-align: center; }
.load-more { padding: 32rpx; }

:deep(.list-boundary-line) {
  width: 72rpx;
  height: 2rpx;
  background: var(--ym-line);
}
</style>
