<template>
  <view class="points-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      title="我的积分"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />
    <view class="points-mall-entry" role="button" hover-class="none" @click="openPointsMall">
      <view class="points-mall-entry-icon">
        <AppIcon name="spark" tone="white" :size="34" />
      </view>
      <view class="points-mall-entry-copy">
        <text class="points-mall-entry-title">积分商城好物等你兑</text>
        <text class="points-mall-entry-desc">积分可兑换好物、优惠券与会员权益</text>
      </view>
      <AppIcon name="chevron" tone="muted" :size="30" />
    </view>
    <view v-if="pageLoading" class="page-state">积分信息加载中...</view>
    <view v-else-if="pageError" class="page-state">
      <text>{{ pageError }}</text>
      <button class="retry-btn" @click="reloadPage">重新加载</button>
    </view>
    <template v-else>
    <view class="balance-card">
      <text class="balance-label">可用积分</text>
      <text class="balance-value">{{ overview.balance }}</text>
      <view class="summary-row">
        <view><text>累计获得</text><text class="summary-value">{{ overview.totalEarned }}</text></view>
        <view><text>累计使用</text><text class="summary-value">{{ overview.totalUsed }}</text></view>
      </view>
    </view>

    <view class="section ledger-section">
      <view class="section-heading">
        <text class="section-title">积分明细</text>
        <picker :range="directionOptions" range-key="label" :value="directionIndex" @change="changeDirection">
          <view class="direction-trigger">
            <text>{{ directionOptions[directionIndex].label }}</text>
            <AppIcon name="down" tone="muted" :size="28" />
          </view>
        </picker>
      </view>
      <view v-if="ledger.length" class="ledger-list">
        <view v-for="item in ledger" :key="item.id" class="ledger-item">
          <view class="ledger-main">
            <text class="ledger-desc">{{ item.description }}</text>
            <text class="ledger-time">{{ formatDateTime(item.createTime) }}</text>
          </view>
          <view class="ledger-value">
            <text :class="item.changePoints >= 0 ? 'plus' : 'minus'">{{ item.changePoints >= 0 ? '+' : '' }}{{ item.changePoints }}</text>
          </view>
        </view>
      </view>
      <view v-else class="empty">暂无积分明细</view>
      <button v-if="hasMore" class="more-btn" :loading="loading" @click="loadMore">加载更多</button>
      <ListBoundary v-else-if="ledger.length" text="没有更多积分记录了" />
    </view>
    </template>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchPointsLedger, fetchPointsOverview } from '@/utils/api.js'

const overview = reactive({ balance: 0, totalEarned: 0, totalUsed: 0 })
const ledger = ref([])
const current = ref(1)
const loading = ref(false)
const hasMore = ref(false)
const pageLoading = ref(true)
const pageError = ref('')
const hasShown = ref(false)
const navBarHeight = ref(0)
const directionIndex = ref(0)
const directionOptions = [
  { label: '全部', value: null },
  { label: '收入', value: 1 },
  { label: '支出', value: 2 }
]

async function loadPage() {
  const overviewData = await fetchPointsOverview()
  Object.assign(overview, overviewData || {})
  await loadLedger(true)
}

async function loadLedger(reset = false) {
  if (loading.value) return
  if (reset) {
    current.value = 1
    ledger.value = []
  }
  loading.value = true
  try {
    const direction = directionOptions[directionIndex.value].value
    const data = await fetchPointsLedger({
      current: current.value,
      size: 10,
      ...(direction ? { direction } : {})
    })
    const records = data?.records || []
    ledger.value = [...ledger.value, ...records]
    hasMore.value = Number(data?.current || current.value) < Number(data?.pages || 0)
    if (hasMore.value) current.value += 1
  } finally {
    loading.value = false
  }
}

function loadMore() {
  loadLedger()
}

function changeDirection(event) {
  directionIndex.value = Number(event.detail.value || 0)
  loadLedger(true)
}

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function goBack() {
  // 原型定义该页面固定返回“我的”，避免重复路由栈导致退回同一积分页。
  uni.switchTab({ url: '/pages/profile/profile' })
}

function openPointsMall() {
  uni.navigateTo({ url: '/pages/points-mall/list' })
}

function formatDateTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 19)
}

