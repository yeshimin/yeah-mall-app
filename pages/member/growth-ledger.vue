<template>
  <view class="member-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="成长值明细"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <view v-if="pageLoading" class="page-state">成长值明细加载中...</view>
    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="成长值明细加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadPage"
    />

    <template v-else>
      <view class="growth-card">
        <view class="growth-card-top">
          <view>
            <text class="growth-card-label">当前成长值</text>
            <text class="growth-card-value">{{ detail.growthValue || 0 }}</text>
          </view>
          <view class="level-pill">{{ detail.levelName || '普通会员' }}</view>
        </view>
        <view class="growth-card-link" @click="openLevel">
          <text>查看会员等级与升级进度</text>
          <AppIcon name="chevron" tone="brand" :size="26" />
        </view>
      </view>

      <view class="ledger-section">
        <view class="section-heading">
          <text class="section-title">成长值流水</text>
          <text class="section-caption">共 {{ total }} 条</text>
        </view>
        <view v-if="records.length" class="ledger-list">
          <view v-for="(item, index) in records" :key="recordKey(item, index)" class="ledger-item">
            <view class="ledger-main">
              <text class="ledger-desc">{{ item.description || bizTypeText(item.bizType) }}</text>
              <text class="ledger-time">{{ formatDateTime(item.createTime) }}</text>
              <text v-if="item.bizNo" class="ledger-biz-no">业务单号 {{ item.bizNo }}</text>
            </view>
            <view class="ledger-value">
              <text :class="Number(item.changeGrowth) < 0 ? 'minus' : 'plus'">
                {{ Number(item.changeGrowth) > 0 ? '+' : '' }}{{ item.changeGrowth || 0 }}
              </text>
              <text class="ledger-balance">余额 {{ item.balanceAfter || 0 }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty">暂无成长值明细</view>
        <button v-if="hasMore" class="more-btn" :loading="loading" @click="loadLedger(false)">加载更多</button>
        <ListBoundary v-else-if="records.length" text="没有更多成长值记录了" />
      </view>
    </template>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad, onReachBottom, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import { fetchGrowthLedger, fetchUserDetail } from '@/utils/api.js'
import { handleAuthFailure, isAuthenticated } from '@/utils/auth.js'

const navBarHeight = ref(0)
const detail = reactive({})
const records = ref([])
const current = ref(1)
const pages = ref(1)
const total = ref(0)
const loading = ref(false)
const pageLoading = ref(true)
const pageError = ref('')
const hasMore = ref(false)
let loaded = false

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function goBack() {
  const pagesList = getCurrentPages()
  if (pagesList.length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/profile/profile' })
}

function openLevel() {
  uni.navigateTo({ url: '/pages/member/level' })
}

function formatDateTime(value) {
  return value ? String(value).replace('T', ' ').slice(0, 19) : '-'
}

function bizTypeText(value) {
  const labels = {
    ORDER_COMPLETE: '购物消费',
    SIGN_IN: '每日签到',
    MANUAL_ADJUST: '人工调整',
    REFUND: '退款扣减'
  }
  return labels[String(value || '').toUpperCase()] || '成长值变更'
}

function recordKey(item, index) {
  return `${item.memberId || ''}-${item.bizType || ''}-${item.bizId || ''}-${item.createTime || ''}-${index}`
}

async function loadLedger(reset = false) {
  if (loading.value) return
  if (reset) {
    current.value = 1
    records.value = []
    hasMore.value = false
  }
  loading.value = true
  try {
    const result = await fetchGrowthLedger({ current: current.value, size: 10 })
    const list = result?.records || []
    records.value = reset ? list : [...records.value, ...list]
    pages.value = Number(result?.pages || 1)
    total.value = Number(result?.total || records.value.length)
    hasMore.value = current.value < pages.value
    if (hasMore.value) current.value += 1
  } catch (error) {
    if (reset) throw error
    uni.showToast({ title: error?.message || '加载更多失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

async function loadPage() {
  if (!isAuthenticated()) {
    handleAuthFailure()
    return
  }
  pageLoading.value = true
  pageError.value = ''
  try {
    const memberDetail = await fetchUserDetail()
    Object.assign(detail, memberDetail || {})
    await loadLedger(true)
    loaded = true
  } catch (error) {
    if (error?.message === 'AUTH_401') {
      handleAuthFailure()
      return
    }
    pageError.value = error?.message || '成长值明细加载失败，请稍后重试'
  } finally {
    pageLoading.value = false
  }
}

onLoad(loadPage)

onShow(() => {
  if (!loaded && !pageLoading.value) loadPage()
})

onReachBottom(() => {
  if (!loading.value && hasMore.value) loadLedger(false)
})
</script>

<style scoped>
.member-page {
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

.state-empty {
  margin-top: 16rpx;
}

.growth-card {
  padding: 32rpx;
  color: #fff;
  background: linear-gradient(145deg, var(--ym-brand-strong), var(--ym-brand));
}

.growth-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
}

.growth-card-label {
  display: block;
  color: rgba(255, 255, 255, 0.72);
  font-size: 23rpx;
}

.growth-card-value {
  display: block;
  margin-top: 8rpx;
  font-size: 64rpx;
  font-weight: 700;
  line-height: 1;
}

.level-pill {
  flex: none;
  padding: 10rpx 18rpx;
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.12);
  font-size: 23rpx;
}

.growth-card-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
  padding-top: 22rpx;
  border-top: 1rpx solid rgba(255, 255, 255, 0.16);
  color: rgba(255, 255, 255, 0.88);
  font-size: 23rpx;
}

.ledger-section {
  margin-top: 16rpx;
  padding: 30rpx 32rpx;
  background: var(--ym-surface);
}

.section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 8rpx;
}

.section-title {
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}

.section-caption {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.ledger-item {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 24rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}

.ledger-item:last-child {
  border-bottom: 0;
}

.ledger-main,
.ledger-value {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8rpx;
}

.ledger-main {
  flex: 1;
}

.ledger-desc {
  color: var(--ym-ink);
  font-size: 27rpx;
  line-height: 1.4;
}

.ledger-time,
.ledger-biz-no,
.ledger-balance {
  color: var(--ym-muted);
  font-size: 21rpx;
  line-height: 1.4;
}

.ledger-biz-no {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ledger-value {
  flex: none;
  align-items: flex-end;
}

.ledger-value > text:first-child {
  font-size: 30rpx;
  font-weight: 700;
}

.plus {
  color: var(--ym-brand);
}

.minus {
  color: var(--ym-price);
}

.empty {
  padding: 60rpx 0;
  color: var(--ym-muted);
  font-size: 25rpx;
  text-align: center;
}

.more-btn {
  display: block;
  margin: 12rpx auto 0;
  color: var(--ym-brand);
  background: transparent;
  font-size: 24rpx;
}

.more-btn::after {
  border: 0;
}
</style>
