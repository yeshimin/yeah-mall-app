<template>
	<view class="order-confirm" :class="{ 'is-state': loading || loadError, 'has-submit': !loading && !loadError && groupedOrderGoods.length > 0 }">
		<view v-if="loading" class="confirm-page-state">订单信息加载中...</view>
		<EmptyState
			v-else-if="loadError"
			icon="close"
			tone="danger"
			title="订单信息加载失败"
			:description="loadError"
			:action-text="requestItems.length ? '重新加载' : ''"
			fill
			@action="retryOrderPreview"
		/>
		<template v-else>
			<view class="confirm-content">
				<!-- 收货地址 -->
				<view class="address-panel" @click="selectAddress">
					<view class="address-icon">
						<AppIcon name="location" tone="brand" :size="40" />
					</view>
					<view v-if="selectedAddress" class="address-info">
						<view class="address-person">
							<text class="name">{{ selectedAddress.name }}</text>
							<text class="phone">{{ selectedAddress.phone }}</text>
						</view>
						<text class="address-full">{{ selectedAddress.address }}</text>
					</view>
					<view v-else class="address-info no-address">
						<text>{{ addressLoading ? '正在获取默认地址' : '请选择收货地址' }}</text>
						<text>用于配送订单商品</text>
					</view>
					<AppIcon name="chevron" tone="muted" :size="34" />
				</view>

				<!-- 商品列表（按店铺分组） -->
				<view class="goods-section" v-for="(shop, shopIndex) in groupedOrderGoods" :key="shop.shopId || shopIndex">
					<view class="shop-header">
						<AppIcon name="store" tone="brand" :size="34" />
						<text class="shop-name">{{ shop.shopName }}</text>
					</view>
					<view class="goods-item" v-for="(item, itemIndex) in shop.items" :key="item.id || itemIndex">
						<image class="goods-image" :src="item.image || '/static/logo.png'" mode="aspectFill"></image>
						<view class="goods-info">
							<text class="goods-name">{{ item.name }}</text>
							<text class="goods-spec">{{ item.spec || '默认规格' }}</text>
							<text v-if="item.insufficient" class="goods-stock-warning">库存不足，请刷新后重试</text>
							<view class="goods-price-quantity">
								<text class="goods-price">¥{{ item.price }}</text>
								<text class="goods-quantity">×{{ item.quantity }}</text>
							</view>
						</view>
					</view>
					<view class="order-remark">
						<text>订单备注</text>
						<input
							:value="getBuyerRemark(shop.shopId)"
							maxlength="255"
							confirm-type="done"
							placeholder="选填，请先和商家协商一致"
							@input="updateBuyerRemark(shop.shopId, $event)"
						/>
					</view>
				</view>

				<EmptyState
					v-if="groupedOrderGoods.length === 0"
					icon="box"
					title="暂无商品信息"
					description="请返回商品页重新选择"
					compact
				/>

				<!-- 优惠与配送 -->
				<view v-if="groupedOrderGoods.length" class="confirm-options">
					<view class="option-row coupon-item" :class="{ disabled: !couponSelectionAvailable }" @click="selectCoupon">
						<text>优惠券</text>
						<view class="coupon-info">
							<text v-if="!couponSelectionAvailable" class="coupon-unavailable">跨店订单暂不支持优惠券</text>
							<template v-else>
								<text v-if="selectedCoupon" class="selected-coupon-name">{{ selectedCoupon.name }}</text>
								<text :class="selectedCoupon ? 'coupon-discount-value' : 'select-coupon'">
									{{ selectedCoupon ? `-¥${couponAmount}` : '选择优惠券' }}
								</text>
								<AppIcon name="chevron" tone="muted" :size="30" />
							</template>
						</view>
					</view>
					<view class="option-row">
						<text>配送方式</text>
						<text class="delivery-value">{{ Number(shippingFee) > 0 ? `普通快递 · ¥${shippingFee}` : '普通快递 · 免运费' }}</text>
					</view>
				</view>

				<view v-if="groupedOrderGoods.length" class="payment-section">
					<text class="payment-title">支付方式</text>
					<text v-if="paymentConfigLoading" class="payment-config-status">正在加载支付配置...</text>
					<template v-else-if="paymentConfigError">
						<text class="payment-config-status">{{ paymentConfigError }}</text>
						<button class="payment-config-retry" @click="loadPaymentConfig">重新加载</button>
					</template>
					<template v-else-if="isH5Client && !h5PaymentEnabled && !mockPaymentEnabled">
						<text class="payment-config-status">当前暂无可用的支付方式</text>
					</template>
					<template v-else>
						<view
							v-if="!isH5Client"
							class="payment-option"
							:class="{ selected: selectedPaymentMethod === 'JSAPI' }"
							@click="selectPaymentMethod('JSAPI')"
						>
							<view class="payment-option-copy">
								<text class="payment-option-name">微信支付</text>
								<text class="payment-option-description">使用当前客户端微信身份完成付款</text>
							</view>
							<view class="payment-check" :class="{ selected: selectedPaymentMethod === 'JSAPI' }">
								<AppIcon v-if="selectedPaymentMethod === 'JSAPI'" name="check" tone="white" :size="24" />
							</view>
						</view>
						<view
							v-if="h5PaymentEnabled"
							class="payment-option"
							:class="{ selected: selectedPaymentMethod === 'WX_H5' }"
							@click="selectPaymentMethod('WX_H5')"
						>
							<view class="payment-option-copy">
								<text class="payment-option-name">微信 H5 支付</text>
								<text class="payment-option-description">跳转微信安全支付页面完成付款</text>
							</view>
							<view class="payment-check" :class="{ selected: selectedPaymentMethod === 'WX_H5' }">
								<AppIcon v-if="selectedPaymentMethod === 'WX_H5'" name="check" tone="white" :size="24" />
							</view>
						</view>
						<view
							v-if="mockPaymentEnabled"
							class="payment-option"
							:class="{ selected: selectedPaymentMethod === 'MOCK' }"
							@click="selectPaymentMethod('MOCK')"
						>
							<view class="payment-option-copy">
								<text class="payment-option-name">模拟支付</text>
								<text class="payment-option-description">仅用于测试，由后端模拟支付，实付 0.01 元</text>
							</view>
							<view class="payment-check" :class="{ selected: selectedPaymentMethod === 'MOCK' }">
								<AppIcon v-if="selectedPaymentMethod === 'MOCK'" name="check" tone="white" :size="24" />
							</view>
						</view>
					</template>
					<view v-if="selectedPaymentMethod === 'MOCK'" class="mock-pay-notice">
						<text class="mock-pay-title">已选择模拟支付</text>
						<text>点击提交后由后端模拟支付，不会调用微信支付，也不会真实扣款。</text>
					</view>
				</view>

				<!-- 金额汇总 -->
				<view v-if="groupedOrderGoods.length" class="price-summary">
					<view class="amount-item"><text>商品金额</text><text>¥{{ goodsTotal }}</text></view>
					<view class="amount-item"><text>运费</text><text>¥{{ shippingFee }}</text></view>
					<view class="amount-item"><text>优惠金额</text><text class="discount-amount">-¥{{ couponAmount }}</text></view>
					<view class="total-amount"><text>应付金额</text><text class="total-price">¥{{ totalAmount }}</text></view>
				</view>
			</view>
		
		<!-- 底部操作栏 -->
		<view v-if="groupedOrderGoods.length" class="bottom-bar">
			<view class="total-info">
				<text class="total-label">共 {{ totalQuantity }} 件</text>
				<text class="total-price">¥{{ totalAmount }}</text>
			</view>
			<button class="submit-btn" :loading="submitting" :disabled="submitting || !canSubmitPayment" @click="payOrder">{{ selectedPaymentMethod === 'MOCK' ? '模拟支付（¥0.01）' : '提交订单' }}</button>
		</view>
		</template>
	</view>
