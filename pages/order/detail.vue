<template>
  <view class="order-detail-page" :class="{ 'has-actions': actions.length > 0 }">
    <view v-if="loading" class="page-state">订单信息加载中...</view>

    <view v-else-if="loadError" class="page-state error-state">
      <text>{{ loadError }}</text>
      <button @click="retryLoad">重新加载</button>
    </view>

    <template v-else>
      <view class="status-section">
        <view class="status-icon-shell">
          <AppIcon :name="statusIcon" :tone="statusIconTone" :size="52" />
        </view>
        <view class="status-copy">
          <text class="status-label">订单状态</text>
          <text class="status-title">{{ orderInfo.statusText }}</text>
          <text class="status-description">{{ statusDescription }}</text>
        </view>
      </view>

      <view
        v-if="orderInfo.trackingNo"
        class="detail-section logistics-section"
        @click="handleAction('logistics')"
      >
        <view class="logistics-card">
          <view class="logistics-icon-shell">
            <AppIcon name="truck" tone="brand" :size="36" />
          </view>
          <view class="logistics-copy">
            <text v-if="logisticsDisplayTime" class="logistics-time">{{ logisticsDisplayTime }}</text>
            <text class="logistics-title">{{ logisticsDisplayTitle }}</text>
            <text class="logistics-company">{{ logisticsCompanyText }}</text>
          </view>
          <AppIcon name="chevron" tone="muted" :size="30" />
        </view>
      </view>

      <view class="detail-section">
        <view class="section-header">
          <text>收货信息</text>
        </view>
        <view v-if="orderInfo.address" class="address-content">
          <AppIcon name="location" tone="brand" :size="38" />
          <view>
            <text class="address-contact">{{ orderInfo.address.name }}  {{ orderInfo.address.phone }}</text>
            <text class="address-detail">{{ orderInfo.address.address }}</text>
          </view>
        </view>
        <view v-else class="section-empty">暂无收货信息</view>
      </view>

      <view class="detail-section">
        <view class="section-header product-section-header">
          <text>商品信息</text>
          <view v-if="orderInfo.shopName" class="shop-name">
            <AppIcon name="store" tone="muted" :size="28" />
            <text>{{ orderInfo.shopName }}</text>
          </view>
        </view>
        <view
          v-for="goods in orderInfo.goods"
          :key="goods.skuId"
          class="product-item"
        >
          <image class="product-image" :src="goods.image" mode="aspectFill" />
          <view class="product-copy">
            <text class="product-name">{{ goods.name }}</text>
            <text class="product-spec">{{ goods.spec || '默认规格' }}</text>
            <view class="product-price-row">
              <text class="product-price">¥{{ goods.price }}</text>
              <text class="product-quantity">×{{ goods.quantity }}</text>
            </view>
          </view>
        </view>
      </view>

      <view v-if="progressItems.length" class="detail-section">
        <view class="section-header">
          <text>订单进度</text>
        </view>
        <view class="progress-list">
          <view
            v-for="(item, index) in progressItems"
            :key="`${item.label}-${item.time}`"
            class="progress-item"
            :class="{ active: index === 0 }"
          >
            <view class="progress-axis">
              <view class="progress-dot" />
              <view v-if="index < progressItems.length - 1" class="progress-line" />
            </view>
            <text class="progress-label">{{ item.label }}</text>
            <text class="progress-time">{{ item.time }}</text>
          </view>
        </view>
      </view>

      <view v-if="orderInfo.groupBuyInfo" class="detail-section">
        <view class="section-header">
          <text>拼团信息</text>
        </view>
        <view class="key-value-list">
          <view><text>拼团编号</text><text class="value mono">{{ orderInfo.groupBuyInfo.groupNo || '-' }}</text></view>
          <view><text>拼团状态</text><text class="value">{{ getGroupBuyStatusText(orderInfo.groupBuyInfo.groupStatus) }}</text></view>
          <view><text>拼团进度</text><text class="value">{{ orderInfo.groupBuyInfo.memberCount || 0 }}/{{ orderInfo.groupBuyInfo.minPeople || '-' }} 人</text></view>
          <view><text>参团身份</text><text class="value">{{ orderInfo.groupBuyInfo.leader ? '团长' : '团员' }}</text></view>
        </view>
      </view>

      <view class="detail-section">
        <view class="section-header">
          <text>订单金额</text>
        </view>
        <view class="key-value-list">
          <view>
            <text>商品总额</text>
            <text class="value">¥{{ orderInfo.totalAmount }}</text>
          </view>
          <view>
            <text>优惠金额</text>
            <text class="value">-¥{{ orderInfo.discountAmount }}</text>
          </view>
          <view class="amount-total">
            <text>优惠后应付</text>
            <text class="amount-value">¥{{ orderInfo.finalAmount }}</text>
          </view>
          <view v-if="orderInfo.paySuccessTime" class="actual-payment">
            <text>实际支付</text>
            <text class="value">¥{{ orderInfo.payAmount }}</text>
          </view>
        </view>
      </view>

      <view class="detail-section order-info-section">
        <view class="section-header">
          <text>订单信息</text>
        </view>
        <view class="key-value-list">
          <view>
            <text>订单编号</text>
            <view class="order-number">
              <text class="value mono">{{ orderInfo.orderNo }}</text>
              <button @click.stop="copyOrderNo">复制</button>
            </view>
          </view>
          <view>
            <text>订单类型</text>
            <text class="value">{{ orderInfo.orderTypeText }}</text>
          </view>
          <view v-if="orderInfo.buyerRemark">
            <text>订单备注</text>
            <text class="value order-remark-value">{{ orderInfo.buyerRemark }}</text>
          </view>
          <view>
            <text>下单时间</text>
            <text class="value">{{ orderInfo.createTime || '-' }}</text>
          </view>
          <view v-if="orderInfo.paySuccessTime">
            <text>支付时间</text>
            <text class="value">{{ orderInfo.paySuccessTime }}</text>
          </view>
          <view v-if="orderInfo.orderStatus === 1 && orderInfo.payExpireTime">
            <text>支付截止</text>
            <text class="value">{{ orderInfo.payExpireTime }}</text>
          </view>
          <view v-if="orderInfo.closeReason">
            <text>关闭原因</text>
            <text class="value order-remark-value">{{ orderInfo.closeReason }}</text>
          </view>
        </view>
      </view>
    </template>

    <view v-if="!loading && !loadError && actions.length" class="action-placeholder" />

    <view v-if="!loading && !loadError && actions.length" class="action-bar">
      <button
        v-for="action in actions"
        :key="action.value"
        :class="{ primary: action.primary }"
        @click="handleAction(action.value)"
      >
        {{ action.label }}
      </button>
    </view>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import {
  cancelOrder,
  confirmReceive,
  mockPayOrder,
  fetchOrderDetail,
  fetchPaymentInfo
} from '../../utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const statusMap = {
  1: '等待付款',
  2: '等待商家发货',
  3: '商家已发货',
  4: '交易已完成',
  5: '交易已关闭',
  6: '退款处理中',
  7: '售后处理中',
  8: '等待成团'
}