async function reloadPage() {
  pageLoading.value = true
  pageError.value = ''
  try {
    await loadPage()
  } catch (error) {
    pageError.value = error?.message || '积分信息加载失败，请稍后重试'
  } finally {
    pageLoading.value = false
  }
}

onLoad(reloadPage)

// 兑换完成返回后同步刷新余额和积分流水。
onShow(() => {
  if (hasShown.value) {
    reloadPage()
    return
  }
  hasShown.value = true
})
</script>

<style scoped>
.points-page { min-height: 100vh; padding: 0 0 40rpx; background: var(--ym-surface); box-sizing: border-box; }
.page-state { display: flex; min-height: 50vh; align-items: center; justify-content: center; flex-direction: column; gap: 24rpx; color: var(--ym-muted); font-size: 26rpx; text-align: center; }
.retry-btn { padding: 0 34rpx; color: #fff; background: var(--ym-brand); font-size: 24rpx; }
.retry-btn::after { border: 0; }
.points-mall-entry { display: grid; width: calc(100% - 48rpx); height: 96rpx; grid-template-columns: 64rpx minmax(0, 1fr) 36rpx; align-items: center; gap: 18rpx; margin: 20rpx 24rpx; padding: 0 22rpx; box-sizing: border-box; border-radius: 20rpx; color: var(--ym-ink); background: var(--ym-brand-soft); }
.points-mall-entry-icon { display: flex; width: 64rpx; height: 64rpx; align-items: center; justify-content: center; border-radius: 18rpx; background: var(--ym-brand); }
.points-mall-entry-copy { display: flex; min-width: 0; flex-direction: column; gap: 6rpx; }
.points-mall-entry-title { overflow: hidden; color: var(--ym-ink); font-size: 22rpx; font-weight: 700; white-space: nowrap; text-overflow: ellipsis; }
.points-mall-entry-desc { overflow: hidden; color: var(--ym-muted); font-size: 20rpx; white-space: nowrap; text-overflow: ellipsis; }
.balance-card { padding: 36rpx 32rpx 26rpx; color: var(--ym-ink); background: var(--ym-surface); }
.balance-label { display: block; color: var(--ym-muted); font-size: 26rpx; }
.balance-value { display: block; margin: 10rpx 0 26rpx; color: var(--ym-brand); font-size: 68rpx; font-weight: 700; }
.summary-row { display: flex; gap: 50rpx; }
.summary-row view { display: flex; align-items: baseline; gap: 8rpx; color: var(--ym-muted); font-size: 24rpx; white-space: nowrap; }
.summary-value { color: var(--ym-ink); font-size: 26rpx; font-weight: 700; }
.section { margin-top: 0; padding: 28rpx 32rpx; border-top: 16rpx solid var(--ym-paper); background: var(--ym-surface); }
.section-heading { display: flex; min-height: 64rpx; align-items: flex-start; justify-content: space-between; margin-bottom: 10rpx; }
.section-title { display: block; padding-top: 8rpx; color: var(--ym-ink); font-size: 30rpx; font-weight: 700; }
.direction-trigger { display: flex; min-width: 104rpx; height: 60rpx; align-items: center; justify-content: center; gap: 8rpx; box-sizing: border-box; padding: 0 16rpx; border: 1rpx solid var(--ym-line); border-radius: 10rpx; color: var(--ym-muted); background: #fff; font-size: 24rpx; }
.ledger-item { display: flex; justify-content: space-between; align-items: center; padding: 24rpx 0; border-bottom: 1rpx solid var(--ym-line); }
.ledger-item:last-child { border-bottom: 0; }
.ledger-main, .ledger-value { display: flex; flex-direction: column; gap: 8rpx; }
.ledger-desc { color: var(--ym-ink); font-size: 27rpx; }
.ledger-time { color: var(--ym-muted); font-size: 22rpx; }
.ledger-value { text-align: right; }
.ledger-value > text { font-size: 26rpx; font-weight: 700; }
.plus { color: var(--ym-brand); }.minus { color: var(--ym-price); }
.empty { padding: 60rpx 0; color: var(--ym-muted); text-align: center; }
.more-btn { display: block; margin: 16rpx auto 0; color: var(--ym-brand); background: transparent; font-size: 24rpx; }
.more-btn::after { border: 0; }
</style>