</template>

<script setup>
import { computed, getCurrentInstance, ref } from 'vue'
import { onLoad, onShow, onUnload } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import { createIdempotencyKey, mockPayOrder, fetchMockPayConfig, fetchOrderPreview, queryAddressList, submitOrder } from '../../utils/api.js'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { authRequest } from '@/utils/auth.js'

const instance = getCurrentInstance()

const selectedAddress = ref(null)
const addressLoading = ref(false)
const groupedOrderGoods = ref([])
const goodsTotal = ref('0.00')
const shippingFee = ref('0.00')
const loading = ref(true)
const loadError = ref('')
const requestItems = ref([])
const orderSource = ref(1)
const scene = ref('')
const groupId = ref('')
const groupJoinMode = ref('create')
const selectedCoupon = ref(null)
const couponId = ref(null)
const buyerRemarks = ref({})
const submitting = ref(false)
const h5SubmitHeaders = {}

// #ifdef H5
h5SubmitHeaders['X-Payment-Client'] = 'h5'
// #endif

const isH5Client = Boolean(h5SubmitHeaders['X-Payment-Client'])
const selectedPaymentMethod = ref(isH5Client ? 'WX_H5' : 'JSAPI')
const h5PaymentEnabled = ref(false)
const mockPaymentEnabled = ref(false)
const paymentConfigLoading = ref(false)
const paymentConfigError = ref('')

const stockValid = computed(() => groupedOrderGoods.value
  .flatMap((shop) => shop.items)
  .every((item) => item.stock == null || Number(item.stock) >= Number(item.quantity || 0)))

const canSubmitPayment = computed(() => {
  if (!stockValid.value) return false
  if (paymentConfigLoading.value || paymentConfigError.value) return false
  if (selectedPaymentMethod.value === 'WX_H5') return h5PaymentEnabled.value
  if (selectedPaymentMethod.value === 'MOCK') return mockPaymentEnabled.value
  return selectedPaymentMethod.value === 'JSAPI' && !isH5Client
})

let seckillPollTimer = null

function roundAmount(value) {
  return Number(Number(value || 0).toFixed(2))
}

const couponAmount = computed(() => {
  const couponData = selectedCoupon.value
  const selectedShopId = couponData?.shopId
  const couponShop = selectedShopId == null
    ? groupedOrderGoods.value[0]
    : groupedOrderGoods.value.find((shop) => String(shop.shopId) === String(selectedShopId))
  const scopeAmount = couponShop
    ? couponShop.items.reduce((total, item) => total + Number(item.price || 0) * Number(item.quantity || 0), 0)
    : 0

  if (!couponData || scopeAmount <= 0) {
    return '0.00'
  }

  const couponType = String(couponData.type || '')
  if (couponType === '2') {
    const discount = Number(couponData.discount || 1)
    const discountedScopeAmount = roundAmount(scopeAmount * discount)
    const reducedAmount = Math.max(0, roundAmount(scopeAmount - discountedScopeAmount))
    return reducedAmount.toFixed(2)
  }

  const reducedAmount = Math.min(scopeAmount, Math.max(0, roundAmount(couponData.amount || 0)))
  return reducedAmount.toFixed(2)
})

const totalAmount = computed(() => {
  return Math.max(0, Number(goodsTotal.value) + Number(shippingFee.value) - Number(couponAmount.value)).toFixed(2)
})

const totalQuantity = computed(() => groupedOrderGoods.value
  .flatMap((shop) => shop.items)
  .reduce((total, item) => total + Number(item.quantity || 0), 0))

const couponSelectionAvailable = computed(() => groupedOrderGoods.value.length === 1)

function remarkKey(shopId) {
  return String(shopId || '')
}

function getBuyerRemark(shopId) {
  return buyerRemarks.value[remarkKey(shopId)] || ''
}

function updateBuyerRemark(shopId, event) {
  buyerRemarks.value = {
    ...buyerRemarks.value,
    [remarkKey(shopId)]: String(event?.detail?.value || '').slice(0, 255)
  }
}

function getCouponIdForShop(shopId, shopIndex) {
  if (!selectedCoupon.value || !couponId.value) {
    return null
  }
  if (selectedCoupon.value.shopId == null) {
    return shopIndex === 0 ? couponId.value : null
  }
  return String(selectedCoupon.value.shopId) === String(shopId) ? couponId.value : null
}

function clearSeckillPollTimer() {
  if (!seckillPollTimer) {
    return
  }

  clearTimeout(seckillPollTimer)
  seckillPollTimer = null
}

async function loadPaymentConfig() {
  paymentConfigLoading.value = true
  paymentConfigError.value = ''
  try {
    const config = await fetchMockPayConfig()
    h5PaymentEnabled.value = Boolean(config?.h5Payment)
    mockPaymentEnabled.value = Boolean(config?.mockPayment)
    if (selectedPaymentMethod.value === 'WX_H5' && !h5PaymentEnabled.value) {
      selectedPaymentMethod.value = ''
    }
  } catch (error) {
    h5PaymentEnabled.value = false
    mockPaymentEnabled.value = false
    selectedPaymentMethod.value = ''
    paymentConfigError.value = error?.message || '支付配置加载失败，请重试'
  } finally {
    paymentConfigLoading.value = false
  }
}

