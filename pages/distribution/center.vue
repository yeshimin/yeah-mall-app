<template>
  <view class="distribution-page" :style="{ paddingTop: `${navBarHeight}px` }">
    <CustomNavBar
      title="推广中心"
      :show-search="false"
      :show-back="true"
      :flat-back="true"
      background-color="#ffffff"
      @back="goBack"
      @height-calculated="handleNavBarHeightCalculated"
    />

    <EmptyState
      v-if="!authenticated"
      icon="user"
      title="登录后查看推广中心"
      description="成为店铺推广员，邀请好友下单即可获得佣金。"
      action-text="去登录"
      fill
      @action="goLogin"
    />

    <view v-else-if="pageLoading" class="page-state">推广信息加载中...</view>

    <EmptyState
      v-else-if="pageError"
      class="state-empty"
      icon="close"
      tone="danger"
      title="推广信息加载失败"
      :description="pageError"
      action-text="重新加载"
      fill
      @action="loadPage"
    />

    <template v-else>
      <view v-if="!center.enabled" class="section empty-section">
        <view class="section-icon"><AppIcon name="store" tone="brand" :size="48" /></view>
        <text class="section-title">店铺暂未开启分销</text>
        <text class="section-desc">商家开启分销后，你可以在这里申请成为推广员。</text>
      </view>

      <template v-else>
        <view class="section overview-section">
          <view class="overview-head">
            <view class="overview-copy">
              <text class="overview-shop">{{ shopName || '当前店铺' }}</text>
              <text class="overview-title">{{ statusTitle }}</text>
            </view>
            <text class="status-pill" :class="statusClass">{{ statusText }}</text>
          </view>

          <view v-if="center.promoterStatus === '2'" class="invite-block">
            <text class="invite-label">我的邀请码</text>
            <view class="invite-row">
              <text class="invite-code">{{ center.inviteCode }}</text>
              <!-- #ifdef MP-WEIXIN -->
              <button class="outline-btn" open-type="share">邀请好友</button>
              <!-- #endif -->
              <!-- #ifndef MP-WEIXIN -->
              <button class="outline-btn" @click="copyInvite">复制邀请链接</button>
              <!-- #endif -->
            </view>
            <text class="section-desc">分享店铺链接给好友，好友通过链接进入并注册或登录即绑定关系。</text>
          </view>

          <view v-else class="apply-block">
            <text class="section-desc">{{ applyHint }}</text>
            <button
              v-if="center.promoterStatus === '3'"
              class="primary-btn"
              @click="applyPromoter"
            >重新申请</button>
            <button
              v-else-if="!center.promoterStatus"
              class="primary-btn"
              :loading="applying"
              @click="applyPromoter"
            >申请成为推广员</button>
          </view>
        </view>

        <template v-if="center.promoterStatus === '2'">
          <view class="section stats-section">
            <text class="stats-label">累计佣金</text>
            <text class="stats-value">¥{{ money(center.totalCommission) }}</text>
            <view class="stats-grid">
              <view><text>预计佣金</text><text class="stat-value">¥{{ money(center.expectedCommission) }}</text></view>
              <view><text>待结算</text><text class="stat-value">¥{{ money(center.pendingCommission) }}</text></view>
              <view><text>可打款</text><text class="stat-value">¥{{ money(center.availableCommission) }}</text></view>
              <view><text>已打款</text><text class="stat-value">¥{{ money(center.settledCommission) }}</text></view>
            </view>
          </view>

          <view class="section team-section">
            <view class="team-item">
              <text class="team-value">{{ center.level1Count || 0 }}</text>
              <text class="team-label">一级成员</text>
            </view>
            <view class="team-divider"></view>
            <view class="team-item">
              <text class="team-value">{{ center.level2Count || 0 }}</text>
              <text class="team-label">二级成员</text>
            </view>
            <view class="team-divider"></view>
            <view class="team-item">
              <text class="team-value">{{ (center.level1Count || 0) + (center.level2Count || 0) }}</text>
              <text class="team-label">团队总人数</text>
            </view>
          </view>

          <view class="section menu-section">
            <view class="menu-item" @click="openTeam">
              <view class="menu-icon"><AppIcon name="users" tone="brand" :size="36" /></view>
              <view class="menu-copy">
                <text class="menu-title">我的团队</text>
                <text class="menu-desc">查看一级、二级成员与成交</text>
              </view>
              <AppIcon name="chevron" tone="muted" :size="28" />
            </view>
            <view class="menu-item" @click="openCommissions">
              <view class="menu-icon"><AppIcon name="ticket" tone="brand" :size="36" /></view>
              <view class="menu-copy">
                <text class="menu-title">佣金明细</text>
                <text class="menu-desc">逐笔查看预计、待结算与已打款佣金</text>
              </view>
              <AppIcon name="chevron" tone="muted" :size="28" />
            </view>
            <view class="menu-item" @click="openPayouts">
              <view class="menu-icon"><AppIcon name="order" tone="brand" :size="36" /></view>
              <view class="menu-copy">
                <text class="menu-title">打款记录</text>
                <text class="menu-desc">商家线下打款凭证与状态</text>
              </view>
              <AppIcon name="chevron" tone="muted" :size="28" />
            </view>
          </view>
        </template>

        <view class="section rule-section">
          <text class="section-title">推广说明</text>
          <text class="rule-line">· 佣金由商家出资，按订单实际支付金额计算。</text>
          <text class="rule-line">· 订单完成前显示预计佣金，完成后进入冻结期。</text>
          <text class="rule-line">· 冻结期满且无售后处理中才可打款；未打款佣金会按退款冲减。</text>
          <text class="rule-line">· 已打款佣金不追回，避免退款造成负向佣金。</text>
          <text class="rule-line">· 请勿通过自购、虚假交易等方式套取佣金。</text>
        </view>
      </template>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShareAppMessage, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import EmptyState from '@/components/empty-state.vue'