const refundStatusMap = {
  1: '退款申请中',
  2: '退款处理中',
  3: '退款成功',
  4: '退款已拒绝',
  5: '退款失败'
}

const refundStatusDescriptionMap = {
  1: '申请已提交，等待商家处理',
  2: '商家已同意，退款正在原路处理',
  3: '退款已完成，请留意原支付账户',
  4: '本次申请未通过，可查看原因后重新申请',
  5: '第三方退款暂未成功，系统将继续处理'
}

const afterSaleStatusMap = {
  1: '售后申请中',
  2: '售后处理中',
  3: '售后已完成',
  4: '售后已驳回'
}

const afterSaleStatusDescriptionMap = {
  1: '申请已提交，等待商家处理',
  2: '商家正在处理售后申请',
  3: '售后处理已完成',
  4: '本次申请未通过，请查看处理结果'
}

const orderTypeMap = {
  1: '普通订单',
  2: '秒杀订单',
  3: '拼团订单'
}

const groupBuyStatusMap = {
  1: '待团长支付',
  2: '拼团中',
  3: '已成团',
  4: '拼团失败',
  5: '已关闭'
}

const loading = ref(true)
const loadError = ref('')
const currentOrderId = ref('')

const orderInfo = reactive({
  orderId: '',
  orderNo: '',
  orderType: 1,
  orderTypeText: '普通订单',
  buyerRemark: '',
  shopId: '',
  shopName: '',
  orderStatus: 0,
  refundStatus: 0,
  afterSaleStatus: 0,
  statusText: '',
  address: null,
  goods: [],
  totalAmount: '0.00',
  discountAmount: '0.00',
  finalAmount: '0.00',
  payAmount: '0.00',
  createTime: '',
  paySuccessTime: '',
  payExpireTime: '',
  closeTime: '',
  closeReason: '',
  refundApplyTime: '',
  refundConfirmTime: '',
  refundRejectTime: '',
  refundRejectReason: '',
  refundSuccessTime: '',
  shipTime: '',
  receiveTime: '',
  trackingNo: '',
  deliveryProviderCode: '',
  deliveryProviderName: '',
  logisticsInfo: null,
  groupBuyInfo: null,
  isReviewed: false
})