function selectPaymentMethod(method) {
  if (submitting.value) return
  if (method === 'WX_H5' && !h5PaymentEnabled.value) return
  if (method === 'MOCK' && !mockPaymentEnabled.value) return
  selectedPaymentMethod.value = method
}

function createAuthHeader(extraHeaders = {}) {
  return { 'Content-Type': 'application/json', ...extraHeaders }
}

function request(options) {
  return new Promise((resolve, reject) => {
    // 与 utils/api.js 共用 authRequest 的鉴失败处理，避免重复登录页。
    authRequest(options, resolve, (error) => {
      reject(new Error(error?.data?.code === 401 || error?.statusCode === 401 ? 'AUTH_401' : (error?.errMsg || '网络错误')))
    })
  })
}

function buildGroupedGoods(data = []) {
  return data.map((shop) => ({
    shopId: shop.shopId,
    shopName: shop.shopName,
    freightAmount: Number(shop.freightAmount || 0),
    items: (shop.items || []).map((item) => ({
      id: item.skuId,
      name: item.spuName || item.skuName,
      spec: item.specs && item.specs.length > 0
        ? item.specs.map((spec) => `${spec.specName}:${spec.optName}`).join(';')
        : item.skuName || '',
      price: item.price,
      quantity: item.quantity,
      stock: item.stock != null ? Number(item.stock) : null,
      insufficient: item.stock != null && Number(item.stock) < Number(item.quantity || 0),
      image: getStoragePreviewUrl(item.spuMainImage || item.mainImage)
    }))
  }))
}

function calculateTotalPrice() {
  return groupedOrderGoods.value
    .flatMap((shop) => shop.items)
    .reduce((total, item) => total + item.price * item.quantity, 0)
    .toFixed(2)
}

function processOrderPreviewData(data) {
  groupedOrderGoods.value = buildGroupedGoods(data)
  goodsTotal.value = calculateTotalPrice()
  shippingFee.value = groupedOrderGoods.value
    .reduce((total, shop) => total + Number(shop.freightAmount || 0), 0)
    .toFixed(2)
  loadError.value = ''
  loading.value = false
  uni.hideLoading()
}

async function refreshOrderData() {
  if (!requestItems.value || requestItems.value.length === 0) {
    uni.showToast({
      title: '没有商品数据',
      icon: 'none'
    })
    return
  }

  uni.showToast({
    title: '正在刷新数据...',
    icon: 'loading',
    duration: 500
  })

  await fetchOrderPreviewData(requestItems.value)
}

async function fetchOrderPreviewData(items) {
  loading.value = true
  loadError.value = ''
  uni.showLoading({
    title: '加载中...'
  })

  if (scene.value === 'seckill' || scene.value === 'groupBuy') {
    try {
      const res = await request({
        url: `${BASE_API}/app/order/${scene.value === 'seckill' ? 'previewForSeckill' : 'previewForGroupBuy'}`,
        method: 'POST',
        header: createAuthHeader(),
        data: {
          items,
          ...(selectedAddress.value?.id ? { addressId: selectedAddress.value.id } : {})
        }
      })

      if (res.statusCode === 200 && res.data.code === 0) {
        processOrderPreviewData(res.data.data)
        return
      }

      console.error('获取活动订单预览失败:', res.data && res.data.message)
      loadError.value = (res.data && res.data.message) || '订单信息加载失败，请稍后重试'
      uni.showToast({
        title: '获取订单信息失败，请重试',
        icon: 'none'
      })
    } catch (error) {
      console.error('请求活动订单预览失败:', error)
      loadError.value = error?.message || '网络错误，请稍后重试'
      uni.showToast({
        title: '网络错误，请稍后重试',
        icon: 'none'
      })
    } finally {
      loading.value = false
      uni.hideLoading()
    }
    return
  }

  try {
    const data = await fetchOrderPreview(items, selectedAddress.value?.id)
    processOrderPreviewData(data)
  } catch (error) {
    console.error('获取订单预览数据失败:', error)
    loadError.value = error?.message || '订单信息加载失败，请稍后重试'
    uni.showToast({
      title: '获取订单预览数据失败',
      icon: 'none'
    })
  } finally {
    loading.value = false
    uni.hideLoading()
  }
}

function retryOrderPreview() {
  if (requestItems.value.length > 0) {
    fetchOrderPreviewData(requestItems.value)
  }
}

function fetchDefaultAddress() {
  addressLoading.value = true
  queryAddressList({ isDefault: true })
    .then((data) => {
      if (!data || data.length === 0) {
        return
      }

      selectedAddress.value = {
        id: data[0].id,
        name: data[0].name,
        phone: data[0].contact,
        address: data[0].fullAddress,
        provinceCode: data[0].provinceCode,
        cityCode: data[0].cityCode,
        districtCode: data[0].districtCode,
        isDefault: data[0].isDefault
      }
    })
    .catch((error) => {
      console.error('获取默认地址失败:', error)
    })
    .finally(() => {
      addressLoading.value = false
    })
}

function selectAddress() {
  uni.navigateTo({
    url: '/pages/address/list?fromOrder=true'
  })
}

function selectCoupon() {
  if (!couponSelectionAvailable.value) {
    uni.showToast({ title: '跨店订单暂不支持使用优惠券', icon: 'none' })
    return
  }

  const couponItems = requestItems.value
    .map((item) => ({
      // 活动 SKU 使用雪花 ID，必须保留字符串避免 JavaScript 精度丢失。
      skuId: String(item.skuId),
      quantity: Number(item.quantity)
    }))
    .filter((item) => item.skuId && Number.isFinite(item.quantity) && item.quantity > 0)

  if (couponItems.length === 0) {
    uni.showToast({
      title: '订单商品信息缺失',
      icon: 'none'
    })
    return
  }

  uni.setStorageSync('couponPreviewItems', couponItems)
  uni.setStorageSync('couponPreviewScene', scene.value)
  uni.setStorageSync('couponCurrentShopName', groupedOrderGoods.value[0]?.shopName || '当前订单店铺')
  if (selectedCoupon.value) {
    uni.setStorageSync('couponCurrentSelection', selectedCoupon.value)
  } else {
    uni.removeStorageSync('couponCurrentSelection')
  }
  uni.navigateTo({
    url: '/pages/coupons/select'
  })
}

