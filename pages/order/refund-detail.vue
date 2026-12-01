<template>
  <view class="refund-detail-page">
    <view v-if="loading" class="page-state">正在加载退款进度...</view>

    <view v-else-if="loadError" class="page-state error-state">
      <view class="state-icon">
        <AppIcon name="order" tone="brand" :size="48" />
      </view>
      <text class="state-title">退款信息加载失败</text>
      <text class="state-description">{{ loadError }}</text>
      <button @click="load">重新加载</button>
    </view>

    <template v-else>
      <view class="status-section">
        <view class="status-icon" :class="`status-${statusMeta.tone}`">
          <AppIcon :name="statusMeta.icon" :tone="statusMeta.iconTone" :size="56" />
        </view>
        <view class="status-copy">
          <text class="status-label">退款状态</text>
          <text class="status-title">{{ statusMeta.title }}</text>
          <text class="status-description">{{ statusMeta.description }}</text>
        </view>
      </view>

      <view class="amount-section">
        <text>退款金额</text>
        <text>¥{{ refundAmount }}</text>
      </view>

      <view v-if="timeNote" class="time-note">
        <AppIcon name="clock" tone="brand" :size="28" />
        <text>{{ timeNote }}</text>
      </view>

      <view class="detail-section progress-section">
        <view class="section-header">
          <text>退款进度</text>
          <text>{{ timeline.length }} 个节点</text>
        </view>
        <view class="timeline-list">
          <view
            v-for="(item, index) in timeline"
            :key="`${item.title}-${item.time}-${index}`"
            class="timeline-item"
            :class="{ active: index === 0 }"
          >
            <view class="timeline-axis">
              <view class="timeline-dot" />
              <view v-if="index < timeline.length - 1" class="timeline-line" />
            </view>
            <view class="timeline-copy">
              <text class="timeline-title">{{ item.title }}</text>
              <text class="timeline-description">{{ item.description }}</text>
              <text class="timeline-time">{{ item.time || '-' }}</text>
            </view>
          </view>
        </view>
      </view>

      <view class="detail-section info-section">
        <view class="section-header">
          <text>退款信息</text>
        </view>
        <view class="info-list">
          <view><text>售后类型</text><text>{{ isReturnRefund ? '退货退款' : '仅退款' }}</text></view>
          <view><text>退款原因</text><text>{{ order.refundApplyReason || '-' }}</text></view>
          <view v-if="order.refundApplyDescription"><text>补充说明</text><text>{{ order.refundApplyDescription }}</text></view>
          <view><text>申请时间</text><text>{{ order.refundApplyTime || '-' }}</text></view>
          <view v-if="order.refundConfirmRemark"><text>处理备注</text><text>{{ order.refundConfirmRemark }}</text></view>
          <view v-if="order.refundRejectReason"><text>拒绝原因</text><text>{{ order.refundRejectReason }}</text></view>
          <view v-if="order.refundSummary"><text>退款结果</text><text>{{ order.refundSummary }}</text></view>
        </view>
      </view>

      <view v-if="isReturnRefund" class="detail-section evidence-section">
        <view class="section-header">
          <text>退货物流</text>
        </view>
        <view v-if="order.returnTrackingNo" class="info-list">
          <view><text>物流公司</text><text>{{ order.returnDeliveryProviderName || order.returnDeliveryProviderCode || '-' }}</text></view>
          <view><text>物流单号</text><text>{{ order.returnTrackingNo }}</text></view>
          <view v-if="order.returnShipTime"><text>退货发货时间</text><text>{{ order.returnShipTime }}</text></view>
          <view v-if="order.returnReceiveTime"><text>商家收货时间</text><text>{{ order.returnReceiveTime }}</text></view>
        </view>
        <text v-else class="return-logistics-tip">{{ canSubmitReturnLogistics ? '商家已同意退货，请填写并提交退货物流。' : '商家同意退货后，请在此填写退货物流。' }}</text>
      </view>

      <view v-if="refundImages.length" class="detail-section evidence-section">
        <view class="section-header">
          <text>退款凭证</text>
        </view>
        <view class="evidence-grid">
          <image
            v-for="(image, index) in refundImages"
            :key="image"
            :src="getStoragePreviewUrl(image)"
            mode="aspectFill"
            @click="previewEvidence(index)"
          />
        </view>
      </view>

      <view v-if="canReapply || canSubmitReturnLogistics" class="action-placeholder" />
      <view v-else class="page-end-space" />
      <view v-if="canReapply || canSubmitReturnLogistics" class="action-bar">
        <button @click="applyAgain">{{ canSubmitReturnLogistics ? '填写退货物流' : '再次申请退款' }}</button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { fetchOrderDetail } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const order = reactive({})