const trackingResult = computed(() => orderInfo.logisticsInfo?.result || {})

const latestLogistics = computed(() => {
  const list = trackingResult.value.list
  return Array.isArray(list) && list.length > 0 ? list[0] : {}
})

const logisticsDisplayTime = computed(() => latestLogistics.value.datetime || orderInfo.shipTime || '')
const logisticsDisplayTitle = computed(() => {
  if (latestLogistics.value.remark) return latestLogistics.value.remark
  if (orderInfo.shipTime) return '商家已发货，等待物流揽收'
  return '查看物流详情'
})

const logisticsCompanyText = computed(() => {
  const company = trackingResult.value.company
    || orderInfo.deliveryProviderName
    || orderInfo.deliveryProviderCode
    || '物流信息'
  const no = trackingResult.value.no || orderInfo.trackingNo
  return no ? `${company} · ${no}` : company
})

const statusIcon = computed(() => {
  if (orderInfo.orderStatus === 3) return 'truck'
  if (orderInfo.orderStatus === 4) return 'check'
  if (orderInfo.orderStatus === 5) return 'close'
  if (orderInfo.orderStatus === 6) {
    if (orderInfo.refundStatus === 3) return 'check'
    if ([4, 5].includes(orderInfo.refundStatus)) return 'close'
    return 'order'
  }
  if (orderInfo.orderStatus === 7) {
    if (orderInfo.afterSaleStatus === 3) return 'check'
    if (orderInfo.afterSaleStatus === 4) return 'close'
    return 'order'
  }
  return 'clock'
})

const statusIconTone = computed(() => {
  if (orderInfo.orderStatus === 5) return 'muted'
  if (orderInfo.orderStatus === 6 && [4, 5].includes(orderInfo.refundStatus)) return 'danger'
  if (orderInfo.orderStatus === 7 && orderInfo.afterSaleStatus === 4) return 'danger'
  return 'brand'
})

const statusDescription = computed(() => {
  if (orderInfo.orderStatus === 1) {
    return orderInfo.payExpireTime ? `请在 ${orderInfo.payExpireTime} 前完成支付` : '请尽快完成支付'
  }
  if (orderInfo.orderStatus === 2) return '商家正在为你准备商品'
  if (orderInfo.orderStatus === 3) {
    if (latestLogistics.value.remark) return latestLogistics.value.remark
    return orderInfo.shipTime ? '商家已发货，等待物流揽收' : '包裹正在运输中'
  }
  if (orderInfo.orderStatus === 4) return '感谢你的购买，期待再次为你服务'
  if (orderInfo.orderStatus === 5) return orderInfo.closeReason || '该订单已关闭'
  if (orderInfo.orderStatus === 6) {
    return refundStatusDescriptionMap[orderInfo.refundStatus] || '退款进度可在本页继续查看'
  }
  if (orderInfo.orderStatus === 7) {
    return afterSaleStatusDescriptionMap[orderInfo.afterSaleStatus] || '售后申请正在处理中'
  }
  if (orderInfo.orderStatus === 8) {
    const group = orderInfo.groupBuyInfo
    return group ? `已支付 ${group.memberCount || 0}/${group.minPeople || '-'} 人，成团后商家将安排发货` : '拼团成功后商家将安排发货'
  }
  return '订单状态已更新'
})

