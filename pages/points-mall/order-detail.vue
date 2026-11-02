<template>
  <view class="page">
    <CustomNavBar
      :show-back="true"
      :show-search="false"
      :flat-back="true"
      title="积分订单详情"
      :transparent="false"
      :show-shadow="false"
      background-color="#ffffff"
      @height-calculated="handleNavBarHeightCalculated"
      @back="goBack"
    />
    <view :style="{ height: `${navBarHeight}px` }"></view>

    <view v-if="loading" class="page-state">积分订单加载中...</view>
    <view v-else-if="loadError" class="page-state">
      <text>{{ loadError }}</text>
      <button class="retry-btn" @click="reloadOrder">重新加载</button>
    </view>
    <template v-else>
    <view class="status-card" :class="statusClass(order.status)">
      <view class="status-icon"><AppIcon :name="statusIcon(order.status)" tone="white" :size="52" /></view>
      <view>
        <text class="status-title">{{ statusText(order.status) }}</text>
        <text class="status-hint">{{ statusHint(order) }}</text>
      </view>
    </view>

    <view class="goods-card">
      <image :src="imageUrl(order.productImage)" mode="aspectFill" />
      <view><text class="name">{{ order.productName }}</text><text class="sku">{{ order.skuName }} × {{ order.quantity }}</text><text class="points">{{ order.totalPoints }} 积分</text></view>
    </view>

    <view v-if="order.receiverName" class="address-card">
      <AppIcon name="location" tone="brand" :size="40" />
      <view>
        <text class="address-contact">{{ order.receiverName }}&nbsp;&nbsp;{{ order.receiverContact }}</text>
        <text class="address-detail">{{ order.receiverFullAddress }}</text>
      </view>
    </view>

    <view class="info-card">
      <text class="card-title">订单信息</text>
      <view><text>积分订单号</text><text>{{ order.orderNo }}</text></view>
      <view><text>履约方式</text><text>{{ fulfillmentText(order.fulfillmentType) }}</text></view>
      <view><text>兑换积分</text><text>{{ order.totalPoints }}</text></view>
      <view><text>兑换时间</text><text>{{ formatDateTime(order.createTime) }}</text></view>
      <view v-if="order.completeTime"><text>完成时间</text><text>{{ formatDateTime(order.completeTime) }}</text></view>
      <view v-if="order.cancelTime"><text>取消时间</text><text>{{ formatDateTime(order.cancelTime) }}</text></view>
      <view v-if="order.cancelReason"><text>取消原因</text><text>{{ order.cancelReason }}</text></view>
    </view>

    <view v-if="order.trackingNo" class="info-card">
      <text class="card-title">物流信息</text>
      <view><text>物流公司</text><text>{{ order.deliveryProviderName || order.deliveryProviderCode }}</text></view>
      <view v-if="order.trackingNo"><text>物流单号</text><text>{{ order.trackingNo }}</text></view>
      <view v-if="order.shipTime"><text>发货时间</text><text>{{ formatDateTime(order.shipTime) }}</text></view>
    </view>

    <view v-if="order.fulfillmentType === POINTS_FULFILLMENT_TYPE.MANUAL && order.status !== POINTS_ORDER_STATUS.CANCELED" class="info-card">
      <text class="card-title">履约信息</text>
      <text class="fulfillment-copy">{{ order.fulfillmentRemark || '平台将在 1 个工作日内完成权益开通，请留意消息通知。' }}</text>
    </view>

    <view v-if="order.memberCouponId" class="coupon-link" @click="openCoupons">
      <view><AppIcon name="ticket" tone="brand" :size="40" /><text>优惠券已发放</text></view>
      <AppIcon name="chevron" tone="muted" :size="28" />
    </view>

    <view v-if="order.status === POINTS_ORDER_STATUS.CANCELED" class="refund-note">
      <AppIcon name="check" tone="brand" :size="36" />
      <view><text>{{ order.totalPoints }} 积分已退回</text><text>商品库存已同步恢复</text></view>
    </view>

    <view v-if="order.status === POINTS_ORDER_STATUS.PENDING_FULFILLMENT && order.fulfillmentType !== POINTS_FULFILLMENT_TYPE.AUTO_COUPON" class="bottom-bar">
      <button class="cancel-btn" @click="cancelOrder">取消兑换</button>
    </view>
    <view v-if="order.status === POINTS_ORDER_STATUS.SHIPPED" class="bottom-bar">
      <button class="confirm-btn" @click="confirmOrder">确认收货</button>
    </view>
    </template>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import CustomNavBar from '@/components/custom-nav-bar.vue'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { cancelPointsOrder, confirmPointsOrder, fetchPointsOrderDetail } from '@/utils/api.js'
