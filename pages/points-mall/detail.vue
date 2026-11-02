<template>
  <view class="page">
    <view v-if="loading" class="page-state">积分商品加载中...</view>
    <view v-else-if="loadError" class="page-state">
      <text>{{ loadError }}</text>
      <button class="retry-btn" @click="loadProduct">重新加载</button>
    </view>
    <template v-else>
      <scroll-view scroll-y class="content-scroll" :show-scrollbar="false">
      <image class="cover" :src="imageUrl(product.mainImage)" mode="aspectFill" />
      <view class="summary-section">
        <view class="tag-row">
          <text class="type-tag">{{ productTypeText(product.productType) }}</text>
          <text class="fulfillment-tag">{{ fulfillmentText(product.fulfillmentType) }}</text>
        </view>
        <text class="name">{{ product.name }}</text>
        <text v-if="product.subtitle" class="subtitle">{{ product.subtitle }}</text>
        <view class="summary-points">
          <text class="summary-points-value">{{ selectedPointsPriceText }}</text>
          <text>积分/件</text>
        </view>
      </view>

      <view class="sku-section">
        <text class="section-title">选择规格</text>
        <view class="sku-list">
          <view
            v-for="sku in skus"
            :key="sku.id"
            class="sku-card"
            :class="{ active: selectedSku?.id === sku.id, disabled: sku.stock <= 0 }"
            @click="selectSku(sku)"
          >
            <image class="sku-image" :src="imageUrl(sku.mainImage || product.mainImage)" mode="aspectFill" />
            <view class="sku-copy">
              <text>{{ sku.name }}</text>
              <text>{{ sku.stock > 0 ? `${sku.pointsPrice} 积分 · 库存 ${sku.stock}` : '已兑完' }}</text>
            </view>
            <view v-if="selectedSku?.id === sku.id" class="sku-check"><AppIcon name="check" tone="white" :size="24" /></view>
          </view>
        </view>
      </view>

      <view class="quantity-section">
        <view>
          <text>兑换数量</text>
          <text>{{ quantityHint }}</text>
        </view>
        <view class="stepper">
          <text :class="{ disabled: !canDecrease }" @click="decrease">−</text>
          <text>{{ quantity }}</text>
          <text :class="{ disabled: !canIncrease }" @click="increase">＋</text>
        </view>
      </view>

      <view class="rules-section">
        <text class="section-title">兑换说明</text>
        <view><text>每人限兑</text><text>{{ limitText }}</text></view>
        <view><text>兑换截止</text><text>{{ product.endTime || '-' }}</text></view>
        <text class="rule-copy">{{ fulfillmentDescription(product.fulfillmentType) }}</text>
      </view>

      <view class="description-section">
        <text class="section-title">商品详情</text>
        <rich-text :nodes="product.detailDesc || '<p>暂无商品详情</p>'" />
      </view>
      <view class="content-bottom-spacer"></view>
      </scroll-view>

      <view class="bottom-bar">
        <view><text class="total-label">合计</text><text class="total-points">{{ totalPoints }} 积分</text></view>
        <button class="exchange-btn" :disabled="exchangeDisabled" @click="openConfirm">立即兑换</button>
      </view>
    </template>
  </view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { fetchPointsMallDetail, fetchPointsMallSkus } from '@/utils/api.js'
import {
  getPointsFulfillmentDescription,
  getPointsFulfillmentText,
  getPointsProductTypeText,
  POINTS_EXCHANGE_MIN_QUANTITY,
  POINTS_FULFILLMENT_TYPE,
  POINTS_UNLIMITED_PER_MEMBER_LIMIT,
} from '@/utils/pointsMall.js'

const product = reactive({})
const skus = ref([])
const selectedSku = ref(null)
const quantity = ref(POINTS_EXCHANGE_MIN_QUANTITY)
const loading = ref(true)
const loadError = ref('')
const productId = ref('')
const totalPoints = computed(() => Number(selectedSku.value?.pointsPrice || 0) * quantity.value)
const selectedPointsPriceText = computed(() => {
  const value = selectedSku.value?.pointsPrice
  return value == null || value === '' ? '--' : String(value)
})
const exchangeLimit = computed(() => {
  if (!selectedSku.value) return POINTS_EXCHANGE_MIN_QUANTITY
  if (Number(product.fulfillmentType) === POINTS_FULFILLMENT_TYPE.AUTO_COUPON) return POINTS_EXCHANGE_MIN_QUANTITY
  const stock = Math.max(Number(selectedSku.value.stock || 0), POINTS_EXCHANGE_MIN_QUANTITY)
  const memberLimit = Number(product.perMemberLimit || 0)
  return memberLimit > POINTS_UNLIMITED_PER_MEMBER_LIMIT ? Math.min(stock, memberLimit) : stock
})
const canDecrease = computed(() => quantity.value > POINTS_EXCHANGE_MIN_QUANTITY)
const canIncrease = computed(() => !!selectedSku.value && quantity.value < exchangeLimit.value)
const exchangeDisabled = computed(() => !selectedSku.value || Number(selectedSku.value.stock || 0) <= 0)
const limitText = computed(() => Number(product.perMemberLimit || 0) > POINTS_UNLIMITED_PER_MEMBER_LIMIT
  ? `${product.perMemberLimit} 件`
  : '不限')