const refundImages = ref([])
const orderId = ref('')
const loading = ref(true)
const loadError = ref('')

const refundStatus = computed(() => String(order.refundStatus || '0'))
const isReturnRefund = computed(() => Number(order.refundType) === 2)
const canReapply = computed(() => refundStatus.value === '4')
const canSubmitReturnLogistics = computed(() => isReturnRefund.value
  && refundStatus.value === '2'
  && !String(order.returnTrackingNo || '').trim())
const refundAmount = computed(() => amount(order.payAmount ?? order.finalAmount ?? order.totalAmount))

const statusMeta = computed(() => ({
  1: {
    icon: 'clock',
    iconTone: 'brand',
    tone: 'warning',
    title: '等待商家审核',
    description: '申请已提交，商家将在 24 小时内处理。'
  },
  2: {
    icon: 'clock',
    iconTone: 'brand',
    tone: 'processing',
    title: '退款处理中',
    description: isReturnRefund.value
      ? (order.returnTrackingNo ? '商家正在等待收货，确认收货后将原路退款。' : '商家已同意退货，请尽快填写退货物流。')
      : '商家已同意退款，款项正在原路退回。'
  },
  3: {
    icon: 'check',
    iconTone: 'brand',
    tone: 'success',
    title: '退款成功',
    description: '退款已完成，请留意原支付账户。'
  },
  4: {
    icon: 'close',
    iconTone: 'danger',
    tone: 'danger',
    title: '退款申请未通过',
    description: '请查看拒绝原因，修改后可以重新申请。'
  },
  5: {
    icon: 'close',
    iconTone: 'danger',
    tone: 'danger',
    title: '退款暂未成功',
    description: '第三方退款处理异常，系统将继续处理。'
  }
})[refundStatus.value] || {
  icon: 'order',
  iconTone: 'muted',
  tone: 'neutral',
  title: '暂无退款信息',
  description: '当前订单没有退款记录。'
})

const timeNote = computed(() => {
  if (refundStatus.value === '1') return '预计商家将在 24 小时内处理'
  if (refundStatus.value === '2') return '退款通常将在 1–3 个工作日内到账'
  return ''
})

const timeline = computed(() => {
  const rows = []
  if (order.refundApplyTime) {
    rows.push({
      title: '提交退款申请',
      description: order.refundApplyReason || '用户提交退款申请',
      time: order.refundApplyTime
    })
  }
  if (order.refundConfirmTime) {
    rows.push({
      title: '商家同意退款',
      description: order.refundConfirmRemark || '退款申请已通过',
      time: order.refundConfirmTime
    })
  }
  if (order.refundRejectTime) {
    rows.push({
      title: '商家拒绝退款',
      description: order.refundRejectReason || '退款申请未通过',
      time: order.refundRejectTime
    })
  }
  if (order.returnShipTime) {
    rows.push({
      title: '买家已寄回商品',
      description: [order.returnDeliveryProviderName || order.returnDeliveryProviderCode, order.returnTrackingNo].filter(Boolean).join(' · '),
      time: order.returnShipTime
    })
  }
  if (order.returnReceiveTime) {
    rows.push({
      title: '商家确认收货',
      description: '退货已签收，等待原路退款',
      time: order.returnReceiveTime
    })
  }
  if (order.refundSuccessTime) {
    rows.push({
      title: '退款成功',
      description: order.refundSummary || '退款已退回原支付账户',
      time: order.refundSuccessTime
    })
  } else if (refundStatus.value === '5') {
    rows.push({
      title: '退款失败',
      description: order.refundSummary || '第三方退款暂未成功',
      time: ''
    })
  }
  return rows.reverse()
})

function amount(value) {
  const number = Number(value)
  return Number.isFinite(number) ? number.toFixed(2) : '--'
}