import {
  getPointsFulfillmentText,
  getPointsOrderStatusClass,
  getPointsOrderStatusText,
  POINTS_FULFILLMENT_TYPE,
  POINTS_ORDER_STATUS,
} from '@/utils/pointsMall.js'

const order = reactive({})
let orderId = ''
const navBarHeight = ref(0)
const loading = ref(true)
const loadError = ref('')
function imageUrl(key) { return key ? getStoragePreviewUrl(key) : '/static/logo.png' }
function formatDateTime(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 16)
}
function handleNavBarHeightCalculated(event) { navBarHeight.value = event.plusHeight }
function goBack() {
  const pages = getCurrentPages()
  const previous = pages[pages.length - 2]
  if (previous?.route === 'pages/points-mall/orders') {
    uni.navigateBack()
    return
  }
  uni.redirectTo({ url: '/pages/points-mall/orders' })
}
function statusText(value) { return getPointsOrderStatusText(value) }
function statusClass(value) { return getPointsOrderStatusClass(value) }
function fulfillmentText(value) { return getPointsFulfillmentText(value) }
function statusIcon(value) {
  const icons = {
    [POINTS_ORDER_STATUS.PENDING_FULFILLMENT]: 'clock',
    [POINTS_ORDER_STATUS.SHIPPED]: 'truck',
    [POINTS_ORDER_STATUS.COMPLETED]: 'check',
    [POINTS_ORDER_STATUS.CANCELED]: 'close',
  }
  return icons[String(value)] || 'order'
}
function statusHint(value) {
  if (value.status === POINTS_ORDER_STATUS.PENDING_FULFILLMENT) {
    return value.fulfillmentType === POINTS_FULFILLMENT_TYPE.LOGISTICS ? '等待平台发货' : '平台正在处理本次兑换'
  }
  if (value.status === POINTS_ORDER_STATUS.SHIPPED) return '商品正在运输中，请留意物流信息'
  if (value.status === POINTS_ORDER_STATUS.COMPLETED) {
    return value.fulfillmentType === POINTS_FULFILLMENT_TYPE.AUTO_COUPON
      ? '优惠券已发放至你的账户'
      : '本次积分兑换已经完成'
  }
  return '积分和商品库存已经退回'
}
function openCoupons() { uni.navigateTo({ url: '/pages/coupons/list' }) }
async function load() { const data = await fetchPointsOrderDetail(orderId); Object.assign(order, data || {}) }
async function reloadOrder() {
  loading.value = true
  loadError.value = ''
  try {
    await load()
  } catch (error) {
    loadError.value = error?.message || '积分订单加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}
function cancelOrder() {
  uni.showModal({ title: '取消兑换', content: '取消后积分和库存将自动退回，确认继续？', success: async ({ confirm }) => {
    if (!confirm) return
    try { await cancelPointsOrder(order.id); uni.showToast({ title: '已取消', icon: 'success' }); await load() }
    catch (error) { uni.showToast({ title: error.message || '取消失败', icon: 'none' }) }
  } })
}
function confirmOrder() {
  uni.showModal({ title: '确认收货', content: '确认已经收到兑换商品？', success: async ({ confirm }) => {
    if (!confirm) return
    try { await confirmPointsOrder(order.id); uni.showToast({ title: '订单已完成', icon: 'success' }); await load() }
    catch (error) { uni.showToast({ title: error.message || '操作失败', icon: 'none' }) }
  } })
}
onLoad(({ id }) => {
  orderId = id || ''
  if (!orderId) {
    loading.value = false
    loadError.value = '缺少积分订单ID'
    return
  }
  reloadOrder()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0 0 164rpx;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.page-state { display: flex; min-height: 60vh; align-items: center; justify-content: center; flex-direction: column; gap: 24rpx; padding: 48rpx; color: var(--ym-muted); font-size: 26rpx; text-align: center; }
.retry-btn { padding: 0 34rpx; color: #fff; background: var(--ym-brand); font-size: 24rpx; }
.retry-btn::after { border: 0; }

.status-card {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  padding: 36rpx 32rpx;
  color: #fff;
  background: var(--ym-warning);
}

.status-card.points-status-shipped {
  background: var(--ym-info);
}

.status-card.points-status-completed {
  background: var(--ym-brand);
}

.status-card.points-status-canceled {
  background: var(--ym-muted);
}

.status-title {
  font-size: 38rpx;
  font-weight: 700;
}

.status-card text:last-child {
  font-size: 23rpx;
  opacity: 0.84;
}

.goods-card,
.address-card,
.info-card {
  margin-top: var(--ym-section-gap);
  padding: 28rpx 32rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.goods-card {
  display: flex;
  gap: 20rpx;
}

.goods-card image {
  width: 150rpx;
  height: 150rpx;
  flex: 0 0 150rpx;
  border-radius: var(--ym-radius-control);
}

.goods-card > view {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 10rpx;
}

.address-card {
  display: grid;
  grid-template-columns: 48rpx minmax(0, 1fr);
  align-items: start;
  gap: 18rpx;
}

.address-card > view {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12rpx;
}

.address-contact,
.address-detail {
  display: block;
}

.address-contact {
  color: var(--ym-ink);
  font-size: 23rpx;
  font-weight: 600;
}

.address-detail {
  color: var(--ym-muted);
  font-size: 21rpx;
  line-height: 1.55;
}

.name {
  color: var(--ym-ink);
  font-size: 29rpx;
  font-weight: 700;
}

.sku {
  color: var(--ym-muted);
  font-size: 23rpx;
}

.points {
  margin-top: auto;
  color: var(--ym-price);
  font-size: 30rpx;
  font-weight: 700;
}

.card-title {
  display: block;
  margin-bottom: 16rpx;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.info-card view {
  display: flex;
  justify-content: space-between;
  gap: 30rpx;
  padding: 12rpx 0;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.55;
}

.info-card view text:last-child {
  max-width: 70%;
  color: var(--ym-ink-secondary);
  text-align: right;
  word-break: break-all;
}

.link {
  display: flex;
  align-items: center;
  gap: 4rpx;
  color: var(--ym-brand) !important;
}

.bottom-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.97);
}

.bottom-bar button {
  width: 100%;
  height: 88rpx;
  color: #fff;
  border-radius: var(--ym-radius-control);
  font-size: 28rpx;
  line-height: 88rpx;
}

.cancel-btn {
  background: var(--ym-muted);
}

.confirm-btn {
  background: var(--ym-brand);
}

/* 积分订单详情按状态和履约方式展示对应区块。 */
.status-card {
  display: grid;
  min-height: 192rpx;
  grid-template-columns: 88rpx minmax(0, 1fr);
  align-items: center;
  gap: 24rpx;
  box-sizing: border-box;
  padding: 32rpx;
}

.status-icon {
  display: flex;
  width: 88rpx;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, .15);
}

.status-title,
.status-hint {
  display: block;
}

.status-title {
  margin-bottom: 10rpx;
  font-size: 36rpx;
}

.status-hint {
  color: rgba(255, 255, 255, .82);
  font-size: 21rpx;
}

.goods-card,
.address-card,
.info-card,
.coupon-link,
.refund-note {
  margin-top: 16rpx;
  padding: 28rpx 32rpx;
  border: 0;
  border-radius: 0;
  background: #fff;
}

.fulfillment-copy {
  display: block;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.6;
}

.coupon-link {
  display: flex;
  align-items: center;
  justify-content: space-between;
  color: var(--ym-brand);
}

.coupon-link > view {
  display: flex;
  align-items: center;
  gap: 18rpx;
}

.coupon-link text {
  font-size: 23rpx;
  font-weight: 600;
}

.refund-note {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.refund-note > view {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.refund-note text:first-child {
  color: var(--ym-ink);
  font-size: 23rpx;
  font-weight: 600;
}

.refund-note text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.bottom-bar button::after {
  border: 0;
}

.cancel-btn {
  color: var(--ym-ink-secondary) !important;
  background: var(--ym-surface-subtle);
}

/* 与积分订单详情原型保持一致。 */
.page {
  padding-bottom: calc(152rpx + env(safe-area-inset-bottom));
}

.status-card.points-status-pending {
  background: #a36b22;
}

.status-hint {
  font-size: 20rpx;
}

.goods-card {
  gap: 22rpx;
}

.goods-card image {
  width: 152rpx;
  height: 152rpx;
  flex-basis: 152rpx;
}

.name {
  font-size: 26rpx;
}

.sku {
  font-size: 20rpx;
}

.points {
  font-size: 26rpx;
}

.address-contact {
  font-size: 22rpx;
}

.address-detail {
  font-size: 20rpx;
}

.card-title {
  font-size: 24rpx;
}

.info-card view {
  padding: 14rpx 0;
  font-size: 20rpx;
}

.info-card view text:last-child {
  font-size: 20rpx;
}

.fulfillment-copy {
  font-size: 20rpx;
}

.bottom-bar button {
  height: 84rpx;
  line-height: 84rpx;
}
</style>
