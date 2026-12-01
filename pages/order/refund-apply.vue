<template>
  <view class="refund-apply-page">
    <view v-if="loading" class="page-state">退款信息加载中...</view>
    <view v-else-if="loadError" class="page-state error-state">
      <text>{{ loadError }}</text>
      <button @click="loadOrder">重新加载</button>
    </view>

    <template v-else>
      <view v-if="product" class="product-summary">
        <image class="product-image" :src="productImage" mode="aspectFill" />
        <view class="product-copy">
          <text class="product-name">{{ product.spuName }}</text>
          <text class="product-spec">{{ productSpec }}</text>
          <view class="product-meta">
            <text>共 {{ totalQuantity }} 件商品</text>
            <text class="refund-amount">可退款 ¥{{ refundableAmount }}</text>
          </view>
        </view>
      </view>

      <view v-if="!isReturnLogisticsMode" class="form-section">
        <view class="section-title">售后信息</view>
        <view class="form-row picker-row" @click="refundTypeSheetVisible = true">
          <text>售后类型 <text class="required">*</text></text>
          <view>
            <text class="form-value">{{ selectedRefundType.label }}</text>
            <AppIcon name="chevron" tone="muted" :size="28" />
          </view>
        </view>
        <view class="form-row picker-row" @click="reasonSheetVisible = true">
          <text>退款原因 <text class="required">*</text></text>
          <view>
            <text :class="selectedReason ? 'form-value' : 'placeholder'">
              {{ selectedReason || '请选择退款原因' }}
            </text>
            <AppIcon name="chevron" tone="muted" :size="28" />
          </view>
        </view>
      </view>

      <view v-if="isReturnLogisticsMode" class="form-section logistics-section">
        <view class="section-title">退货物流</view>
        <view class="field-heading">
          <text>物流公司编码 <text class="required">*</text></text>
          <text>请填写商家提供的编码</text>
        </view>
        <input
          v-model="deliveryProviderCode"
          class="text-input"
          maxlength="64"
          placeholder="如：SF（以商家配置为准）"
          placeholder-class="placeholder"
        />
        <view class="field-heading tracking-heading">
          <text>退货物流单号 <text class="required">*</text></text>
          <text>最多 32 个字符</text>
        </view>
        <input
          v-model="trackingNo"
          class="text-input"
          maxlength="32"
          placeholder="请填写退货物流单号"
          placeholder-class="placeholder"
        />
        <text class="logistics-tip">商家同意退货后，请按约定地址寄回商品，并在退款详情中提交物流信息。</text>
      </view>

      <view v-if="!isReturnLogisticsMode" class="form-section description-section">
        <view class="field-heading">
          <text>补充说明</text>
          <text>选填</text>
        </view>
        <view class="textarea-shell">
          <textarea
            v-model="description"
            maxlength="500"
            placeholder="请补充说明退款原因，便于商家处理"
            placeholder-class="placeholder"
          />
          <text>{{ description.length }}/500</text>
        </view>

        <view class="field-heading evidence-heading">
          <text>退款凭证</text>
          <text>选填，最多 6 张</text>
        </view>
        <view class="image-grid">
          <view v-for="(image, index) in images" :key="image.id" class="image-item">
            <image :src="image.localPath" mode="aspectFill" @click="previewImage(index)" />
            <view v-if="!image.uploading" class="image-remove" @click="removeImage(index)">×</view>
            <view v-if="image.uploading" class="image-uploading">上传中</view>
          </view>
          <view v-if="images.length < 6" class="image-add" @click="chooseImages">
            <view class="plus-icon" />
            <text>添加图片</text>
          </view>
        </view>
      </view>

      <view class="submit-placeholder" />
      <view class="submit-bar">
        <button :disabled="submitting || uploadingCount > 0 || (isReturnLogisticsMode && !canSubmitReturnLogistics)" @click="submitRefund">
          {{ submitButtonText }}
        </button>
      </view>

      <view v-if="refundTypeSheetVisible" class="sheet-mask" @click="refundTypeSheetVisible = false">
        <view class="reason-sheet" @click.stop>
          <view class="sheet-handle" />
          <view class="sheet-header">
            <text>选择售后类型</text>
            <view class="sheet-close" @click="refundTypeSheetVisible = false">×</view>
          </view>
          <view class="reason-options">
            <view
              v-for="type in refundTypes"
              :key="type.value"
              class="reason-option"
              :class="{ active: refundType === type.value }"
              @click="selectRefundType(type)"
            >
              <view class="refund-type-copy">
                <text>{{ type.label }}</text>
                <text>{{ type.description }}</text>
              </view>
              <AppIcon v-if="refundType === type.value" name="check" tone="brand" :size="32" />
            </view>
          </view>
        </view>
      </view>

      <view v-if="reasonSheetVisible" class="sheet-mask" @click="reasonSheetVisible = false">
        <view class="reason-sheet" @click.stop>
          <view class="sheet-handle" />
          <view class="sheet-header">
            <text>选择退款原因</text>
            <view class="sheet-close" @click="reasonSheetVisible = false">×</view>
          </view>
          <scroll-view scroll-y class="reason-options">
            <view
              v-for="reason in refundReasons"
              :key="reason"
              class="reason-option"
              :class="{ active: selectedReason === reason }"
              @click="selectReason(reason)"
            >
              <text>{{ reason }}</text>
              <AppIcon v-if="selectedReason === reason" name="check" tone="brand" :size="32" />
            </view>
          </scroll-view>
        </view>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { applyRefund, fetchOrderDetail, submitReturnLogistics, uploadImage } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const refundReasons = [
  '不想要了',
  '拍错了',
  '多拍了',
  '商品无货',
  '商品信息与描述不符',
  '商品质量问题',
  '商家发错货',
  '物流问题',
  '其他原因'
]