function navigateToPayResult({ orderId, orderNo = '', payResultType }) {
  const params = [`orderId=${orderId}`, `payResultType=${payResultType}`]
  if (orderNo) {
    params.push(`orderNo=${encodeURIComponent(orderNo)}`)
  }

  uni.navigateTo({
    url: `/pages/order/pay-result?${params.join('&')}`
  })
}

function getPaymentMethod(paymentData = {}) {
  const method = String(paymentData.paymentMethod || paymentData.tradeType || '').toUpperCase()
  if (method === 'WX_H5' || method === 'H5') return 'WX_H5'
  if (method === 'MOCK' || paymentData.mockPayment === true) return 'MOCK'
  return 'JSAPI'
}

function openH5Payment(paymentData) {
  if (!paymentData?.h5Url) {
    uni.showToast({ title: '获取H5支付链接失败，请稍后重试', icon: 'none' })
    return false
  }
  if (!isH5Client || typeof window === 'undefined') {
    uni.showToast({ title: 'H5支付仅可在H5客户端使用', icon: 'none' })
    return false
  }
  window.location.href = paymentData.h5Url
  return true
}

function requestPaymentOnce(paymentData) {
  const payParams = {
    provider: 'wxpay',
    timeStamp: paymentData.timestamp,
    nonceStr: paymentData.nonceStr,
    package: paymentData.packageStr,
    signType: paymentData.signType,
    paySign: paymentData.paySign
  }

  if (typeof uni.requestPayment !== 'function') {
    uni.showToast({
      title: '当前环境不支持微信支付',
      icon: 'none'
    })
    return Promise.resolve('unsupported')
  }

  return new Promise((resolve) => {
    uni.requestPayment({
      ...payParams,
      success: () => resolve('success'),
      fail: (error) => resolve(error.errMsg === 'requestPayment:fail cancel' ? 'cancel' : 'fail')
    })
  })
}

async function startPayment(paymentData, { orderId, orderNo = '' }) {
  let payResultType = 'processing'
  const paymentMethod = getPaymentMethod(paymentData)
  if (paymentMethod === 'MOCK') {
    try {
      const result = await mockPayOrder(orderId)
      payResultType = result.paySuccess ? 'success' : 'fail'
    } catch (error) {
      payResultType = 'fail'
      uni.showToast({ title: error.message || '模拟支付失败', icon: 'none' })
    }
  } else if (paymentMethod === 'WX_H5') {
    uni.hideLoading()
    submitting.value = false
    if (openH5Payment(paymentData)) return
    payResultType = 'fail'
  } else {
    payResultType = await requestPaymentOnce(paymentData)
  }
  uni.hideLoading()
  submitting.value = false
  if (payResultType === 'unsupported') {
    return
  }
  navigateToPayResult({ orderId, orderNo, payResultType })
}

function redirectToOrderList(message) {
  uni.showToast({ title: message, icon: 'none', duration: 2200 })
  setTimeout(() => {
    uni.redirectTo({ url: '/pages/order/list' })
  }, 500)
}

async function paySubmittedOrders(orders, failedSubmitCount) {
  uni.hideLoading()
  if (orders.some((order) => getPaymentMethod(order.paymentData) === 'WX_H5')) {
    submitting.value = false
    const failedTip = failedSubmitCount > 0 ? `，${failedSubmitCount}笔提交失败` : ''
    redirectToOrderList(`已生成${orders.length}笔H5订单${failedTip}，请在订单列表逐笔支付`)
    return
  }

  let paidCount = 0
  for (const order of orders) {
    const payResult = getPaymentMethod(order.paymentData) === 'MOCK'
      ? await mockPayOrder(order.paymentData.orderId).then((result) => result.paySuccess ? 'success' : 'fail').catch(() => 'fail')
      : await requestPaymentOnce(order.paymentData)
    if (payResult !== 'success') {
      break
    }
    paidCount += 1
  }

  submitting.value = false
  const pendingCount = orders.length - paidCount
  if (failedSubmitCount > 0) {
    redirectToOrderList(`已生成${orders.length}笔订单，${failedSubmitCount}笔提交失败`)
  } else if (pendingCount > 0) {
    redirectToOrderList(`已生成${orders.length}笔订单，${pendingCount}笔待支付`)
  } else {
    redirectToOrderList(`${paidCount}笔订单支付完成`)
  }
}