const progressItems = computed(() => {
  const items = []
  if (orderInfo.createTime) items.push({ label: '提交订单', time: orderInfo.createTime })
  if (orderInfo.paySuccessTime) items.push({ label: '支付成功', time: orderInfo.paySuccessTime })
  if (orderInfo.shipTime) items.push({ label: '商家已发货', time: orderInfo.shipTime })
  if (orderInfo.receiveTime) items.push({ label: '确认收货', time: orderInfo.receiveTime })
  if (orderInfo.closeTime) items.push({ label: '订单已关闭', time: orderInfo.closeTime })
  if (orderInfo.refundApplyTime) items.push({ label: '提交退款申请', time: orderInfo.refundApplyTime })
  if (orderInfo.refundConfirmTime) items.push({ label: '商家同意退款', time: orderInfo.refundConfirmTime })
  if (orderInfo.refundRejectTime) items.push({ label: '退款申请已拒绝', time: orderInfo.refundRejectTime })
  if (orderInfo.refundSuccessTime) items.push({ label: '退款成功', time: orderInfo.refundSuccessTime })
  return items.reverse()
})

const actions = computed(() => {
  const result = []
  const status = orderInfo.orderStatus
  const refundStatus = orderInfo.refundStatus

  if (refundStatus !== 0) {
    result.push({ label: '退款进度', value: 'refundDetail' })
  }

  if (status === 1) {
    result.push(
      { label: '取消订单', value: 'cancel' },
      { label: '付款', value: 'pay', primary: true }
    )
  } else if (status === 2) {
    result.push({ label: '联系客服', value: 'contact' })
    if (refundStatus === 0) result.push({ label: '申请退款', value: 'refund', primary: true })
  } else if (status === 3) {
    if (refundStatus === 0) result.push({ label: '申请退款', value: 'refund' })
    result.push(
      { label: '联系客服', value: 'contact' },
      { label: '确认收货', value: 'confirm', primary: true }
    )
  } else if (status === 4) {
    result.push({ label: '联系客服', value: 'contact' })
    if (refundStatus === 0 && !orderInfo.isReviewed) {
      result.push({ label: '申请退款', value: 'refund' })
    }
    if (!orderInfo.isReviewed) result.push({ label: '去评价', value: 'comment', primary: true })
  } else if (status === 6 && refundStatus === 4) {
    result.push({ label: '再次申请退款', value: 'refund', primary: true })
  } else if (status === 7) {
    result.push({ label: '联系客服', value: 'contact', primary: true })
  }

  return result
})

function formatAmount(value) {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount.toFixed(2) : '0.00'
}

function getStatusText(order) {
  const status = Number(order.status || 0)
  const refundStatus = Number(order.refundStatus || 0)
  if (status === 6 && refundStatus !== 0) {
    return refundStatusMap[refundStatus] || statusMap[status]
  }
  if (status === 7 && Number(order.afterSaleStatus || 0) !== 0) {
    return afterSaleStatusMap[Number(order.afterSaleStatus)] || statusMap[status]
  }
  if (status === 4) {
    return (order.isReviewed ?? order.reviewed) ? '交易已完成' : '等待评价'
  }
  return statusMap[status] || '未知状态'
}

function getGroupBuyStatusText(status) {
  return groupBuyStatusMap[Number(status || 0)] || '-'
}