import { isAuthenticated } from '@/utils/auth.js'
import { getMallAppContext } from '@/utils/mall-app-context.js'
import {
  applyDistributionPromoter,
  buildShopInviteLink,
  fetchDistributionCenter,
  getPendingInviteCode,
  saveMyInviteCode,
} from '@/utils/distribution.js'

const navBarHeight = ref(0)
const authenticated = ref(isAuthenticated())
const pageLoading = ref(false)
const pageError = ref('')
const applying = ref(false)
const shopId = ref('')
const shopName = ref('')

const center = reactive({
  enabled: false,
  levelCount: 1,
  productScope: 1,
  promoterStatus: '',
  inviteCode: '',
  level1Count: 0,
  level2Count: 0,
  totalCommission: 0,
  expectedCommission: 0,
  pendingCommission: 0,
  availableCommission: 0,
  settledCommission: 0,
})

const statusText = computed(() => {
  if (!center.enabled) return '未开启'
  return {
    '1': '审核中',
    '2': '推广员',
    '3': '已拒绝',
    '4': '已停用',
  }[center.promoterStatus] || '未申请'
})

const statusTitle = computed(() => {
  if (!center.enabled) return '店铺暂未开启分销'
  if (center.promoterStatus === '2') return '邀请好友，赚取佣金'
  if (center.promoterStatus === '1') return '申请审核中'
  if (center.promoterStatus === '3') return '申请未通过'
  if (center.promoterStatus === '4') return '推广员已停用'
  return '成为店铺推广员'
})

const statusClass = computed(() => ({
  success: center.promoterStatus === '2',
  warning: center.promoterStatus === '1',
  danger: center.promoterStatus === '3' || center.promoterStatus === '4',
  muted: !center.enabled,
}))

const applyHint = computed(() => {
  if (center.promoterStatus === '1') return '推广员申请已提交，等待商家审核。'
  if (center.promoterStatus === '3') return '申请未通过，可补充信息后重新申请。'
  if (center.promoterStatus === '4') return '推广员身份已停用，如有疑问请联系商家。'
  return '申请成为店铺推广员，审核通过后即可获得专属邀请码。'
})