async function payOrder() {
  if (submitting.value) {
    return
  }
  if (!groupedOrderGoods.value || groupedOrderGoods.value.length === 0) {
    uni.showToast({
      title: '没有可支付的商品',
      icon: 'none'
    })
    return
  }

  if (!selectedAddress.value) {
    uni.showToast({
      title: '请选择收货地址',
      icon: 'none'
    })
    return
  }

  if (!canSubmitPayment.value) {
    uni.showToast({
      title: '请选择可用的支付方式',
      icon: 'none'
    })
    return
  }

  // 每次点击只生成一组键；跨店按店铺分别提交，各店使用独立 UUID 避免幂等键串单。
  const idempotencyKeys = groupedOrderGoods.value.map(() => createIdempotencyKey())
  submitting.value = true
  uni.showLoading({
    title: '处理中...'
  })

  const shop = groupedOrderGoods.value[0]
  const items = shop.items.map((item) => ({
    skuId: item.id,
    quantity: item.quantity
  }))

  if (scene.value === 'seckill') {
    try {
      const res = await request({
        url: `${BASE_API}/app/order/submitForSeckill`,
        method: 'POST',
        header: createAuthHeader({ 'Idempotency-Key': idempotencyKeys[0], ...h5SubmitHeaders }),
        data: {
          items,
          addressId: selectedAddress.value.id,
          scene: '3',
          paymentMethod: selectedPaymentMethod.value,
          couponId: getCouponIdForShop(shop.shopId, 0),
          buyerRemark: getBuyerRemark(shop.shopId).trim()
        }
      })

      if (res.statusCode === 200 && res.data.code === 0) {
        clearSeckillPollTimer()
        uni.showLoading({ title: '正在处理...' })
        pollSeckillResult(items[0].skuId, 0)
        return
      }

      uni.hideLoading()
      submitting.value = false
      console.error('秒杀提交接口请求失败:', res.data && res.data.message)
      uni.showToast({
        title: (res.data && res.data.message) || '秒杀请求失败，请重试',
        icon: 'none'
      })
    } catch (error) {
      uni.hideLoading()
      submitting.value = false
      console.error('秒杀提交接口请求失败:', error)
      uni.showToast({
        title: '网络错误，请稍后重试',
        icon: 'none'
      })
    }
    return
  }

  if (scene.value === 'groupBuy') {
    try {
      const res = await request({
        url: `${BASE_API}/app/order/submitForGroupBuy`,
        method: 'POST',
        header: createAuthHeader({ 'Idempotency-Key': idempotencyKeys[0], ...h5SubmitHeaders }),
        data: {
          items,
          addressId: selectedAddress.value.id,
          scene: '4',
          paymentMethod: selectedPaymentMethod.value,
          couponId: getCouponIdForShop(shop.shopId, 0),
          groupBuySkuId: items[0].skuId,
          groupId: groupId.value || null,
          randomJoin: groupJoinMode.value === 'random',
          buyerRemark: getBuyerRemark(shop.shopId).trim()
        }
      })
      if (res.statusCode === 200 && res.data.code === 0) {
        const paymentData = res.data.data
        startPayment(paymentData, {
          orderId: paymentData.orderId,
          orderNo: paymentData.orderNo
        })
        return
      }
      throw new Error(res.data?.message || '拼团下单失败')
    } catch (error) {
      console.error('拼团下单失败:', error)
      uni.hideLoading()
      submitting.value = false
      uni.showToast({ title: error.message || '拼团下单失败', icon: 'none' })
    }
    return
  }

  try {
    const submitTasks = groupedOrderGoods.value.map((currentShop, shopIndex) => {
      const currentItems = currentShop.items.map((item) => ({
        skuId: item.id,
        quantity: item.quantity
      }))
      return submitOrder({
        items: currentItems,
        addressId: selectedAddress.value.id,
        scene: orderSource.value === 2 ? 2 : 1,
        paymentMethod: selectedPaymentMethod.value,
        couponId: getCouponIdForShop(currentShop.shopId, shopIndex),
        buyerRemark: getBuyerRemark(currentShop.shopId).trim()
      }, idempotencyKeys[shopIndex], h5SubmitHeaders)
        .then((result) => ({ success: true, paymentData: result.data }))
        .catch((error) => ({ success: false, error }))
    })
    const submitResults = await Promise.all(submitTasks)
    const successfulOrders = submitResults.filter((result) => result.success)
    const failedOrders = submitResults.filter((result) => !result.success)

    if (successfulOrders.length === 0) {
      throw failedOrders[0]?.error || new Error('订单提交失败')
    }
    if (successfulOrders.length === 1 && failedOrders.length === 0) {
      const paymentData = successfulOrders[0].paymentData
      await startPayment(paymentData, {
        orderId: paymentData.orderId,
        orderNo: paymentData.orderNo
      })
      return
    }
    await paySubmittedOrders(successfulOrders, failedOrders.length)
  } catch (error) {
    console.error('订单提交或支付处理失败:', error)
    uni.hideLoading()
    submitting.value = false
    uni.showToast({
      title: error.message || '订单提交失败，请稍后重试',
      icon: 'none'
    })
  }
}

function pollSeckillResult(skuId, retryCount) {
  if (retryCount >= 60) {
    uni.hideLoading()
    submitting.value = false
    uni.showToast({
      title: '秒杀处理超时，请稍后查询订单状态',
      icon: 'none'
    })
    return
  }

  request({
    url: `${BASE_API}/app/order/querySeckillResult`,
    method: 'GET',
    header: createAuthHeader(),
    data: {
      skuId
    }
  })
    .then((res) => {
      if (res.statusCode === 200 && res.data.code === 0) {
        const result = res.data.data
        if (result && result.success) {
          uni.hideLoading()
          const paymentData = result.data
          startPayment(paymentData, {
            orderId: paymentData.orderId,
            orderNo: paymentData.orderNo || ''
          })
          return
        }
      } else {
        console.error('查询秒杀结果失败:', res.data && res.data.message)
      }

      seckillPollTimer = setTimeout(() => {
        pollSeckillResult(skuId, retryCount + 1)
      }, 2000)
    })
    .catch((error) => {
      console.error('查询秒杀结果失败:', error)
      seckillPollTimer = setTimeout(() => {
        pollSeckillResult(skuId, retryCount + 1)
      }, 2000)
    })
}

onLoad((options = {}) => {
  fetchDefaultAddress()
  loadPaymentConfig()
  scene.value = options.scene || ''
  groupId.value = options.groupId || ''
  groupJoinMode.value = options.groupJoinMode || (groupId.value ? 'specific' : 'create')

  if (options.skuId && options.quantity) {
    orderSource.value = 1
    requestItems.value = [{
      // 不能转成 Number：拼团/秒杀 SKU ID 可能超过 JavaScript 安全整数范围。
      skuId: String(options.skuId),
      quantity: parseInt(options.quantity, 10)
    }]

    if (options.orderPreview) {
      try {
        processOrderPreviewData(JSON.parse(decodeURIComponent(options.orderPreview)))
      } catch (error) {
        loading.value = false
        loadError.value = '订单预览数据无效，请返回后重新提交'
      }
      return
    }

    fetchOrderPreviewData(requestItems.value)
    return
  }

  const eventChannel = instance?.proxy?.getOpenerEventChannel?.()
  if (!eventChannel?.on) {
    loading.value = false
    loadError.value = '没有可结算的商品信息'
    return
  }
  eventChannel?.on('acceptDataFromCartPage', (data) => {
    if (data && data.selectedItems && data.selectedItems.length > 0) {
      orderSource.value = 2
      requestItems.value = data.selectedItems
      fetchOrderPreviewData(data.selectedItems)
      return
    }

    loading.value = false
    loadError.value = '没有选择需要结算的商品'
    uni.showToast({
      title: '没有选择商品',
      icon: 'none'
    })
  })
})

onShow(() => {
  const selectedAddr = uni.getStorageSync('selectedAddress')
  if (selectedAddr) {
    const addressChanged = String(selectedAddress.value?.id || '') !== String(selectedAddr.id || '')
    selectedAddress.value = selectedAddr
    uni.removeStorageSync('selectedAddress')
    if (addressChanged && requestItems.value.length > 0) {
      fetchOrderPreviewData(requestItems.value)
    }
  }

  const couponCleared = uni.getStorageSync('couponSelectionCleared')
  if (couponCleared) {
    selectedCoupon.value = null
    couponId.value = null
    uni.removeStorageSync('couponSelectionCleared')
    uni.removeStorageSync('selectedCoupon')
  } else {
    const storedCoupon = uni.getStorageSync('selectedCoupon')
    if (storedCoupon) {
    selectedCoupon.value = storedCoupon
    couponId.value = storedCoupon.id
    uni.removeStorageSync('selectedCoupon')
    }
  }
})

