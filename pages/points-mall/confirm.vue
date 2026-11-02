<template>
  <view class="page">
    <view v-if="loading" class="page-state">兑换信息加载中...</view>
    <view v-else-if="loadError" class="page-state">
      <text>{{ loadError }}</text>
      <button class="retry-btn" @click="loadConfirmData">重新加载</button>
    </view>
    <template v-else>
    <view v-if="product.fulfillmentType === POINTS_FULFILLMENT_TYPE.LOGISTICS" class="address-card" @click="chooseAddress">
      <view class="address-icon"><AppIcon name="location" tone="brand" :size="36" /></view>
      <view class="address-copy">
        <template v-if="address.id">
          <view class="address-head"><text>{{ address.name }}</text><text>{{ address.contact }}</text></view>
          <text class="address-detail">{{ address.fullAddress }}</text>
        </template>
        <text v-else class="address-empty">请选择收货地址</text>
      </view>
      <AppIcon class="arrow" name="chevron" tone="muted" :size="40" />
    </view>

    <view class="order-card">
      <image class="image" :src="imageUrl(sku.mainImage || product.mainImage)" mode="aspectFill" />
      <view class="product-copy">
        <text class="name">{{ product.name }}</text>
        <text class="sku">{{ sku.name }}</text>
        <view class="product-price-row">
          <text class="points">{{ sku.pointsPrice }} 积分</text>
          <text class="quantity">×{{ quantity }}</text>
        </view>
      </view>
    </view>

    <view class="summary-card">
      <view><text>履约方式</text><text>{{ fulfillmentText(product.fulfillmentType) }}</text></view>
      <view><text>当前积分</text><text>{{ balance }}</text></view>
      <view><text>兑换积分</text><text class="points-cost">{{ totalPoints }}</text></view>
      <view class="remaining"><text>兑换后剩余</text><text>{{ remainingPointsText }}</text></view>
    </view>

    <view class="notice">
      <text>兑换须知</text>
      <text>积分兑换成功后将生成独立的积分订单。</text>
      <text v-if="product.fulfillmentType === POINTS_FULFILLMENT_TYPE.AUTO_COUPON">优惠券会自动发放，兑换成功后不可取消。</text>
      <text v-else>订单处于待履约状态时可以取消，积分和库存会自动退回。</text>
    </view>

    <view class="bottom-bar">
      <button :loading="submitting" :disabled="submitting || balance < totalPoints" @click="submitExchange">
        {{ balance < totalPoints ? '积分不足' : '确认兑换' }}
      </button>
    </view>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { exchangePointsProduct, fetchPointsMallDetail, fetchPointsMallSkus, fetchPointsOverview, queryAddressList } from '@/utils/api.js'
import {
  getPointsFulfillmentText,
  POINTS_EXCHANGE_MIN_QUANTITY,
  POINTS_FULFILLMENT_TYPE,
} from '@/utils/pointsMall.js'

const product = reactive({})
const sku = reactive({})
const address = reactive({})
const quantity = ref(POINTS_EXCHANGE_MIN_QUANTITY)
const balance = ref(0)
const submitting = ref(false)
const requestNo = ref('')
const loading = ref(true)
const loadError = ref('')
const routeSpuId = ref('')
const routeSkuId = ref('')
const totalPoints = computed(() => Number(sku.pointsPrice || 0) * quantity.value)
const remainingPointsText = computed(() => {
  const remaining = balance.value - totalPoints.value
  return remaining < 0 ? '积分不足' : remaining
})

function imageUrl(key) { return key ? getStoragePreviewUrl(key) : '/static/logo.png' }
function fulfillmentText(value) { return getPointsFulfillmentText(value) }
function chooseAddress() { uni.navigateTo({ url: '/pages/address/list?fromOrder=true' }) }

async function loadDefaultAddress() {
  if (product.fulfillmentType !== POINTS_FULFILLMENT_TYPE.LOGISTICS || address.id) return
  const list = await queryAddressList()
  const selected = (list || []).find((item) => item.isDefault) || (list || [])[0]
  if (selected) Object.assign(address, selected)
}

async function submitExchange() {
  if (product.fulfillmentType === POINTS_FULFILLMENT_TYPE.LOGISTICS && !address.id) { uni.showToast({ title: '请选择收货地址', icon: 'none' }); return }
  submitting.value = true
  try {
    const order = await exchangePointsProduct({
      skuId: sku.id,
      quantity: quantity.value,
      addressId: address.id || null,
      requestNo: requestNo.value,
    })
    uni.showToast({ title: '兑换成功', icon: 'success' })
    setTimeout(() => uni.redirectTo({ url: `/pages/points-mall/order-detail?id=${order.id}` }), 700)
  } catch (error) { uni.showToast({ title: error.message || '兑换失败', icon: 'none' }) }
  finally { submitting.value = false }
}