function money(value) {
  return Number(value || 0).toFixed(2)
}

function handleNavBarHeightCalculated({ plusHeight }) {
  navBarHeight.value = plusHeight
}

function resolveShopId(options = {}) {
  if (options.shopId) return String(options.shopId)
  const context = getMallAppContext()
  return context?.shopId ? String(context.shopId) : ''
}

async function loadPage() {
  if (!authenticated.value) return
  if (!shopId.value) {
    pageError.value = '请从店铺首页进入推广中心'
    return
  }
  pageLoading.value = true
  pageError.value = ''
  try {
    const data = await fetchDistributionCenter(shopId.value)
    Object.assign(center, data || {}, {
      level1Count: Number(data?.level1Count || 0),
      level2Count: Number(data?.level2Count || 0),
      totalCommission: Number(data?.totalCommission || 0),
      expectedCommission: Number(data?.expectedCommission || 0),
      pendingCommission: Number(data?.pendingCommission || 0),
      availableCommission: Number(data?.availableCommission || 0),
      settledCommission: Number(data?.settledCommission || 0),
    })
    if (center.promoterStatus === '2' && center.inviteCode) {
      // 缓存自己的邀请码，供店铺页/商品页分享时携带
      saveMyInviteCode(center.inviteCode)
    }
  } catch (error) {
    if (error?.message === 'AUTH_401') {
      authenticated.value = false
      return
    }
    pageError.value = error?.message || '推广信息加载失败'
  } finally {
    pageLoading.value = false
  }
}

async function applyPromoter() {
  if (applying.value) return
  applying.value = true
  try {
    await applyDistributionPromoter(shopId.value, '')
    uni.showToast({ title: '申请已提交', icon: 'success' })
    await loadPage()
  } catch (error) {
    uni.showToast({ title: error?.message || '申请失败', icon: 'none' })
  } finally {
    applying.value = false
  }
}

function copyInvite() {
  if (!center.inviteCode) return
  const link = buildShopInviteLink(shopId.value, center.inviteCode)
  uni.setClipboardData({
    data: link,
    success: () => uni.showToast({ title: '邀请链接已复制', icon: 'none' }),
  })
}

function goBack() {
  const pages = getCurrentPages()
  if (pages.length > 1) {
    uni.navigateBack()
    return
  }
  uni.switchTab({ url: '/pages/profile/profile' })
}

function goLogin() {
  uni.navigateTo({ url: '/pages/login/index' })
}

function openTeam() {
  uni.navigateTo({ url: `/pages/distribution/team?shopId=${encodeURIComponent(shopId.value)}` })
}

function openCommissions() {
  uni.navigateTo({ url: `/pages/distribution/commissions?shopId=${encodeURIComponent(shopId.value)}` })
}

function openPayouts() {
  uni.navigateTo({ url: `/pages/distribution/payouts?shopId=${encodeURIComponent(shopId.value)}` })
}

onShareAppMessage(() => ({
  title: `${shopName.value || '店铺'}好物推荐`,
  path: `/pages/shop/detail?shopId=${encodeURIComponent(shopId.value)}${center.inviteCode ? `&inviteCode=${encodeURIComponent(center.inviteCode)}` : ''}`,
}))

onLoad((options = {}) => {
  shopId.value = resolveShopId(options)
  shopName.value = options.shopName ? decodeURIComponent(options.shopName) : ''
  if (getPendingInviteCode()) {
    // 已有邀请码时仍允许进入推广中心，绑定在登录时完成。
  }
  loadPage()
})

// 登录成功返回本页时 onLoad 不会重跑：重新检查登录态并补载数据
onShow(() => {
  if (!authenticated.value && isAuthenticated()) {
    authenticated.value = true
    loadPage()
  }
})
</script>