async function load() {
  if (!orderId.value) {
    loading.value = false
    loadError.value = '缺少订单参数'
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchOrderDetail(orderId.value)
    Object.assign(order, data?.order || {})
    refundImages.value = data?.refundImages || []
  } catch (error) {
    loadError.value = error?.message || '退款信息加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function applyAgain() {
  uni.navigateTo({ url: `/pages/order/refund-apply?orderId=${encodeURIComponent(orderId.value)}` })
}function previewEvidence(index) {
  const urls = refundImages.value.map((image) => getStoragePreviewUrl(image))
  uni.previewImage({
    current: urls[index],
    urls
  })
}

onLoad((options = {}) => {
  orderId.value = options.orderId || ''
  load()
})
</script>

<style scoped>
.refund-detail-page {
  min-height: 100vh;
  box-sizing: border-box;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.page-state {
  display: flex;
  min-height: 100vh;
  box-sizing: border-box;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 60rpx 48rpx 140rpx;
  color: var(--ym-muted);
  text-align: center;
  background: #fff;
}

.state-icon {
  display: flex;
  width: 116rpx;
  height: 116rpx;
  align-items: center;
  justify-content: center;
  border-radius: 34rpx;
  background: var(--ym-brand-soft);
}

.state-title {
  margin-top: 30rpx;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}

.state-description {
  max-width: 500rpx;
  margin-top: 14rpx;
  font-size: 24rpx;
  line-height: 1.65;
}

.error-state button {
  min-width: 200rpx;
  height: 72rpx;
  margin-top: 40rpx;
  line-height: 72rpx;
  border: 0;
  border-radius: 18rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
}

.status-section {
  display: grid;
  min-height: 252rpx;
  box-sizing: border-box;
  grid-template-columns: 116rpx minmax(0, 1fr);
  align-items: center;
  gap: 26rpx;
  padding: 38rpx 32rpx 42rpx;
  background: #fff;
}

.status-icon {
  display: flex;
  width: 116rpx;
  height: 116rpx;
  align-items: center;
  justify-content: center;
  border-radius: 34rpx;
  background: var(--ym-brand-soft);
}

.status-warning {
  background: var(--ym-warning-soft);
}

.status-danger {
  background: var(--ym-price-soft);
}

.status-neutral {
  background: var(--ym-surface-subtle);
}

.status-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.status-label {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.status-title {
  margin-top: 8rpx;
  color: var(--ym-ink);
  font-size: 36rpx;
  font-weight: 700;
}

.status-description {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.55;
}

.amount-section {
  display: flex;
  min-height: 100rpx;
  align-items: center;
  justify-content: space-between;
  margin-top: 20rpx;
  padding: 0 32rpx;
  background: #fff;
}

.amount-section text:first-child {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.amount-section text:last-child {
  color: var(--ym-price);
  font-size: 36rpx;
  font-weight: 700;
}

.time-note {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  margin: 20rpx 32rpx 0;
  padding: 20rpx;
  border-radius: 18rpx;
  color: var(--ym-muted);
  background: #fff;
  font-size: 20rpx;
}

.detail-section {
  margin-top: 20rpx;
  padding: 30rpx 32rpx 36rpx;
  background: #fff;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 26rpx;
}

.section-header text:first-child {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.section-header text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.timeline-item {
  display: grid;
  min-height: 140rpx;
  grid-template-columns: 40rpx minmax(0, 1fr);
  gap: 18rpx;
}

.timeline-axis {
  position: relative;
  height: 100%;
}

.timeline-dot {
  position: relative;
  z-index: 2;
  width: 20rpx;
  height: 20rpx;
  box-sizing: border-box;
  border: 4rpx solid var(--ym-line-strong);
  border-radius: 50%;
  background: #fff;
}

.timeline-line {
  position: absolute;
  top: 22rpx;
  bottom: -4rpx;
  left: 9rpx;
  width: 2rpx;
  background: var(--ym-line);
}

.timeline-item.active .timeline-dot {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
  box-shadow: 0 0 0 8rpx var(--ym-brand-soft);
}

.timeline-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8rpx;
}

.timeline-title {
  color: var(--ym-ink-secondary);
  font-size: 22rpx;
  font-weight: 600;
}

.timeline-item.active .timeline-title {
  color: var(--ym-ink);
}

.timeline-description {
  color: var(--ym-muted);
  font-size: 21rpx;
  line-height: 1.5;
}

.timeline-time {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.info-list {
  display: flex;
  flex-direction: column;
  gap: 0;
}

.info-list > view {
  display: flex;
  min-height: 72rpx;
  align-items: baseline;
  justify-content: space-between;
  gap: 28rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
}

.info-list > view text:last-child {
  max-width: 68%;
  color: var(--ym-ink-secondary);
  line-height: 1.55;
  text-align: right;
  word-break: break-all;
}

.evidence-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14rpx;
}

.evidence-section {
  border: 0;
}

.evidence-grid image {
  display: block;
  width: 100%;
  height: 132rpx;
  border: 0;
  border-radius: 14rpx;
  background: var(--ym-surface-subtle);
}

.return-logistics-tip {
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.6;
}

.action-placeholder {
  height: 148rpx;
  height: calc(148rpx + env(safe-area-inset-bottom));
}

.page-end-space {
  height: 20rpx;
  background: var(--ym-paper);
}

.action-bar {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
}

.action-bar button {
  width: 100%;
  height: 88rpx;
  margin: 0;
  line-height: 88rpx;
  border: 0;
  border-radius: 20rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 28rpx;
  font-weight: 700;
}

button::after {
  border: 0;
}
</style>