async function loadConfirmData() {
  loading.value = true
  loadError.value = ''
  try {
    const [detail, skuList, overview] = await Promise.all([
      fetchPointsMallDetail(routeSpuId.value), fetchPointsMallSkus(routeSpuId.value), fetchPointsOverview(),
    ])
    Object.assign(product, detail || {})
    const target = (skuList || []).find((item) => String(item.id) === String(routeSkuId.value))
    if (!target) throw new Error('积分商品规格已失效')
    Object.assign(sku, target)
    balance.value = Number(overview?.balance || 0)
    await loadDefaultAddress()
  } catch (error) {
    loadError.value = error?.message || '兑换信息加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

onLoad(({ spuId, skuId, quantity: count }) => {
  requestNo.value = `PX${Date.now()}${Math.random().toString(36).slice(2, 8)}`
  routeSpuId.value = spuId || ''
  routeSkuId.value = skuId || ''
  quantity.value = Math.max(POINTS_EXCHANGE_MIN_QUANTITY, Number(count || POINTS_EXCHANGE_MIN_QUANTITY))
  if (!routeSpuId.value || !routeSkuId.value) {
    loading.value = false
    loadError.value = '缺少积分商品兑换参数'
    return
  }
  loadConfirmData()
})

onShow(() => {
  const selected = uni.getStorageSync('selectedAddress')
  if (selected?.id) {
    Object.assign(address, { id: selected.id, name: selected.name, contact: selected.phone, fullAddress: selected.address })
    uni.removeStorageSync('selectedAddress')
  }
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

.address-card,
.order-card,
.summary-card,
.notice {
  margin-bottom: var(--ym-section-gap);
  padding: 28rpx 32rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.address-card {
  display: grid;
  grid-template-columns: 68rpx minmax(0, 1fr) 40rpx;
  align-items: center;
  gap: 18rpx;
}

.address-icon {
  display: flex;
  width: 68rpx;
  height: 68rpx;
  align-items: center;
  justify-content: center;
  border-radius: 18rpx;
  background: var(--ym-brand-soft);
}

.address-copy {
  min-width: 0;
}

.address-head {
  display: flex;
  gap: 22rpx;
  color: var(--ym-ink);
  font-size: 22rpx;
  font-weight: 700;
}

.address-detail {
  display: block;
  margin-top: 12rpx;
  padding-right: 0;
  color: var(--ym-muted);
  font-size: 20rpx;
  line-height: 1.55;
}

.address-empty {
  color: var(--ym-brand);
  font-weight: 700;
}

.arrow {
  justify-self: end;
  color: var(--ym-muted);
}

.order-card {
  display: flex;
  gap: 22rpx;
}

.image {
  width: 172rpx;
  height: 172rpx;
  flex: 0 0 172rpx;
  border-radius: var(--ym-radius-control);
}

.product-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
}

.name {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.sku {
  margin-top: 12rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.points {
  color: var(--ym-price);
  font-size: 42rpx;
  font-weight: 700;
}

.product-price-row {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 20rpx;
  margin-top: auto;
}

.quantity {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.summary-card view {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14rpx 0;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.summary-card view text:last-child {
  color: var(--ym-ink-secondary);
}

.summary-card .remaining {
  margin-top: 12rpx;
  padding-top: 24rpx;
  padding-bottom: 0;
  color: var(--ym-ink);
  border-top: 1rpx solid var(--ym-line);
  font-size: 20rpx;
  font-weight: 400;
}

.summary-card .remaining text:first-child {
  color: var(--ym-ink);
  font-size: 20rpx;
  font-weight: 400;
}

.points-cost,
.summary-card .remaining text:last-child {
  color: var(--ym-price) !important;
}

.summary-card .remaining text:last-child {
  font-size: 42rpx;
  font-weight: 700;
}

.notice {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
  line-height: 1.55;
}

.notice text:first-child {
  color: var(--ym-ink);
  font-size: 24rpx;
  font-weight: 700;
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
  margin: 0;
  color: #fff;
  border-radius: 20rpx;
  background: var(--ym-brand);
  font-size: 28rpx;
  line-height: 88rpx;
}

.bottom-bar button[disabled] {
  background: var(--ym-disabled);
  opacity: 1;
}
</style>
