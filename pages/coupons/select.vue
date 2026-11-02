<template>
  <view class="page">
    <view class="order-context">
      <view>
        <AppIcon name="store" tone="brand" :size="34" />
        <text>{{ currentShopName }}</text>
      </view>
      <text>{{ loading ? '正在加载' : `${availableCoupons.length} 张可用` }}</text>
    </view>

    <view class="coupon-content">
      <view class="none-option" :class="{ active: !selectedCouponId }" @click="selectNone">
        <view>
          <text>不使用优惠券</text>
          <text>按当前订单金额结算</text>
        </view>
        <view class="select-radio">
          <AppIcon v-if="!selectedCouponId" name="check" tone="white" :size="24" />
        </view>
      </view>

      <view v-if="loading" class="page-state">优惠券加载中...</view>
      <EmptyState
        v-else-if="loadError"
        icon="ticket"
        title="优惠券加载失败"
        :description="loadError"
        :action-text="previewItems.length ? '重新加载' : ''"
        compact
        @action="fetchAvailableCoupons"
      />
      <EmptyState
        v-else-if="availableCoupons.length === 0"
        icon="ticket"
        title="暂无可用优惠券"
        description="当前订单没有满足使用条件的优惠券"
        compact
      />

      <view v-else class="coupon-list">
        <view
          v-for="coupon in availableCoupons"
          :key="coupon.id"
          class="coupon-card"
          :class="{ active: selectedCouponId === String(coupon.id) }"
          @click="selectCoupon(coupon)"
        >
          <view class="coupon-value">
            <text>{{ formatCouponValue(coupon) }}</text>
            <text>{{ formatCouponCondition(coupon) }}</text>
          </view>
          <view class="coupon-copy">
            <text class="coupon-name">{{ coupon.name }}</text>
            <view class="coupon-meta">
              <text class="coupon-range">{{ couponRangeText(coupon.useRange) }}</text>
              <text class="coupon-shop">{{ coupon.shopName || currentShopName }}</text>
            </view>
            <text class="coupon-time">{{ formatDate(coupon.endTime) }} 到期</text>
          </view>
          <view class="select-radio">
            <AppIcon v-if="selectedCouponId === String(coupon.id)" name="check" tone="white" :size="24" />
          </view>
        </view>
      </view>
    </view>

    <view class="bottom-action">
      <button @click="confirmSelection">{{ selectedCouponId ? '确认使用' : '不使用优惠券' }}</button>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onUnload } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import { BASE_API } from '@/utils/config.js'
import { getToken } from '@/utils/auth.js'

const availableCoupons = ref([])
const selectedCouponId = ref('')
const currentShopName = ref('当前订单店铺')
const loading = ref(true)
const loadError = ref('')
const previewItems = ref([])
const previewScene = ref('')

function request(options) {
  return new Promise((resolve, reject) => {
    uni.request({ ...options, success: resolve, fail: reject })
  })
}

function buildRequestItems(items) {
  return (Array.isArray(items) ? items : [])
    .map((item) => ({
      skuId: String(item.skuId),
      quantity: Number(item.quantity)
    }))
    .filter((item) => item.skuId && Number.isFinite(item.quantity) && item.quantity > 0)
}