const orderId = ref('')
const order = ref({})
const products = ref([])
const refundTypes = [
  { value: 1, label: '仅退款', description: '无需退货，商家审核后原路退款' },
  { value: 2, label: '退货退款', description: '商家同意后寄回商品，确认收货后退款' }
]
const selectedReason = ref('')
const refundType = ref(1)
const refundTypeSheetVisible = ref(false)
const deliveryProviderCode = ref('')
const trackingNo = ref('')
const description = ref('')
const images = ref([])
const loading = ref(true)
const loadError = ref('')
const submitting = ref(false)
const uploadingCount = ref(0)
const reasonSheetVisible = ref(false)

const product = computed(() => products.value[0] || null)
const productImage = computed(() => getStoragePreviewUrl(product.value?.spuMainImage) || '/static/logo.png')
const productSpec = computed(() => {
  const item = product.value
  if (!item) return ''
  if (Array.isArray(item.specs) && item.specs.length > 0) {
    return item.specs.map((spec) => `${spec.specName}: ${spec.optName}`).join(' | ')
  }
  return item.skuName || '默认规格'
})
const refundableAmount = computed(() => {
  const value = order.value.payAmount ?? order.value.finalAmount ?? order.value.totalAmount ?? 0
  return Number(value || 0).toFixed(2)
})
const totalQuantity = computed(() => products.value.reduce(
  (total, item) => total + Number(item.quantity || 0), 0
))
const isReapply = computed(() => String(order.value.refundStatus || '') === '4')
const isReturnRefund = computed(() => String(order.value.refundStatus || '') === '2'
  ? Number(order.value.refundType) === 2
  : refundType.value === 2)
const isReturnLogisticsMode = computed(() => isReturnRefund.value && String(order.value.refundStatus || '') === '2')
const canSubmitReturnLogistics = computed(() => isReturnLogisticsMode.value
  && !String(order.value.returnTrackingNo || '').trim())
const selectedRefundType = computed(() => refundTypes.find((type) => type.value === refundType.value) || refundTypes[0])
const submitButtonText = computed(() => {
  if (submitting.value) return '提交中...'
  if (uploadingCount.value > 0) return '图片上传中...'
  if (canSubmitReturnLogistics.value) return '提交退货物流'
  if (isReturnLogisticsMode.value) return '退货物流已提交'
  if (isReturnRefund.value) return isReapply.value ? '重新提交退货退款' : '提交退货退款'
  return isReapply.value ? '重新提交申请' : '提交申请'
})

function selectRefundType(type) {
  refundType.value = type.value
  refundTypeSheetVisible.value = false
}

function selectReason(reason) {
  selectedReason.value = reason
  reasonSheetVisible.value = false
}

function chooseImages() {
  uni.chooseImage({
    count: 6 - images.value.length,
    sizeType: ['compressed'],
    sourceType: ['album', 'camera'],
    success: async (result) => {
      const batchId = Date.now()
      const selected = (result.tempFilePaths || []).map((localPath, index) => ({
        id: `${batchId}-${index}`,
        localPath,
        fileKey: '',
        uploading: true
      }))
      images.value.push(...selected)
      uploadingCount.value += selected.length
      await Promise.all(selected.map(async (image) => {
        try {
          const fileKey = await uploadImage(image.localPath, 'APP_AFTER_SALE')
          const tracked = images.value.find((item) => item.id === image.id)
          if (tracked) tracked.fileKey = fileKey
        } catch (error) {
          images.value = images.value.filter((item) => item.id !== image.id)
          uni.showToast({ title: error?.message || '图片上传失败', icon: 'none' })
        } finally {
          const tracked = images.value.find((item) => item.id === image.id)
          if (tracked) tracked.uploading = false
          uploadingCount.value -= 1
        }
      }))
    }
  })
}

