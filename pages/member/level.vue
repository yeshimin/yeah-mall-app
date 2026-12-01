<template>
  <view class="member-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="会员等级"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <view v-if="pageLoading" class="page-state">会员等级加载中...</view>
    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="会员等级加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadPage"
    />

    <template v-else>
      <view class="level-hero">
        <view class="level-hero-heading">
          <view>
            <text class="level-eyebrow">当前等级</text>
            <text class="level-name">{{ detail.levelName || '普通会员' }}</text>
          </view>
          <view class="level-medallion">
            <AppIcon name="spark" tone="white" :size="46" />
          </view>
        </view>
        <view class="growth-overview">
          <text class="growth-number">{{ detail.growthValue || 0 }}</text>
          <text class="growth-label">当前成长值</text>
        </view>
        <view class="progress-track">
          <view class="progress-value" :style="{ width: `${progressPercent}%` }"></view>
        </view>
        <view class="progress-copy">
          <text>{{ progressStartText }}</text>
          <text>{{ nextLevelText }}</text>
        </view>
        <view class="next-level-tip">
          <text>{{ nextLevelTip }}</text>
          <view class="ledger-link" @click="openGrowthLedger">
            <text>成长值明细</text>
            <AppIcon name="chevron" tone="brand" :size="26" />
          </view>
        </view>
      </view>

      <view class="level-section">
        <view class="section-heading">
          <text class="section-title">等级权益</text>
          <text class="section-caption">成长值越高，会员等级越高</text>
        </view>
        <view v-if="levels.length" class="level-list">
          <view
            v-for="level in levels"
            :key="level.id"
            class="level-row"
            :class="{ current: isCurrentLevel(level), reached: isLevelReached(level) && !isCurrentLevel(level) }"
          >
            <view class="level-marker">
              <AppIcon name="spark" :tone="isCurrentLevel(level) ? 'white' : 'muted'" :size="28" />
            </view>
            <view class="level-row-main">
              <view class="level-row-heading">
                <text class="level-row-name">{{ level.name || '未命名等级' }}</text>
                <text v-if="isCurrentLevel(level)" class="current-badge">当前等级</text>
                <text v-else-if="isLevelReached(level)" class="reached-badge">已达到</text>
              </view>
              <text class="level-threshold">需 {{ level.minGrowth || 0 }} 成长值</text>
              <text v-if="level.remark" class="level-remark">{{ level.remark }}</text>
            </view>
          </view>
        </view>
        <view v-else class="empty">暂无等级配置</view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import { fetchMemberLevels, fetchUserDetail } from '@/utils/api.js'
import { handleAuthFailure, isAuthenticated } from '@/utils/auth.js'

const navBarHeight = ref(0)
const detail = reactive({})
const levels = ref([])
const pageLoading = ref(true)
const pageError = ref('')
let loaded = false

const currentLevel = computed(() => levels.value.find((level) => String(level.id) === String(detail.levelId)))
const currentMinGrowth = computed(() => Number(currentLevel.value?.minGrowth || 0))
const hasNextLevel = computed(() => detail.nextLevelGrowth != null && detail.nextLevelGrowth !== '' && Number(detail.nextLevelGrowth) > 0)
const nextGrowthGap = computed(() => hasNextLevel.value
  ? Math.max(0, Number(detail.nextLevelGrowth) - Number(detail.growthValue || 0))
  : 0)

const progressPercent = computed(() => {
  if (!hasNextLevel.value) return 100
  const start = currentMinGrowth.value
  const end = Number(detail.nextLevelGrowth)
  const span = end - start
  if (span <= 0) return 100
  return Math.max(0, Math.min(100, Math.round((Number(detail.growthValue || 0) - start) / span * 100)))
})

const progressStartText = computed(() => `${currentMinGrowth.value} 成长值`)
const nextLevelText = computed(() => hasNextLevel.value ? `${detail.nextLevelGrowth} 成长值` : '最高等级')
const nextLevelTip = computed(() => {
  if (!hasNextLevel.value) return '你已达到当前可配置的最高等级'
  const nextName = detail.nextLevelName || '下一等级'
  return `距「${nextName}」还差 ${nextGrowthGap.value} 成长值`
})

function isCurrentLevel(level) {
  return String(level.id) === String(detail.levelId)
}

function isLevelReached(level) {
  return Number(detail.growthValue || 0) >= Number(level.minGrowth || 0)
}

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