function processOrderData(orderData) {
  const order = orderData?.order || {}
  const shopProducts = orderData?.shopProducts || []
  const reviewed = Boolean(order.isReviewed ?? order.reviewed)

  Object.assign(orderInfo, {
    orderId: order.id,
    orderNo: order.orderNo || '',
    orderType: Number(order.orderType || 1),
    orderTypeText: orderTypeMap[Number(order.orderType || 1)] || '普通订单',
    buyerRemark: order.buyerRemark || '',
    shopId: order.shopId,
    shopName: order.shopName || '',
    orderStatus: Number(order.status || 0),
    refundStatus: Number(order.refundStatus || 0),
    afterSaleStatus: Number(order.afterSaleStatus || 0),
    statusText: getStatusText(order),
    address: order.receiverName || order.receiverContact || order.receiverFullAddress
      ? {
          name: order.receiverName || '-',
          phone: order.receiverContact || '-',
          address: order.receiverFullAddress || '-'
        }
      : null,
    goods: shopProducts.map((item) => ({
      spuId: item.spuId,
      skuId: item.skuId,
      name: item.spuName,
      spec: Array.isArray(item.specs) && item.specs.length > 0
        ? item.specs.map((spec) => `${spec.specName}: ${spec.optName}`).join(' | ')
        : item.skuName || '',
      price: formatAmount(item.price),
      quantity: Number(item.quantity || 0),
      image: getStoragePreviewUrl(item.spuMainImage) || '/static/logo.png'
    })),
    totalAmount: formatAmount(order.totalAmount),
    discountAmount: formatAmount(order.discountAmount),
    finalAmount: formatAmount(order.finalAmount ?? order.totalAmount),
    payAmount: formatAmount(order.payAmount),
    createTime: order.createTime || '',
    paySuccessTime: order.paySuccessTime || '',
    payExpireTime: order.payExpireTime || '',
    closeTime: order.closeTime || '',
    closeReason: order.closeReason || '',
    refundApplyTime: order.refundApplyTime || '',
    refundConfirmTime: order.refundConfirmTime || '',
    refundRejectTime: order.refundRejectTime || '',
    refundRejectReason: order.refundRejectReason || '',
    refundSuccessTime: order.refundSuccessTime || '',
    shipTime: order.shipTime || '',
    receiveTime: order.receiveTime || '',
    trackingNo: order.trackingNo || '',
    deliveryProviderCode: order.deliveryProviderCode || '',
    deliveryProviderName: order.deliveryProviderName || '',
    logisticsInfo: orderData?.deliveryTracking || null,
    groupBuyInfo: orderData?.groupBuyInfo || null,
    isReviewed: reviewed
  })
}