async function fetchAvailableCoupons() {
  if (previewItems.value.length === 0) {
    loading.value = false
    loadError.value = '订单商品信息缺失'
    return
  }

  loading.value = true
  loadError.value = ''
  try {
    const res = await request({
      url: `${BASE_API}/app/coupon/${previewScene.value === 'groupBuy' ? 'availableGroupBuyList' : 'availableList'}`,
      method: 'POST',
      header: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getToken()}`
      },
      data: { items: previewItems.value }
    })
    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '优惠券加载失败')
    }

    availableCoupons.value = (res.data.data || []).map((coupon) => ({
      ...coupon,
      id: String(coupon.id)
    }))
    if (availableCoupons.value.length && availableCoupons.value[0].shopName) {
      currentShopName.value = availableCoupons.value[0].shopName
    }
    if (selectedCouponId.value
        && !availableCoupons.value.some((coupon) => String(coupon.id) === selectedCouponId.value)) {
      selectedCouponId.value = ''
    }
  } catch (error) {
    loadError.value = error?.message || '网络错误，请稍后重试'
  } finally {
    loading.value = false
  }
}

function selectNone() {
  selectedCouponId.value = ''
}

function selectCoupon(coupon) {
  selectedCouponId.value = String(coupon.id)
}

function confirmSelection() {
  const coupon = availableCoupons.value.find((item) => String(item.id) === selectedCouponId.value)
  if (coupon) {
    uni.setStorageSync('selectedCoupon', coupon)
    uni.removeStorageSync('couponSelectionCleared')
  } else {
    uni.removeStorageSync('selectedCoupon')
    uni.setStorageSync('couponSelectionCleared', true)
  }
  uni.navigateBack()
}

function formatAmount(value) {
  const amount = Number(value || 0)
  return Number.isFinite(amount) ? amount.toFixed(2).replace(/\.00$/, '') : '0'
}

function formatCouponValue(coupon) {
  if (String(coupon.type) === '2' && coupon.discount != null) {
    return `${(Number(coupon.discount) * 10).toFixed(1).replace(/\.0$/, '')}折`
  }
  return `¥${formatAmount(coupon.amount)}`
}

function formatCouponCondition(coupon) {
  return Number(coupon.minAmount || 0) > 0 ? `满 ¥${formatAmount(coupon.minAmount)} 可用` : '无门槛'
}

function couponRangeText(useRange) {
  if (String(useRange) === '2') return '指定商品'
  if (String(useRange) === '3') return '指定分类'
  return '店铺通用'
}

function formatDate(value) {
  if (!value) return '--'
  const text = String(value).replace('T', ' ')
  return text.length >= 10 ? text.slice(0, 10) : text
}

onLoad(() => {
  previewItems.value = buildRequestItems(uni.getStorageSync('couponPreviewItems'))
  previewScene.value = uni.getStorageSync('couponPreviewScene') || ''
  currentShopName.value = uni.getStorageSync('couponCurrentShopName') || '当前订单店铺'
  const currentCoupon = uni.getStorageSync('couponCurrentSelection')
  selectedCouponId.value = currentCoupon && currentCoupon.id != null ? String(currentCoupon.id) : ''
  fetchAvailableCoupons()
})

onUnload(() => {
  uni.removeStorageSync('couponPreviewItems')
  uni.removeStorageSync('couponPreviewScene')
  uni.removeStorageSync('couponCurrentShopName')
  uni.removeStorageSync('couponCurrentSelection')
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  box-sizing: border-box;
  padding-bottom: 0;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.order-context {
  display: flex;
  min-height: 96rpx;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  padding: 0 32rpx;
  border-bottom: 16rpx solid var(--ym-paper);
  background: var(--ym-surface);
}

.order-context > view { display: flex; min-width: 0; align-items: center; gap: 16rpx; }
.order-context > view text { overflow: hidden; font-size: 25rpx; font-weight: 600; text-overflow: ellipsis; white-space: nowrap; }
.order-context > text { flex: 0 0 auto; color: var(--ym-muted); font-size: 20rpx; }
.coupon-content { padding: 20rpx 24rpx calc(164rpx + env(safe-area-inset-bottom)); }

.none-option {
  display: flex;
  min-height: 116rpx;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  padding: 20rpx 28rpx;
  border: 1rpx solid var(--ym-line);
  border-radius: var(--ym-radius-card);
  background: var(--ym-surface);
}

.none-option > view:first-child { display: flex; flex-direction: column; gap: 10rpx; }
.none-option > view:first-child text:first-child { font-size: 26rpx; font-weight: 700; }
.none-option > view:first-child text:last-child { color: var(--ym-muted); font-size: 20rpx; }
.none-option.active { border-color: var(--ym-brand); background: #fbfdfb; }
.coupon-list { display: flex; flex-direction: column; gap: 16rpx; margin-top: 16rpx; }

.coupon-card {
  display: grid;
  min-height: 192rpx;
  grid-template-columns: 172rpx minmax(0, 1fr) 40rpx;
  align-items: center;
  gap: 24rpx;
  box-sizing: border-box;
  padding: 26rpx 28rpx 26rpx 20rpx;
  border: 1rpx solid var(--ym-line);
  border-left: 8rpx solid var(--ym-price);
  border-radius: var(--ym-radius-card);
  background: var(--ym-surface);
}

.coupon-card.active { border-color: var(--ym-brand); border-left-color: var(--ym-price); background: #fbfdfb; }
.coupon-value { display: flex; height: 100%; min-width: 0; align-items: flex-start; justify-content: center; flex-direction: column; gap: 14rpx; padding-right: 20rpx; border-right: 1rpx dashed var(--ym-line); }
.coupon-value text:first-child { color: var(--ym-price); font-size: 42rpx; font-weight: 700; }
.coupon-value text:last-child { color: var(--ym-muted); font-size: 20rpx; white-space: nowrap; }
.coupon-copy { display: flex; min-width: 0; flex-direction: column; gap: 14rpx; }
.coupon-name { overflow: hidden; font-size: 26rpx; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.coupon-meta { display: flex; min-width: 0; align-items: center; gap: 14rpx; }
.coupon-range { flex: 0 0 auto; padding: 6rpx 12rpx; color: var(--ym-brand); border-radius: 10rpx; background: var(--ym-brand-soft); font-size: 20rpx; }
.coupon-shop { overflow: hidden; color: var(--ym-muted); font-size: 20rpx; text-overflow: ellipsis; white-space: nowrap; }
.coupon-time { color: var(--ym-muted); font-size: 20rpx; }

.select-radio {
  display: flex;
  width: 40rpx;
  height: 40rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  border: 1rpx solid var(--ym-line);
  border-radius: 50%;
  background: #fff;
}

.active > .select-radio { border-color: var(--ym-brand); background: var(--ym-brand); }
.page-state { padding: 96rpx 0; color: var(--ym-muted); font-size: 26rpx; text-align: center; }

.bottom-action {
  position: fixed;
  z-index: 30;
  right: 0;
  bottom: 0;
  left: 0;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, .98);
}

.bottom-action button {
  width: 100%;
  height: 88rpx;
  margin: 0;
  padding: 0;
  color: #fff;
  border: 0;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  font-size: 25rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.bottom-action button::after { border: 0; }
</style>