onUnload(() => {
  clearSeckillPollTimer()
  uni.removeStorageSync('couponCurrentSelection')
  uni.removeStorageSync('couponCurrentShopName')
  uni.removeStorageSync('couponSelectionCleared')
})
</script>

<style scoped>
	/* 图标字体 */
	@font-face {
		font-family: "iconfont";
		src: url('data:font/woff2;charset=utf-8;base64,d09GMgABAAAAAAVMAAsAAAAACkQAAAT+AAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHFQGYACDMgqHVIYnATYCJAMUCwwABCAFhGcHSRvSCFGUTk6Q7CtsynAvFKKiUBQVK6okqrb39mhve0MwPPH9fvzOvXOfmUkyCZJookmkkyYxkUQoJEKlE6Lh/2ua/QFbYauha6OmdRXRVZTVRKpkZa7Di6ScvDk5OW8+Jy/xEqF4Eo1EIiRCIiRC8TQaiRBCJEQjEbKZZO7p3wHEADYDGwxsa6C2FjGIZlsTBGDhf66ZXpIWTdvs5uTmXuGKqvCrAqsAq8IqcEX1c3wNqMrfNy9fZCpgo6Dw1r6z5mzk7QvvU3oK/xOkADfnB7jjQAFtgAGxUOhdBgdl2zAMXcapYQwk2xEo9sX4+5T3Ke9T3qe+T/3/E0yAJILjv3hAodAQG4SoQVQBCu8zZfApJYYvIFPhC0ZU+EISDb4QRIsvJCnhCwkKQJYCQDvAeYBYA0jfIbehCBSxsYsJm1AwmJycpNFIJHK5RKlUqHQ6rVar0WrVcrlMJpOKRCIez+dZLHqnU+/z6QIBfTCo93iMJpPBYNB7vSa73RwO2+Nxe0+PY3DQNTLiHhvzjI97Jia8U1O+2Vnf/Lx/YSGwtBRcWQmtrUU2NqJbW7Hd3fj+fvzoKHF8nDw9TZ2dpS8u0tls5vIye3WVu77O5/P5m5vC7W3x7q50f1+G4+m0Nh5XRyKKUEgWCEj9fqnXK3G7JS6X2OkUOxxCm01gsQjMZoHJxDcY+Dod4HYDHg/g9QL9/cDAADAyAoyPA1NTwOws8PAAnJ8DuRyQzwO3t8DjI/D0BLy8AK+vwNsb8P4OfHwAn5/A1xfw/Q38/AJ/f8Df3+9/wPcP8P0LfP0BX7/A5w/w8Q28vwGvr8DLC/D8DDw9Ao8PwP0dcHcL3FwD+Wtgbw/Y3QV2doDtbWBrC9jcBDY2gLU1YHUVWFkBlpeBxUVgfh6YmwNmZ4GZGWBqCpicBMbHgdFRYHgYGBwEBgaA/n6grw/o7QV6eoDubqCrC+jsBI6OgMNDIJMB0mkglQISCSAeB2IxIBoFIhEgHAZCISAYBAIBwO8HfD7A6wU8HsDtBlwuwOkEHA7AbgdsNsBqBSwWwGwGTCbAaAQMBkCvB3Q6QKsFNBpArQZUKkCpBBQKQC4HZDJAKgXEYkAkAoRCQCAA+HyA1wt4PIDLBTgcgM0GWCyAyQQYDIBOB2g0gEoFyOWARCIQCPl8Hk/I5Qq4XD6Hw+dweBwOl81ms1gsJovFYLEYbDaDw2Fw/2MwGEwmk8VisVgsNpvN4XC4XC6Px+Pz+QKBQCgUisRiiUQilUplMplcLlcoFEqlUqVSqdVqjUaj1Wp1Op1er8cxHA9gWADHAyQJUBRA0wDDABwHCAKgKIBhAJYFOA7gecDnA4GALxKJJBKJTCZTKBQqlUqj0eh0OoPBYDKZLBaLzWZzOBwul8vj8QQCgVAoFIvFUqlUJpMplUqNRqPVanU6ncFgMJlMFovFZrM5HA6Xy+XxeHw+XyAQiEQiiUQik8mUSqVKpdJoNFqtVqfTGQwGk8lksVhsNpvD4XC5XB6Px+fzBQKBSCQSi8VSqVQmkymVSo1Go9VqdTqdwWAwmUwWi8Vms//8+QcmQZKo') format('woff2');
	}

	.iconfont {
		font-family: "iconfont" !important;
		font-size: 32rpx;
		font-style: normal;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	.order-confirm {
		padding-bottom: 160rpx;
		margin-bottom: 60rpx;
		background-color: #f7f8fa;
		min-height: 100vh;
		box-sizing: border-box;
	}
	
	/* 加载状态样式 */
	.loading-container {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 30rpx 0;
	}
	
	.loading-text {
		color: var(--ym-muted);
		font-size: 28rpx;
	}
	
	/* 空状态样式 */
	.empty-state {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		padding: 60rpx 0;
		background-color: #fff;
		margin-top: 20rpx;
		border-radius: 12rpx;
	}
	
	.empty-icon {
		font-size: 80rpx;
		color: var(--ym-line-strong);
		margin-bottom: 20rpx;
	}
	
	.empty-text {
		color: var(--ym-muted);
		font-size: 28rpx;
	}

	.back-btn {
		font-size: 32rpx;
	}

	.nav-title {
		font-size: 32rpx;
		font-weight: bold;
		color: var(--ym-ink);
	}

	.address-section {
		margin-top: 10rpx; /* 减少顶部间距 */
		padding: 20rpx;
		background-color: #fff;
		border-radius: 12rpx;
		box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
	}

	.address-header {
		display: flex;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.location-icon {
		font-size: 36rpx;
		margin-right: 10rpx;
		color: var(--ym-brand);
	}

	.address-text {
		font-size: 28rpx;
		font-weight: bold;
		color: var(--ym-ink);
	}

	.address-content {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 20rpx;
		background-color: var(--ym-surface-subtle);
		border-radius: 12rpx;
	}

	.address-info {
		flex: 1;
	}

	.address-detail {
		display: flex;
		align-items: center;
	}

	.address-info .name {
		font-weight: bold;
		margin-right: 20rpx;
		color: var(--ym-ink);
	}

	.address-info .phone {
		color: var(--ym-muted);
	}

	.address-full {
		margin-top: 10rpx;
		color: var(--ym-muted);
	}

	.no-address {
		color: var(--ym-muted);
	}

	.arrow {
		font-size: 28rpx;
		color: var(--ym-line-strong);
	}

	/* 店铺分组样式 */
	.goods-section {
		margin-top: 20rpx;
		padding: 20rpx;
		background-color: #fff;
		border-radius: 12rpx;
		box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
	}

	.shop-header {
		display: flex;
		align-items: center;
		padding: 15rpx 0;
		border-bottom: 1rpx solid var(--ym-line);
		margin-bottom: 10rpx;
	}

	.shop-icon {
		font-size: 32rpx;
		margin-right: 10rpx;
		color: var(--ym-brand);
	}

	.shop-name {
		font-size: 28rpx;
		font-weight: bold;
		color: var(--ym-ink);
	}

	.shop-subtotal {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		padding: 15rpx 0;
		border-top: 1rpx dashed var(--ym-line);
		margin-top: 10rpx;
	}

	.subtotal-price {
		color: var(--ym-price);
		font-weight: bold;
		margin-left: 10rpx;
	}

	.goods-item {
		display: flex;
		padding: 20rpx 0;
		border-bottom: 1rpx solid var(--ym-line);
	}

	.goods-image {
		width: 160rpx;
		height: 160rpx;
		border-radius: 12rpx;
		margin-right: 20rpx;
		background-color: var(--ym-surface-subtle);
	}

	.goods-info {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: space-between;
	}

	.goods-name {
		font-size: 28rpx;
		font-weight: 500;
		color: var(--ym-ink);
		display: block;
		margin-bottom: 10rpx;
		overflow: hidden;
		text-overflow: ellipsis;
		display: -webkit-box;
		-webkit-line-clamp: 2;
		-webkit-box-orient: vertical;
	}

	.goods-spec {
		font-size: 24rpx;
		color: var(--ym-muted);
		display: block;
		margin-bottom: 20rpx;
	}

	.goods-price-quantity {
		display: flex;
		justify-content: space-between;
		align-items: center;
	}

	.goods-price {
		font-size: 30rpx;
		font-weight: bold;
		color: var(--ym-price);
	}

	.goods-quantity {
		color: var(--ym-muted);
		font-size: 26rpx;
	}

	.order-amount {
		margin-top: 20rpx;
		padding: 20rpx;
		background-color: #fff;
		border-radius: 12rpx;
		box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
	}

	.amount-item {
			display: flex;
			justify-content: space-between;
			padding: 15rpx 0;
			border-bottom: 1rpx solid var(--ym-line);
			font-size: 28rpx;
			color: var(--ym-muted);
		}
		
		.coupon-item {
			cursor: pointer;
		}
		
		.coupon-info {
			display: flex;
			align-items: center;
			justify-content: flex-end;
		}
		
		.coupon-name {
			margin: 0 10rpx;
			color: var(--ym-muted);
			font-size: 24rpx;
			white-space: nowrap;
			overflow: hidden;
			text-overflow: ellipsis;
			max-width: 200rpx;
		}
		
		.select-coupon {
			margin: 0 10rpx;
			color: var(--ym-brand);
			font-size: 24rpx;
		}
		
		.coupon-info .arrow {
			margin-left: 5rpx;
			font-size: 24rpx;
			color: var(--ym-line-strong);
		}

	.discount-price {
		color: var(--ym-brand);
	}

	.total-amount {
		display: flex;
		justify-content: space-between;
		padding: 20rpx 0;
		font-size: 32rpx;
		font-weight: bold;
	}

	.total-price {
		color: var(--ym-price);
	}

	.bottom-bar {
		position: fixed;
		bottom: 0;
		left: 0;
		right: 0;
		height: 100rpx;
		padding: 0 30rpx;
		box-sizing: border-box;
		background-color: #fff;
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 30rpx;
		border-top: 1rpx solid var(--ym-line);
		box-shadow: 0 -2rpx 10rpx rgba(0, 0, 0, 0.05);
	}

	.total-info {
		display: flex;
		align-items: baseline;
	}

	.total-label {
		font-size: 28rpx;
		color: var(--ym-ink);
	}

	.total-info .total-price {
		font-size: 40rpx;
		font-weight: bold;
		color: var(--ym-price);
		margin-left: 10rpx;
	}

	.submit-btn {
		width: 220rpx;
		height: 80rpx;
		line-height: 80rpx;
		background: var(--ym-brand);
		color: #fff;
		border-radius: 40rpx;
		font-size: 30rpx;
		font-weight: bold;
		box-shadow: none;
		border: none;
	}

	.submit-btn:active {
		transform: scale(0.98);
		background: var(--ym-brand-strong);
	}
	.blank {
		height: 100rpx;
	}
</style>

<style scoped>
page,
.order-confirm {
  min-height: 100vh;
  box-sizing: border-box;
  margin-bottom: 0;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.order-confirm {
  padding-bottom: 0;
}

.order-confirm.is-state {
  padding-bottom: 0;
  background: var(--ym-surface);
}

.confirm-content {
  width: 100%;
  box-sizing: border-box;
  padding-bottom: 32rpx;
}

.order-confirm.has-submit .confirm-content {
  padding-bottom: calc(156rpx + env(safe-area-inset-bottom));
}

.confirm-page-state {
  display: flex;
  min-height: 100vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  color: var(--ym-muted);
  background: var(--ym-surface);
  font-size: 26rpx;
  text-align: center;
}

.address-panel,
.goods-section,
.confirm-options,
.price-summary {
  width: 100%;
  box-sizing: border-box;
  margin: 16rpx 0 0;
  padding: 28rpx 32rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
  box-shadow: none;
}

.payment-section {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin: 16rpx 0 0;
  padding: 24rpx 32rpx;
  background: var(--ym-surface);
}

.payment-title {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.payment-option {
  display: flex;
  min-height: 104rpx;
  align-items: center;
  justify-content: space-between;
  gap: 24rpx;
  border-top: 1rpx solid var(--ym-line);
  cursor: pointer;
}

.payment-option-copy {
  display: flex;
  min-width: 0;
  flex: 1;
  flex-direction: column;
  gap: 8rpx;
}

.payment-option-name {
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 600;
}

.payment-option-description,
.payment-config-status {
  color: var(--ym-muted);
  font-size: 22rpx;
  line-height: 1.5;
}

.payment-check {
  display: grid;
  width: 36rpx;
  height: 36rpx;
  flex: 0 0 36rpx;
  place-items: center;
  box-sizing: border-box;
  border: 2rpx solid var(--ym-line-strong);
  border-radius: 50%;
}

.payment-check.selected {
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}

.payment-config-retry {
  align-self: flex-start;
  height: 56rpx;
  margin: 8rpx 0 0;
  padding: 0 24rpx;
  line-height: 56rpx;
  border: 1rpx solid var(--ym-line-strong);
  border-radius: var(--ym-radius-control);
  color: var(--ym-brand);
  background: var(--ym-surface);
  font-size: 22rpx;
}

.payment-config-retry::after {
  border: 0;
}

.mock-pay-notice {
  display: flex;
  flex-direction: column;
  gap: 8rpx;
  margin: 16rpx 0 0;
  padding: 24rpx 32rpx;
  border: 1rpx solid #f0d9a8;
  border-radius: 18rpx;
  color: #8a5a12;
  background: #fff8e8;
  font-size: 24rpx;
  line-height: 1.6;
}

.mock-pay-title {
  font-size: 28rpx;
  font-weight: 600;
}

.address-panel {
  display: grid;
  min-height: 132rpx;
  grid-template-columns: 72rpx minmax(0, 1fr) 34rpx;
  align-items: center;
  gap: 18rpx;
  margin-top: 0;
  text-align: left;
}

.address-icon {
  display: grid;
  width: 68rpx;
  height: 68rpx;
  place-items: center;
  border-radius: 20rpx;
  background: var(--ym-brand-soft);
}

.address-info {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 10rpx;
}

.address-person {
  display: flex;
  align-items: center;
  gap: 20rpx;
}

.address-person .name,
.address-person .phone {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.address-person .name {
  margin-right: 0;
}

.address-full {
  display: block;
  margin-top: 0;
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 23rpx;
  line-height: 1.5;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.no-address text:first-child {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.no-address text:last-child {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.shop-header {
  display: flex;
  align-items: center;
  gap: 10rpx;
  margin: 0;
  padding: 0;
  border: 0;
}

.shop-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 700;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.goods-item {
  display: flex;
  gap: 20rpx;
  padding: 24rpx 0 0;
  border: 0;
}

.goods-item + .goods-item {
  margin-top: 24rpx;
  border-top: 1rpx solid var(--ym-line);
}

.goods-image {
  width: 172rpx;
  height: 172rpx;
  flex: 0 0 172rpx;
  margin: 0;
  overflow: hidden;
  border-radius: 16rpx;
  background: var(--ym-paper);
}

.goods-info {
  display: flex;
  min-width: 0;
  flex: 1;
  justify-content: space-between;
  flex-direction: column;
}

.goods-name {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 600;
  line-height: 1.45;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
}

.goods-spec {
  display: block;
  margin: 6rpx 0 0;
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 22rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.goods-price-quantity {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.goods-price {
  color: var(--ym-price);
  font-size: 34rpx;
  font-weight: 700;
}

.goods-quantity {
  color: var(--ym-muted);
  font-size: 23rpx;
}

.goods-stock-warning {
  display: block;
  margin-top: 8rpx;
  color: #d14343;
  font-size: 22rpx;
}

.order-remark {
  display: grid;
  min-height: 88rpx;
  grid-template-columns: 140rpx minmax(0, 1fr);
  align-items: center;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--ym-line);
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
}

.order-remark input {
  width: 100%;
  min-width: 0;
  color: var(--ym-ink);
  font-size: 24rpx;
  text-align: right;
}

.option-row,
.amount-item,
.total-amount {
  display: flex;
  width: 100%;
  min-height: 76rpx;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  padding: 0;
  border: 0;
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
}

.option-row + .option-row {
  border-top: 0;
}

.confirm-options {
  padding-top: 16rpx;
  padding-bottom: 16rpx;
}

.confirm-options .option-row {
  min-height: 68rpx;
}

.coupon-info {
  display: flex;
  min-width: 0;
  align-items: center;
  justify-content: flex-end;
  gap: 8rpx;
}

.selected-coupon-name {
  display: block;
  max-width: 230rpx;
  margin: 0;
  overflow: hidden;
  color: var(--ym-muted);
  font-size: 22rpx;
  text-decoration: none;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.select-coupon,
.coupon-discount-value,
.discount-amount {
  color: var(--ym-brand);
  text-decoration: none;
}

.coupon-item.disabled {
  color: var(--ym-muted);
}

.coupon-unavailable {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.delivery-value {
  color: var(--ym-ink);
  font-weight: 600;
}

.price-summary .amount-item {
  min-height: 68rpx;
}

.price-summary .amount-item text:last-child {
  color: var(--ym-ink);
  font-weight: 600;
}

.price-summary .amount-item .discount-amount {
  color: var(--ym-brand);
}

.total-amount {
  min-height: 88rpx;
  margin-top: 8rpx;
  border-top: 1rpx solid var(--ym-line);
  color: var(--ym-ink);
  font-weight: 700;
}

.total-amount .total-price {
  color: var(--ym-price);
  font-size: 40rpx;
  font-weight: 700;
}

.bottom-bar {
  position: fixed;
  z-index: 30;
  right: 0;
  bottom: 0;
  left: 0;
  display: flex;
  min-height: 116rpx;
  height: auto;
  align-items: center;
  justify-content: space-between;
  box-sizing: border-box;
  padding: 14rpx 24rpx calc(14rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: none;
}

.total-info {
  display: flex;
  align-items: flex-start;
  justify-content: center;
  flex-direction: column;
  gap: 4rpx;
}

.total-label {
  color: var(--ym-muted);
  font-size: 21rpx;
}

.total-info .total-price {
  margin: 0;
  color: var(--ym-price);
  font-size: 40rpx;
  font-weight: 700;
  line-height: 1.1;
}

.submit-btn {
  width: 264rpx;
  height: 88rpx;
  margin: 0;
  padding: 0;
  color: #fff;
  border-radius: 20rpx;
  background: var(--ym-brand);
  box-shadow: none;
  font-size: 27rpx;
  font-weight: 700;
  line-height: 88rpx;
}

.submit-btn::after {
  border: 0;
}

.submit-btn:active {
  background: var(--ym-brand-strong);
}
</style>