async function loadOrderDetail() {
  if (!currentOrderId.value) {
    loading.value = false
    loadError.value = '订单参数错误，暂时无法查看详情'
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchOrderDetail(currentOrderId.value)
    processOrderData(data)
  } catch (error) {
    console.error('获取订单详情失败:', error)
    loadError.value = error?.message || '订单信息加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

function retryLoad() {
  loadOrderDetail()
}

function copyOrderNo() {
  if (!orderInfo.orderNo) return
  uni.setClipboardData({
    data: orderInfo.orderNo,
    success: () => uni.showToast({ title: '订单编号已复制', icon: 'none' })
  })
}

function navigateToPayResult(type) {
  uni.navigateTo({
    url: `/pages/order/pay-result?orderId=${orderInfo.orderId}&orderNo=${orderInfo.orderNo}&payResultType=${type}`
  })
}

async function startPayment() {
  uni.showLoading({ title: '加载支付信息中...' })
  try {
    const paymentData = await fetchPaymentInfo(orderInfo.orderId)
    uni.hideLoading()
    const method = String(paymentData.paymentMethod || paymentData.tradeType || '').toUpperCase()
    if (method === 'WX_H5' || method === 'H5') {
      if (!paymentData.h5Url) throw new Error('获取H5支付链接失败')
      if (typeof window === 'undefined') {
        uni.showToast({ title: 'H5支付仅可在H5客户端使用', icon: 'none' })
        return
      }
      window.location.href = paymentData.h5Url
      return
    }
    if (method === 'MOCK' || paymentData.mockPayment === true) {
      const result = await mockPayOrder(orderInfo.orderId)
      navigateToPayResult(result.paySuccess ? 'success' : 'fail')
      return
    }
    uni.requestPayment({
      provider: 'wxpay',
      timeStamp: paymentData.timestamp,
      nonceStr: paymentData.nonceStr,
      package: paymentData.packageStr,
      signType: paymentData.signType,
      paySign: paymentData.paySign,
      success: () => navigateToPayResult('success'),
      fail: (error) => navigateToPayResult(error.errMsg === 'requestPayment:fail cancel' ? 'cancel' : 'fail')
    })
  } catch (error) {
    uni.hideLoading()
    uni.showToast({ title: error?.message || '获取支付信息失败', icon: 'none' })
  }
}

function cancelCurrentOrder() {
  uni.showModal({
    title: '取消订单',
    content: '确定要取消该订单吗？',
    success: async (result) => {
      if (!result.confirm) return
      uni.showLoading({ title: '处理中...' })
      try {
        await cancelOrder(orderInfo.orderId)
        uni.hideLoading()
        uni.showToast({ title: '订单已取消', icon: 'success' })
        loadOrderDetail()
      } catch (error) {
        uni.hideLoading()
        uni.showToast({ title: error?.message || '取消订单失败', icon: 'none' })
      }
    }
  })
}

function confirmCurrentOrder() {
  uni.showModal({
    title: '确认收货',
    content: '请确认你已收到商品',
    confirmText: '确认收货',
    success: async (result) => {
      if (!result.confirm) return
      uni.showLoading({ title: '处理中...' })
      try {
        await confirmReceive(orderInfo.orderId)
        uni.hideLoading()
        uni.showToast({ title: '已确认收货', icon: 'success' })
        loadOrderDetail()
      } catch (error) {
        uni.hideLoading()
        uni.showToast({ title: error?.message || '确认收货失败', icon: 'none' })
      }
    }
  })
}

function handleAction(action) {
  if (action === 'cancel') return cancelCurrentOrder()
  if (action === 'pay') return startPayment()
  if (action === 'confirm') return confirmCurrentOrder()
  if (action === 'contact') {
    return uni.navigateTo({
      url: `/pages/customer-service/index?shopId=${encodeURIComponent(orderInfo.shopId || '')}`
    })
  }
  if (action === 'refund') {
    return uni.navigateTo({ url: `/pages/order/refund-apply?orderId=${orderInfo.orderId}` })
  }
  if (action === 'refundDetail') {
    return uni.navigateTo({ url: `/pages/order/refund-detail?orderId=${orderInfo.orderId}` })
  }
  if (action === 'logistics') {
    return uni.navigateTo({ url: `/pages/order/logistics?orderId=${orderInfo.orderId}` })
  }
  if (action === 'comment') {
    return uni.navigateTo({ url: `/pages/order/review?orderId=${orderInfo.orderId}` })
  }
}

onLoad((options = {}) => {
  currentOrderId.value = options.orderId || ''
  loadOrderDetail()
})
</script>

<style scoped>
.order-detail-page {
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
  gap: 24rpx;
  padding: 40rpx;
  color: var(--ym-muted);
  font-size: 28rpx;
  text-align: center;
  background: #fff;
}

.error-state button {
  height: 68rpx;
  padding: 0 30rpx;
  line-height: 68rpx;
  border: 0;
  border-radius: 14rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 26rpx;
}

.status-section {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 38rpx 32rpx 42rpx;
  background: #fff;
}

.status-icon-shell {
  display: flex;
  width: 92rpx;
  height: 92rpx;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  border-radius: 24rpx;
  background: var(--ym-brand-soft);
}

.status-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
}

.status-label {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.status-title {
  margin-top: 6rpx;
  color: var(--ym-ink);
  font-size: 38rpx;
  font-weight: 700;
}

.status-description {
  margin-top: 8rpx;
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 24rpx;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.detail-section {
  margin-top: 20rpx;
  padding: 30rpx 32rpx 34rpx;
  background: #fff;
}

.section-header {
  display: flex;
  min-height: 48rpx;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 20rpx;
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.logistics-section {
  padding: 24rpx 32rpx;
}

.logistics-card {
  display: grid;
  min-height: 116rpx;
  grid-template-columns: 68rpx minmax(0, 1fr) 30rpx;
  align-items: center;
  gap: 20rpx;
  padding: 20rpx 24rpx;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.logistics-icon-shell {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: rgba(255, 255, 255, 0.78);
}

.logistics-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 5rpx;
}

.logistics-time,
.logistics-company {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.logistics-title {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 25rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.address-content {
  display: grid;
  grid-template-columns: 48rpx minmax(0, 1fr);
  align-items: start;
  gap: 12rpx;
}

.address-contact {
  display: block;
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 600;
}

.address-detail {
  display: block;
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
  line-height: 1.6;
}

.section-empty {
  padding: 16rpx 0;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.product-section-header {
  gap: 24rpx;
}

.shop-name {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
  font-weight: 400;
}

.shop-name text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.product-item {
  position: relative;
  display: grid;
  min-height: 164rpx;
  grid-template-columns: 164rpx minmax(0, 1fr);
  align-items: center;
  gap: 22rpx;
  padding: 20rpx 0;
}

.product-item + .product-item::before {
  position: absolute;
  top: 0;
  right: 0;
  left: 186rpx;
  height: 1rpx;
  background: var(--ym-surface-subtle);
  content: '';
}

.product-image {
  width: 164rpx;
  height: 164rpx;
  border-radius: 18rpx;
  background: var(--ym-paper);
}

.product-copy {
  display: flex;
  min-width: 0;
  align-self: stretch;
  justify-content: center;
  flex-direction: column;
  gap: 12rpx;
}

.product-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.product-spec {
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 22rpx;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.product-price-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.product-price {
  color: var(--ym-price);
  font-size: 32rpx;
  font-weight: 700;
}

.product-quantity {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.progress-item {
  display: grid;
  min-height: 68rpx;
  grid-template-columns: 32rpx minmax(0, 1fr) auto;
  align-items: start;
  color: var(--ym-muted);
  font-size: 22rpx;
}

.progress-axis {
  position: relative;
  height: 100%;
}

.progress-dot {
  position: relative;
  z-index: 2;
  width: 14rpx;
  height: 14rpx;
  box-sizing: border-box;
  margin-top: 4rpx;
  border: 3rpx solid #cdd5d1;
  border-radius: 50%;
  background: #fff;
}

.progress-line {
  position: absolute;
  top: 17rpx;
  bottom: -5rpx;
  left: 6rpx;
  width: 1rpx;
  background: var(--ym-line);
}

.progress-item.active .progress-dot {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}

.progress-item.active .progress-label {
  color: var(--ym-ink);
  font-weight: 600;
}

.progress-time {
  padding-left: 20rpx;
  white-space: nowrap;
}

.key-value-list {
  display: flex;
  flex-direction: column;
  gap: 26rpx;
}

.key-value-list > view {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 28rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.key-value-list .value {
  overflow: hidden;
  color: var(--ym-ink-secondary);
  text-align: right;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.key-value-list .order-remark-value {
  min-width: 0;
  flex: 1;
  overflow: visible;
  line-height: 1.55;
  white-space: normal;
  word-break: break-all;
}

.amount-total {
  padding-top: 4rpx;
}

.amount-value {
  color: var(--ym-price);
  font-size: 34rpx;
  font-weight: 700;
}

.actual-payment {
  padding-top: 22rpx;
  border-top: 1rpx solid #edf0ee;
}

.order-info-section {
  margin-bottom: 0;
}

.order-number {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 14rpx;
}

.order-number button {
  flex: 0 0 auto;
  height: auto;
  margin: 0;
  padding: 0;
  line-height: 1.4;
  border: 0;
  color: var(--ym-brand);
  background: transparent;
  font-size: 22rpx;
}

.mono {
  font-family: var(--ym-font-mono);
}

.action-bar {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  min-height: 92rpx;
  align-items: center;
  justify-content: flex-end;
  gap: 12rpx;
  padding: 16rpx 24rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid #edf0ee;
  background: rgba(255, 255, 255, 0.98);
  box-shadow: 0 -12rpx 36rpx rgba(18, 38, 29, 0.04);
}

.action-placeholder {
  height: 148rpx;
  height: calc(148rpx + env(safe-area-inset-bottom));
}

.action-bar button {
  min-width: 150rpx;
  height: 72rpx;
  margin: 0;
  padding: 0 22rpx;
  line-height: 72rpx;
  border: 1rpx solid #d8dfdb;
  border-radius: 16rpx;
  color: var(--ym-ink-secondary);
  background: #fff;
  font-size: 24rpx;
  white-space: nowrap;
}

.action-bar button.primary {
  color: #fff;
  border-color: var(--ym-brand);
  background: var(--ym-brand);
  font-weight: 600;
}

button::after {
  border: 0;
}
</style>
