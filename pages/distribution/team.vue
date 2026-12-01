<template>
  <view class="distribution-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="我的团队"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <view class="filter-section">
      <view class="team-tabs">
        <view
          v-for="tab in tabs"
          :key="tab.value"
          class="team-tab"
          :class="{ active: activeLevel === tab.value }"
          @click="switchTab(tab.value)"
        >
          <text>{{ tab.label }}</text>
        </view>
      </view>
    </view>

    <view v-if="loading" class="page-state">团队加载中...</view>
    <EmptyState
      v-else-if="error"
      class="state-empty"
      icon="close"
      tone="danger"
      title="团队加载失败"
      :description="error"
      action-text="重新加载"
      fill
      @action="loadTeam"
    />
    <EmptyState
      v-else-if="!members.length"
      class="state-empty"
      icon="users"
      title="还没有团队成员"
      description="把邀请码或店铺链接分享给好友，好友注册或登录后自动加入团队。"
    />
    <view v-else class="member-section">
      <view v-for="member in members" :key="member.memberId" class="member-row">
        <image class="member-avatar" :src="member.avatar || '/static/logo.png'" mode="aspectFill" />
        <view class="member-main">
          <view class="member-head">
            <text class="member-name">{{ member.nickname || '成员' }}</text>
            <text class="member-level">{{ member.level === 1 ? '一级' : '二级' }}</text>
          </view>
          <text class="member-time">绑定于 {{ formatDateTime(member.bindTime) }}</text>
        </view>
        <view class="member-stats">
          <text class="member-amount">¥{{ money(member.orderAmount) }}</text>
          <text class="member-count">{{ member.orderCount || 0 }} 笔成交</text>
        </view>
      </view>
      <ListBoundary text="没有更多团队成员了" />
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchDistributionTeam } from '@/utils/distribution.js'

const navBarHeight = ref(0)
const shopId = ref('')
const activeLevel = ref(1)
const loading = ref(false)
const error = ref('')
const members = ref([])
let loaded = false
const tabs = [
  { label: '一级成员', value: 1 },
  { label: '二级成员', value: 2 },
]

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function money(value) {
  return Number(value || 0).toFixed(2)
}

function formatDateTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 16) : '-'
}

async function loadTeam() {
  if (!shopId.value) {
    error.value = '请从店铺推广中心进入'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const result = await fetchDistributionTeam(shopId.value, activeLevel.value)
    members.value = Array.isArray(result) ? result : []
    loaded = true
  } catch (err) {
    error.value = err?.message || '团队加载失败'
  } finally {
    loading.value = false
  }
}

function switchTab(level) {
  if (activeLevel.value === level) return
  activeLevel.value = level
  members.value = []
  loadTeam()
}

function goBack() {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/profile/profile' })
}

onLoad((options = {}) => {
  shopId.value = options.shopId || ''
  loadTeam()
})

// 401 被弹到登录页后返回时 onLoad 不会重跑，未成功加载过则补载
onShow(() => {
  if (!loaded && !loading.value) loadTeam()
})
</script>

<style scoped>
.distribution-page {
  min-height: 100vh;
  padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
  background: var(--ym-paper);
  box-sizing: border-box;
}
.filter-section {
  padding: 20rpx 32rpx;
  background: var(--ym-surface);
}
.team-tabs {
  display: flex;
  gap: 12rpx;
}
.team-tab {
  flex: 1;
  display: flex;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  border-radius: 999rpx;
  background: var(--ym-surface-subtle);
  color: var(--ym-muted);
  font-size: 24rpx;
}
.team-tab.active {
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
  font-weight: 700;
}
.page-state {
  display: flex;
  min-height: 50vh;
  align-items: center;
  justify-content: center;
  color: var(--ym-muted);
  font-size: 26rpx;
}
.state-empty {
  margin-top: 16rpx;
}
.member-section {
  margin-top: 16rpx;
  padding: 0 32rpx;
  background: var(--ym-surface);
}
.member-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}
.member-row:last-of-type {
  border-bottom: 0;
}
.member-avatar {
  width: 88rpx;
  height: 88rpx;
  flex: none;
  border-radius: 50%;
  background: var(--ym-image-placeholder);
}
.member-main {
  flex: 1;
  min-width: 0;
}
.member-head {
  display: flex;
  align-items: center;
  gap: 12rpx;
}
.member-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.member-level {
  flex: none;
  padding: 3rpx 10rpx;
  border-radius: 8rpx;
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
  font-size: 20rpx;
}
.member-time {
  display: block;
  margin-top: 8rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
}
.member-stats {
  flex: none;
  text-align: right;
}
.member-amount {
  display: block;
  color: var(--ym-price);
  font-size: 28rpx;
  font-weight: 700;
}
.member-count {
  display: block;
  margin-top: 6rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
}
</style>