function removeImage(index) {
  if (images.value[index]?.uploading) return
  images.value.splice(index, 1)
}

function previewImage(index) {
  const urls = images.value.map((image) => image.localPath)
  uni.previewImage({
    current: urls[index],
    urls
  })
}

async function loadOrder() {
  if (!orderId.value) {
    loading.value = false
    loadError.value = '订单参数错误'
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const data = await fetchOrderDetail(orderId.value)
    order.value = data?.order || {}
    products.value = data?.shopProducts || []
    selectedReason.value = order.value.refundApplyReason || ''
    refundType.value = Number(order.value.refundType) === 2 ? 2 : 1
    deliveryProviderCode.value = order.value.returnDeliveryProviderCode || ''
    trackingNo.value = order.value.returnTrackingNo || ''
    description.value = order.value.refundApplyDescription || ''
    images.value = (data?.refundImages || []).map((fileKey, index) => ({
      id: `saved-${index}-${fileKey}`,
      localPath: getStoragePreviewUrl(fileKey),
      fileKey,
      uploading: false
    }))
  } catch (error) {
    loadError.value = error?.message || '退款信息加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

async function submitRefund() {
  if (canSubmitReturnLogistics.value) {
    const providerCode = deliveryProviderCode.value.trim()
    const returnTrackingNo = trackingNo.value.trim()
    if (!providerCode) {
      uni.showToast({ title: '请填写退货物流公司编码', icon: 'none' })
      return
    }
    if (!returnTrackingNo) {
      uni.showToast({ title: '请填写退货物流单号', icon: 'none' })
      return
    }
    submitting.value = true
    try {
      await submitReturnLogistics({
        orderId: orderId.value,
        deliveryProviderCode: providerCode,
        trackingNo: returnTrackingNo
      })
      uni.showToast({ title: '退货物流已提交', icon: 'success' })
      setTimeout(() => {
        uni.redirectTo({ url: `/pages/order/refund-detail?orderId=${encodeURIComponent(orderId.value)}` })
      }, 800)
    } catch (error) {
      uni.showToast({ title: error?.message || '退货物流提交失败', icon: 'none' })
    } finally {
      submitting.value = false
    }
    return
  }

  if (!selectedReason.value) {
    uni.showToast({ title: '请选择退款原因', icon: 'none' })
    return
  }
  if (uploadingCount.value > 0 || images.value.some((image) => !image.fileKey)) {
    uni.showToast({ title: '请等待图片上传完成', icon: 'none' })
    return
  }

  submitting.value = true
  try {
    await applyRefund({
      orderId: orderId.value,
      refundType: refundType.value,
      reason: selectedReason.value,
      description: description.value.trim(),
      images: images.value.map((image) => image.fileKey)
    })
    uni.showToast({ title: isReturnRefund.value ? '退货退款申请已提交' : (isReapply.value ? '退款申请已重新提交' : '退款申请已提交'), icon: 'success' })
    setTimeout(() => {
      uni.redirectTo({ url: `/pages/order/refund-detail?orderId=${encodeURIComponent(orderId.value)}` })
    }, 800)
  } catch (error) {
    uni.showToast({ title: error?.message || '申请退款失败', icon: 'none' })
  } finally {
    submitting.value = false
  }
}

onLoad((options = {}) => {
  orderId.value = options.orderId || ''
  loadOrder()
})
</script>

<style scoped>
.refund-apply-page {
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
  text-align: center;
  background: #fff;
}

.error-state button {
  height: 72rpx;
  padding: 0 32rpx;
  line-height: 72rpx;
  border: 0;
  border-radius: var(--ym-radius-control);
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
}

.product-summary {
  display: flex;
  gap: 22rpx;
  padding: 30rpx 32rpx;
  background: #fff;
}

.product-image {
  width: 148rpx;
  height: 148rpx;
  flex: 0 0 148rpx;
  border-radius: 16rpx;
  background: var(--ym-surface-subtle);
}

.product-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  justify-content: center;
  flex-direction: column;
  gap: 10rpx;
}

.product-name,
.product-spec {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.product-name {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.product-spec {
  color: var(--ym-muted);
  font-size: 23rpx;
}

.product-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16rpx;
  color: var(--ym-muted);
  font-size: 22rpx;
}

.refund-amount {
  color: var(--ym-price);
  font-size: 26rpx;
  font-weight: 700;
}

.form-section {
  margin-top: var(--ym-section-gap);
  padding: 28rpx 32rpx;
  background: #fff;
}

.section-title {
  margin-bottom: 14rpx;
  font-size: 29rpx;
  font-weight: 700;
}

.form-row {
  display: flex;
  min-height: 88rpx;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  color: var(--ym-ink-secondary);
  font-size: 26rpx;
}

.static-row {
  border-bottom: 1rpx solid var(--ym-line);
}

.picker-row > view {
  display: flex;
  min-width: 0;
  align-items: center;
  gap: 8rpx;
}

.picker-row {
  cursor: pointer;
}

.form-value {
  overflow: hidden;
  color: var(--ym-ink);
  text-align: right;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.required {
  color: var(--ym-price);
}

.placeholder {
  color: var(--ym-muted);
}

.text-input {
  width: 100%;
  height: 80rpx;
  box-sizing: border-box;
  margin-top: 16rpx;
  padding: 0 20rpx;
  border-radius: 16rpx;
  color: var(--ym-ink);
  background: var(--ym-surface-subtle);
  font-size: 26rpx;
}

.tracking-heading {
  margin-top: 28rpx;
}

.logistics-tip {
  display: block;
  margin-top: 24rpx;
  color: var(--ym-muted);
  font-size: 21rpx;
  line-height: 1.6;
}

.refund-type-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 8rpx;
}

.refund-type-copy text:last-child {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.description-section {
  padding-bottom: 34rpx;
}

.field-heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}

.field-heading text:first-child {
  color: var(--ym-ink-secondary);
  font-size: 26rpx;
  font-weight: 600;
}

.field-heading text:last-child {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.textarea-shell {
  position: relative;
  margin-top: 16rpx;
}

.textarea-shell textarea {
  width: 100%;
  min-height: 220rpx;
  box-sizing: border-box;
  padding: 20rpx 20rpx 48rpx;
  border-radius: 18rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface-subtle);
  font-size: 27rpx;
  line-height: 1.6;
}

.textarea-shell > text {
  position: absolute;
  right: 18rpx;
  bottom: 14rpx;
  color: var(--ym-muted);
  font-size: 21rpx;
}

.evidence-heading {
  margin-top: 30rpx;
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 16rpx;
}

.image-item,
.image-add {
  position: relative;
  height: 150rpx;
  overflow: hidden;
  border-radius: 14rpx;
}

.image-item image {
  width: 100%;
  height: 100%;
  background: var(--ym-surface-subtle);
}

.image-add {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 10rpx;
  box-sizing: border-box;
  color: var(--ym-brand);
  border: 1rpx dashed var(--ym-line-strong);
  background: var(--ym-surface-subtle);
  font-size: 21rpx;
}

.plus-icon {
  position: relative;
  width: 34rpx;
  height: 34rpx;
}

.plus-icon::before,
.plus-icon::after {
  position: absolute;
  top: 16rpx;
  left: 5rpx;
  width: 24rpx;
  height: 2rpx;
  border-radius: 2rpx;
  background: var(--ym-brand);
  content: '';
}

.plus-icon::after {
  transform: rotate(90deg);
}

.image-remove {
  position: absolute;
  top: 5rpx;
  right: 5rpx;
  display: flex;
  width: 38rpx;
  height: 38rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: #fff;
  background: rgba(16, 31, 24, 0.64);
}

.image-uploading {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #fff;
  background: rgba(16, 31, 24, 0.48);
  font-size: 22rpx;
}

.submit-placeholder {
  height: 148rpx;
  height: calc(148rpx + env(safe-area-inset-bottom));
}

.submit-bar {
  position: fixed;
  z-index: 20;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
}

.submit-bar button {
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

.submit-bar button[disabled] {
  color: #fff;
  background: #aebbb4;
}

.sheet-mask {
  position: fixed;
  z-index: 100;
  inset: 0;
  display: flex;
  align-items: flex-end;
  background: rgba(13, 23, 19, 0.42);
}

.reason-sheet {
  width: 100%;
  max-height: 76vh;
  box-sizing: border-box;
  padding: 12rpx 32rpx calc(28rpx + env(safe-area-inset-bottom));
  border-radius: 30rpx 30rpx 0 0;
  background: #fff;
}

.sheet-handle {
  width: 68rpx;
  height: 7rpx;
  margin: 0 auto 18rpx;
  border-radius: 7rpx;
  background: var(--ym-line-strong);
}

.sheet-header {
  display: flex;
  min-height: 72rpx;
  align-items: center;
  justify-content: space-between;
}

.sheet-header > text {
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
}

.sheet-close {
  display: flex;
  width: 56rpx;
  height: 56rpx;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 32rpx;
}

.reason-options {
  max-height: 620rpx;
}

.reason-option {
  display: flex;
  min-height: 86rpx;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid var(--ym-line);
  color: var(--ym-ink-secondary);
  font-size: 26rpx;
}

.reason-option:last-child {
  border-bottom: 0;
}

.reason-option.active {
  color: var(--ym-brand);
  font-weight: 600;
}

button::after {
  border: 0;
}
</style>