<style scoped>
.distribution-page {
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
.section {
  margin-top: 16rpx;
  padding: 28rpx 32rpx;
  background: var(--ym-surface);
}
.overview-section,
.empty-section {
  margin-top: 0;
}
.empty-section {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 56rpx 32rpx;
  text-align: center;
}
.section-icon {
  display: grid;
  width: 88rpx;
  height: 88rpx;
  place-items: center;
  margin-bottom: 20rpx;
  border-radius: 26rpx;
  background: var(--ym-brand-soft);
}
.section-title {
  display: block;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}
.section-desc {
  display: block;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.65;
}
.overview-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20rpx;
}
.overview-copy {
  min-width: 0;
}
.overview-shop {
  display: block;
  color: var(--ym-muted);
  font-size: 22rpx;
}
.overview-title {
  display: block;
  margin-top: 8rpx;
  color: var(--ym-ink);
  font-size: 34rpx;
  font-weight: 700;
}
.status-pill {
  flex: none;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  background: var(--ym-brand-soft);
  color: var(--ym-brand-strong);
  font-size: 20rpx;
  white-space: nowrap;
}
.status-pill.warning {
  background: var(--ym-warning-soft);
  color: var(--ym-warning);
}
.status-pill.danger {
  background: var(--ym-price-soft);
  color: var(--ym-danger);
}
.status-pill.muted {
  background: #f1f3f1;
  color: var(--ym-muted);
}
.invite-block,
.apply-block {
  margin-top: 24rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid var(--ym-line);
}
.invite-label {
  display: block;
  color: var(--ym-muted);
  font-size: 22rpx;
}
.invite-row {
  display: flex;
  align-items: center;
  gap: 20rpx;
  margin-top: 10rpx;
}
.invite-code {
  flex: 1;
  min-width: 0;
  color: var(--ym-ink);
  font-size: 40rpx;
  font-weight: 700;
  letter-spacing: 4rpx;
  font-family: var(--ym-font-mono);
}
.outline-btn {
  flex: none;
  height: 56rpx;
  margin: 0;
  padding: 0 24rpx;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: var(--ym-radius-control);
  background: transparent;
  color: var(--ym-brand-strong);
  font-size: 22rpx;
  line-height: 54rpx;
}
.outline-btn::after,
.primary-btn::after {
  border: 0;
}
.primary-btn {
  width: 100%;
  height: 72rpx;
  margin: 20rpx 0 0;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  color: #fff;
  font-size: 24rpx;
  line-height: 72rpx;
}
.stats-label {
  display: block;
  color: var(--ym-muted);
  font-size: 24rpx;
}
.stats-value {
  display: block;
  margin-top: 10rpx;
  color: var(--ym-price);
  font-size: 64rpx;
  font-weight: 700;
  font-family: var(--ym-font-display);
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16rpx;
  margin-top: 24rpx;
  padding-top: 24rpx;
  border-top: 1rpx solid var(--ym-line);
}
.stats-grid view {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}
.stats-grid text {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.stat-value {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}
.team-section {
  display: flex;
  align-items: center;
  padding: 32rpx 16rpx;
}
.team-item {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
}
.team-value {
  color: var(--ym-ink);
  font-size: 36rpx;
  font-weight: 700;
}
.team-label {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.team-divider {
  width: 1rpx;
  height: 48rpx;
  background: var(--ym-line);
}
.menu-section {
  padding: 0 32rpx;
}
.menu-item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 24rpx 0;
  border-bottom: 1rpx solid var(--ym-line);
}
.menu-item:last-child {
  border-bottom: 0;
}
.menu-icon {
  display: grid;
  width: 72rpx;
  height: 72rpx;
  place-items: center;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
  flex: none;
}
.menu-copy {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}
.menu-title {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 600;
}
.menu-desc {
  color: var(--ym-muted);
  font-size: 22rpx;
}
.rule-line {
  display: block;
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.7;
}
.state-empty {
  margin-top: 16rpx;
}
</style>