const quantityHint = computed(() => Number(product.fulfillmentType) === POINTS_FULFILLMENT_TYPE.AUTO_COUPON
  ? '优惠券每次限兑 1 张'
  : `本次最多可兑 ${exchangeLimit.value} 件`)

function imageUrl(key) { return key ? getStoragePreviewUrl(key) : '/static/logo.png' }
function productTypeText(value) { return getPointsProductTypeText(value) }
function fulfillmentText(value) { return getPointsFulfillmentText(value) }
function fulfillmentDescription(value) { return getPointsFulfillmentDescription(value) }
function selectSku(sku) { if (sku.stock > 0) { selectedSku.value = sku; quantity.value = POINTS_EXCHANGE_MIN_QUANTITY } }
function decrease() { quantity.value = Math.max(POINTS_EXCHANGE_MIN_QUANTITY, quantity.value - 1) }
function increase() { if (canIncrease.value) quantity.value += POINTS_EXCHANGE_MIN_QUANTITY }
function openConfirm() {
  if (!selectedSku.value) return
  uni.navigateTo({ url: `/pages/points-mall/confirm?spuId=${product.id}&skuId=${selectedSku.value.id}&quantity=${quantity.value}` })
}

async function loadProduct() {
  loading.value = true
  loadError.value = ''
  try {
    const [detail, skuData] = await Promise.all([
      fetchPointsMallDetail(productId.value),
      fetchPointsMallSkus(productId.value),
    ])
    Object.assign(product, detail || {})
    skus.value = skuData || []
    selectedSku.value = skus.value.find((item) => item.stock > 0) || null
  } catch (error) {
    loadError.value = error?.message || '积分商品加载失败，请稍后重试'
  } finally {
    loading.value = false
  }
}

onLoad(({ id }) => {
  productId.value = id || ''
  if (!productId.value) {
    loading.value = false
    loadError.value = '缺少积分商品ID'
    return
  }
  loadProduct()
})
</script>