function openGrowthLedger() {
  uni.navigateTo({ url: '/pages/member/growth-ledger' })
}

async function loadPage() {
  if (!isAuthenticated()) {
    handleAuthFailure()
    return
  }
  if (pageLoading.value && loaded) return
  pageLoading.value = true
  pageError.value = ''
  try {
    const [memberDetail, levelList] = await Promise.all([
      fetchUserDetail(),
      fetchMemberLevels()
    ])
    Object.assign(detail, memberDetail || {})
    levels.value = (Array.isArray(levelList) ? levelList : [])
      .filter((level) => level.isEnabled !== false && level.isEnabled !== 0 && level.isEnabled !== '0')
      .slice()
      .sort((a, b) => Number(a.sort || 0) - Number(b.sort || 0) || Number(a.minGrowth || 0) - Number(b.minGrowth || 0))
    loaded = true
  } catch (error) {
    if (error?.message === 'AUTH_401') {
      handleAuthFailure()
      return
    }
    pageError.value = error?.message || '会员等级加载失败，请稍后重试'
  } finally {
    pageLoading.value = false
  }
}

onLoad(loadPage)

onShow(() => {
  if (!loaded && !pageLoading.value) loadPage()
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

.level-hero {
  padding: 36rpx 32rpx 28rpx;
  color: #fff;
  background: linear-gradient(145deg, var(--ym-brand-strong), var(--ym-brand));
}

.level-hero-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.level-eyebrow {
  display: block;
  color: rgba(255, 255, 255, 0.72);
  font-size: 23rpx;
}

.level-name {
  display: block;
  margin-top: 8rpx;
  font-size: 46rpx;
  font-weight: 700;
}

.level-medallion {
  display: flex;
  width: 92rpx;
  height: 92rpx;
  align-items: center;
  justify-content: center;
  border: 1rpx solid rgba(255, 255, 255, 0.28);
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
}

.growth-overview {
  display: flex;
  align-items: baseline;
  gap: 14rpx;
  margin-top: 34rpx;
}

.growth-number {
  font-size: 64rpx;
  font-weight: 700;
  line-height: 1;
}

.growth-label {
  color: rgba(255, 255, 255, 0.72);
  font-size: 23rpx;
}

.progress-track {
  height: 12rpx;
  margin-top: 28rpx;
  overflow: hidden;
  border-radius: 999rpx;
  background: rgba(255, 255, 255, 0.2);
}

.progress-value {
  height: 100%;
  border-radius: inherit;
  background: #fff;
  transition: width 0.25s ease;
}

.progress-copy {
  display: flex;
  justify-content: space-between;
  margin-top: 12rpx;
  color: rgba(255, 255, 255, 0.72);
  font-size: 21rpx;
}

.next-level-tip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin-top: 28rpx;
  padding: 20rpx 22rpx;
  border-radius: 16rpx;
  background: rgba(255, 255, 255, 0.12);
  font-size: 23rpx;
  line-height: 1.5;
}

.ledger-link {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4rpx;
  color: #fff;
  font-size: 22rpx;
}

.level-section {
  margin-top: 16rpx;
  padding: 30rpx 32rpx;
  background: var(--ym-surface);
}

.section-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 16rpx;
  margin-bottom: 12rpx;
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

.level-row {
  display: flex;
  gap: 20rpx;
  padding: 26rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}

.level-row:last-child {
  border-bottom: 0;
}

.level-marker {
  display: flex;
  width: 56rpx;
  height: 56rpx;
  flex: none;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--ym-surface-subtle);
}

.level-row.current .level-marker {
  background: var(--ym-brand);
}

.level-row-main {
  min-width: 0;
  flex: 1;
}

.level-row-heading {
  display: flex;
  align-items: center;
  gap: 14rpx;
}

.level-row-name {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.current-badge,
.reached-badge {
  padding: 4rpx 12rpx;
  border-radius: 999rpx;
  font-size: 19rpx;
}

.current-badge {
  color: var(--ym-brand-strong);
  background: var(--ym-brand-soft);
}

.reached-badge {
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
}

.level-threshold,
.level-remark {
  display: block;
  margin-top: 8rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.level-remark {
  color: var(--ym-ink-secondary);
}

.empty {
  padding: 60rpx 0;
  color: var(--ym-muted);
  font-size: 25rpx;
  text-align: center;
}
</style>