<style scoped>
.page {
  min-height: 100vh;
  padding-bottom: 164rpx;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.page-state { display: flex; min-height: 60vh; align-items: center; justify-content: center; flex-direction: column; gap: 24rpx; padding: 48rpx; color: var(--ym-muted); font-size: 26rpx; text-align: center; }
.retry-btn { padding: 0 34rpx; color: #fff; background: var(--ym-brand); font-size: 24rpx; }
.retry-btn::after { border: 0; }

.cover {
  width: 100%;
  height: 720rpx;
}

.content-card {
  position: relative;
  margin: var(--ym-section-gap) 0 0;
  padding: 30rpx 32rpx 44rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.title-row {
  display: flex;
  justify-content: space-between;
  gap: 20rpx;
}

.title-row > view {
  min-width: 0;
  flex: 1;
}

.name,
.subtitle {
  display: block;
}

.name {
  color: var(--ym-ink);
  font-size: 38rpx;
  font-weight: 700;
  line-height: 1.35;
}

.subtitle {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.type-tag {
  align-self: flex-start;
  padding: 8rpx 14rpx;
  color: var(--ym-brand);
  border-radius: 8rpx;
  background: var(--ym-brand-soft);
  font-size: 21rpx;
  white-space: nowrap;
}

.section-title {
  display: block;
  margin: 38rpx 0 20rpx;
  color: var(--ym-ink);
  font-size: 29rpx;
  font-weight: 700;
}

.sku-list {
  display: flex;
  flex-direction: column;
  gap: 14rpx;
}

.sku-card {
  display: flex;
  align-items: center;
  gap: 16rpx;
  padding: 14rpx;
  border: 2rpx solid var(--ym-line);
  border-radius: var(--ym-radius-control);
}

.sku-card.active {
  border-color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.sku-card.disabled {
  opacity: 0.45;
}

.sku-image {
  width: 88rpx;
  height: 88rpx;
  border-radius: 12rpx;
}

.sku-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
}

.sku-copy text:last-child {
  color: var(--ym-price);
  font-weight: 700;
}

.sku-stock {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.quantity-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
  padding: 24rpx 0;
  border-top: 1rpx solid var(--ym-line);
}

.stepper {
  display: grid;
  width: 232rpx;
  height: 72rpx;
  grid-template-columns: repeat(3, 1fr);
  overflow: hidden;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: var(--ym-radius-control);
  background: #fff;
}

.stepper text {
  display: flex;
  align-items: center;
  justify-content: center;
  border-right: 1rpx solid var(--ym-line);
  font-size: 27rpx;
}

.stepper text:last-child {
  border: 0;
}

.rules {
  display: flex;
  flex-direction: column;
  gap: 12rpx;
  margin-top: 20rpx;
  padding: 24rpx;
  color: var(--ym-muted);
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface-subtle);
  font-size: 23rpx;
  line-height: 1.55;
}

.rules text:first-child {
  color: var(--ym-ink);
  font-weight: 700;
}

.description {
  color: var(--ym-ink-secondary);
  font-size: 26rpx;
  line-height: 1.75;
}

.bottom-bar {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.97);
}

.total-label {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.total-points {
  display: block;
  color: var(--ym-price);
  font-size: 34rpx;
  font-weight: 700;
}

.exchange-btn {
  width: 260rpx;
  height: 88rpx;
  margin: 0;
  color: #fff;
  border-radius: 20rpx;
  background: var(--ym-brand);
  font-size: 28rpx;
  line-height: 88rpx;
}

.exchange-btn[disabled] {
  background: var(--ym-disabled);
  opacity: 1;
}

/* 积分商品详情按确认原型统一为扁平分区结构。 */
.page {
  height: 100%;
  min-height: 0;
  overflow: hidden;
  padding-bottom: 0;
}

.content-scroll {
  height: 100%;
  box-sizing: border-box;
}

.content-bottom-spacer {
  height: calc(188rpx + env(safe-area-inset-bottom));
}

.cover {
  height: 600rpx;
}

.summary-section,
.sku-section,
.quantity-section,
.rules-section,
.description-section {
  box-sizing: border-box;
  padding: 28rpx 32rpx;
  border-bottom: 16rpx solid var(--ym-paper);
  background: #fff;
}

.tag-row {
  display: flex;
  gap: 12rpx;
}

.type-tag,
.fulfillment-tag {
  display: inline-flex;
  min-height: 40rpx;
  align-items: center;
  box-sizing: border-box;
  padding: 0 12rpx;
  color: var(--ym-muted);
  border: 1rpx solid var(--ym-line-strong);
  border-radius: 8rpx;
  background: var(--ym-surface-subtle);
  font-size: 22rpx;
  font-weight: 600;
}

.fulfillment-tag {
  color: var(--ym-brand);
  border-color: #bcd4c7;
  background: var(--ym-brand-soft);
}

.summary-section .name {
  margin-top: 18rpx;
  font-size: 36rpx;
}

.summary-section .subtitle {
  margin-top: 8rpx;
  font-size: 20rpx;
  line-height: 1.5;
}

.summary-points {
  display: flex;
  align-items: baseline;
  gap: 6rpx;
  margin-top: 18rpx;
  color: var(--ym-price);
}

.summary-points-value {
  color: var(--ym-price);
  font-size: 44rpx;
  font-weight: 700;
}

.summary-points text:last-child {
  font-size: 20rpx;
}

.sku-section .section-title,
.rules-section .section-title,
.description-section .section-title {
  margin: 0 0 20rpx;
  font-size: 26rpx;
}

.sku-list {
  gap: 14rpx;
}

.sku-card {
  display: grid;
  min-height: 116rpx;
  grid-template-columns: 92rpx minmax(0, 1fr) 40rpx;
  gap: 18rpx;
  box-sizing: border-box;
  padding: 12rpx 20rpx;
  border-width: 1rpx;
  background: #fff;
}

.sku-card.disabled {
  background: var(--ym-surface-subtle);
  opacity: .68;
}

.sku-image {
  width: 92rpx;
  height: 92rpx;
}

.sku-copy {
  gap: 10rpx;
  font-size: 22rpx;
}

.sku-copy text:first-child {
  color: var(--ym-ink);
  font-weight: 600;
}

.sku-copy text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
  font-weight: 500;
}

.sku-check {
  display: flex;
  width: 36rpx;
  height: 36rpx;
  align-items: center;
  justify-content: center;
  justify-self: end;
  border-radius: 50%;
  background: var(--ym-brand);
}

.quantity-section {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
}

.quantity-section > view:first-child {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
}

.quantity-section > view:first-child text:first-child {
  color: var(--ym-ink);
  font-size: 24rpx;
  font-weight: 600;
}

.quantity-section > view:first-child text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.stepper text.disabled {
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
}

.rules-section > view {
  display: flex;
  justify-content: space-between;
  gap: 24rpx;
  padding: 12rpx 0;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.rules-section > view text:last-child {
  color: var(--ym-ink-secondary);
  text-align: right;
}

.rule-copy {
  display: block;
  margin-top: 14rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
  line-height: 1.6;
}

.description-section {
  border-bottom: 0;
  color: var(--ym-ink-secondary);
  font-size: 20rpx;
  line-height: 1.75;
}

.bottom-bar {
  padding: 18rpx 24rpx calc(18rpx + env(safe-area-inset-bottom));
}

.exchange-btn {
  width: 300rpx;
  height: 84rpx;
  border-radius: 16rpx;
  line-height: 84rpx;
}
</style>
