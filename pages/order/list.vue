<template>
	<view class="order-list" :class="{ 'is-empty': !loading && orders.length === 0 }">
		<!-- 订单状态筛选Tab -->
		<view class="status-tabs-container">
			<view class="status-tabs">
				<view 
					v-for="tab in visibleStatusTabs"
					:key="tab.value"
					class="tab-item"
					:class="{ active: activeTab === tab.value }"
					@click="switchTab(tab.value)"
				>
					<text>{{ tab.label }}</text>
				</view>
			</view>
		</view>
		
		<!-- 评价Tab的子Tab -->
		<view v-if="activeTab == 5" class="review-sub-tabs">
			<view 
				v-for="tab in reviewSubTabs" 
				:key="tab.value"
				class="review-sub-tab-item"
				:class="{ active: activeReviewSubTab === tab.value }"
				@click="switchReviewSubTab(tab.value)"
			>
				<text>{{ tab.label }}</text>
			</view>
		</view>
		
		<!-- 订单列表 -->
		<scroll-view
			class="order-content"
			scroll-y="true"
			lower-threshold="120"
			:refresher-enabled="true"
			:refresher-triggered="refreshing"
			@scrolltolower="loadMore"
			@refresherrefresh="onRefresh"
		>
			<view v-if="loading && orders.length === 0" class="loading-container">
				<text class="loading-text">加载中...</text>
			</view>
			
			<template v-else>
					<!-- 订单加载失败状态 -->
					<EmptyState
						v-if="loadError && orders.length === 0 && !loading"
						icon="close"
						tone="danger"
						title="订单加载失败"
						:description="loadError"
						action-text="重新加载"
						fill
						@action="retryLoad"
					/>

					<!-- 订单为空状态 -->
					<EmptyState
						v-else-if="orders.length === 0 && !loading"
						icon="order"
						:title="emptyOrderCopy.title"
						:description="emptyOrderCopy.description"
						action-text="去逛逛"
						fill
						@action="goToShop"
					/>
				
				<!-- 订单列表 -->
				<view class="order-item" v-for="order in orders" :key="order.id">
					<!-- 订单头部：店铺信息 -->
					<view class="order-header">
						<view class="shop-info">
							<AppIcon class="shop-icon-image" name="store" tone="brand" :size="32" />
							<text class="shop-name">{{ order.shopName }}</text>
						</view>
						<text class="order-status" :class="`status-${order.orderStatus}`">{{ order.statusText }}</text>
					</view>

					<view class="order-meta-row">
						<text class="order-no">{{ order.orderNo }}</text>
						<text class="order-type" :class="`type-${order.orderType}`">{{ order.orderTypeText }}</text>
					</view>
					
					<!-- 订单商品列表 -->
					<view class="order-goods" v-for="(goods, idx) in order.goods" :key="idx" @click="goToDetail(order.id, order.orderNo)">
						<image class="goods-image" :src="goods.image" mode="aspectFill"></image>
						<view class="goods-info">
							<text class="goods-name">{{ goods.name }}</text>
							<text class="goods-spec">{{ goods.spec }}</text>
							<view class="goods-price-quantity">
								<text class="goods-price">¥{{ goods.price }}</text>
								<text class="goods-quantity">x{{ goods.quantity }}</text>
							</view>
						</view>
					</view>
					
					<!-- 订单金额 -->
					<view class="order-amount">
						<text>共 {{ order.totalQuantity }} 件</text>
						<text>商品总额 ¥{{ order.totalAmount }}</text>
						<text v-if="order.discountAmount > 0" class="discount-amount">优惠 -¥{{ order.discountAmount }}</text>
						<text class="total-price">应付 ¥{{ order.finalAmount }}</text>
						<text class="shipping-fee" v-if="order.shippingFee > 0"> (含运费¥{{ order.shippingFee }})</text>
					</view>
					
					<view class="order-footer">
						<!-- 订单时间 -->
						<view class="order-time">
							<text class="time-value">{{ getOrderTime(order) }}</text>
						</view>

						<!-- 订单操作按钮 -->
						<view class="order-actions">
						<template v-if="activeTab === 5">
							<button
								class="action-btn default"
								@click="handleOrderAction('detail', order)"
							>
								查看详情
							</button>
							<!-- 评价Tab的特殊处理 -->
							<template v-if="activeReviewSubTab === 0">
								<!-- 待评价 -->
								<button
									v-if="order.refundStatus === 0"
									class="action-btn default"
									@click="handleOrderAction('refund', order)"
								>
									申请退款
								</button>
								<button
									class="action-btn primary"
									@click="handleOrderAction('comment', order)"
								>
									去评价
								</button>
							</template>
							<template v-else>
								<!-- 已评价 -->
								<button 
									class="action-btn default"
									@click="handleOrderAction('viewReview', order)"
								>
									查看评价
								</button>
							</template>
						</template>
						<template v-else>
							<!-- 其他Tab的默认处理 -->
							<button 
								v-for="action in getOrderActions(order.orderStatus, order.refundStatus, order.isReviewed)"
								:key="action.value"
								class="action-btn"
								:class="action.type"
								@click="handleOrderAction(action.value, order)"
							>
								{{ action.label }}
							</button>
						</template>
						</view>
					</view>
				</view>
				
				<!-- 加载更多状态 -->
				<view v-if="orders.length > 0" class="load-more-container">
					<view v-if="loading" class="loading-more">
						<text class="loading-text">加载中...</text>
					</view>
					<ListBoundary v-else-if="pageInfo.current >= pageInfo.pages" text="没有更多订单了" />
					<view v-else class="load-more">
						<text class="load-more-text">上拉加载更多</text>
					</view>
				</view>
			</template>
		</scroll-view>
	</view>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import { onLoad, onShow } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import AppIcon from '@/components/app-icon.vue'
import { cancelOrder, confirmReceive, mockPayOrder, fetchOrderList, fetchPaymentInfo } from '../../utils/api.js'
import { getStoragePreviewUrl } from '../../utils/config.js'

const statusTabs = [
  { label: '全部', value: 0 },
  { label: '待付款', value: 1 },
  { label: '待发货', value: 2 },
  { label: '待收货', value: 3 },
  { label: '退款/售后', value: 4 }
]

const reviewStatusTab = { label: '评价', value: 5 }

const reviewSubTabs = [
  { label: '待评价', value: 0 },
  { label: '已评价', value: 1 }
]

const statusMap = {
  1: '待付款',
  2: '待发货',
  3: '待收货',
  4: '交易成功',
  5: '交易关闭',
  6: '退款',
  7: '售后',
  8: '待成团'
}

const refundStatusMap = {
  0: '无',
  1: '申请中',
  2: '处理中',
  3: '退款成功',
  4: '已拒绝',
  5: '退款失败'
}

const afterSaleStatusMap = {
  0: '无',
  1: '申请中',
  2: '处理中',
  3: '售后完成',
  4: '已驳回'
}

const orderTypeMap = {
  1: '普通订单',
  2: '秒杀订单',
  3: '拼团订单'
}

const activeTab = ref(0)
const activeReviewSubTab = ref(0)
const orders = ref([])
const loading = ref(false)
const refreshing = ref(false)
const loadError = ref('')
const visibleStatusTabs = [...statusTabs, reviewStatusTab]
const emptyOrderCopy = computed(() => {
  const copies = {
    0: ['暂无订单', '下单后的订单会统一显示在这里'],
    1: ['暂无待付款订单', '当前没有需要继续支付的订单'],
    2: ['暂无待发货订单', '已付款订单会在商家发货前显示在这里'],
    3: ['暂无待收货订单', '商家发货后可在这里查看物流进度'],
    4: ['暂无退款或售后订单', '提交退款或售后申请后可在这里查看进度'],
    5: [activeReviewSubTab.value === 0 ? '暂无待评价订单' : '暂无已评价订单', '完成订单后可在这里查看评价状态']
  }
  const [title, description] = copies[activeTab.value] || copies[0]
  return { title, description }
})

const pageInfo = reactive({
  current: 1,
  size: 10,
  total: 0,
  pages: 0
})

function goToShop() {
  uni.switchTab({
    url: '/pages/index/index'
  })
}

function goToDetail(orderId) {
  uni.navigateTo({
    url: `/pages/order/detail?orderId=${orderId}`
  })
}

function formatTime(timeStr) {
  if (!timeStr) {
    return ''
  }

  let formattedTimeStr = timeStr
  if (timeStr.includes(' ') && !timeStr.includes('T')) {
    formattedTimeStr = timeStr.replace(/-/g, '/')
  }

  const date = new Date(formattedTimeStr)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  const seconds = String(date.getSeconds()).padStart(2, '0')

  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`
}

function getOrderTime(order) {
  return formatTime(order.createTime)
}

function switchTab(value) {
  activeTab.value = value
  if (value === 5) {
    activeReviewSubTab.value = 0
  }
  fetchOrders('reset')
}

function switchReviewSubTab(value) {
  activeReviewSubTab.value = value
  fetchOrders('reset')
}

function processOrderData(orderRecords = []) {
  return orderRecords.map((order) => {
    const orderStatus = Number(order.orderStatus)
    const refundStatus = Number(order.refundStatus || 0)
    const afterSaleStatus = Number(order.afterSaleStatus || 0)

    let statusText = statusMap[orderStatus] || '未知状态'
    if (orderStatus === 6 && refundStatus !== 0) {
      statusText = refundStatusMap[refundStatus] || '退款中'
    } else if (orderStatus === 7 && afterSaleStatus !== 0) {
      statusText = afterSaleStatusMap[afterSaleStatus] || '售后中'
    } else if (orderStatus === 4 && !order.isReviewed) {
      statusText = '待评价'
    } else if (orderStatus === 4 && order.isReviewed) {
      statusText = '已完成'
    }

    const processedGoods = (order.items || []).map((item) => ({
      id: item.spuId,
      spuId: item.spuId,
      skuId: item.skuId,
      name: item.spuName,
      spec: item.specs && item.specs.length > 0
        ? item.specs.map((spec) => `${spec.specName}:${spec.optName}`).join(';')
        : item.skuName || '',
      price: parseFloat(item.price),
      quantity: parseInt(item.quantity, 10),
      image: getStoragePreviewUrl(item.spuMainImage) || '/static/logo.png'
    }))

    const totalQuantity = processedGoods.reduce((total, item) => total + item.quantity, 0)
    const itemTotal = processedGoods.reduce((total, item) => total + item.price * item.quantity, 0)
    const totalAmount = Number(order.totalAmount ?? itemTotal)
    const discountAmount = Number(order.discountAmount ?? 0)
    const finalAmount = Number(order.finalAmount ?? Math.max(0, totalAmount - discountAmount))

    return {
      id: order.orderId || order.id,
      orderNo: order.orderNo || '',
      orderType: Number(order.orderType || 1),
      orderTypeText: orderTypeMap[Number(order.orderType || 1)] || '普通订单',
      shopId: order.shopId,
      shopName: order.shopName || `店铺${order.shopId}`,
      orderStatus,
      statusText,
      totalPrice: totalAmount.toFixed(2),
      totalAmount: totalAmount.toFixed(2),
      discountAmount: discountAmount.toFixed(2),
      finalAmount: finalAmount.toFixed(2),
      totalQuantity,
      shippingFee: parseFloat(order.shippingFee || 0),
      createTime: order.createTime,
      paySuccessTime: order.paySuccessTime,
      refundStatus,
      afterSaleStatus,
      isReviewed: !!order.isReviewed,
      goods: processedGoods
    }
  })
}

async function fetchOrders(mode = 'reset') {
  const isReset = mode === 'reset'
  const isRefresh = mode === 'refresh'
  const isMore = mode === 'more'
  const targetCurrent = isMore ? pageInfo.current + 1 : 1
  const previousOrders = orders.value

  if (isReset) {
    orders.value = []
  }
  if (!isMore) {
    loadError.value = ''
  }
  loading.value = true
  try {
    let conditions = ''
    if (activeTab.value === 5) {
      conditions = `isReviewed:eq:${activeReviewSubTab.value}`
    }

    const response = await fetchOrderList(activeTab.value, targetCurrent, pageInfo.size, conditions)

    pageInfo.current = Number(response.current || targetCurrent)
    pageInfo.size = Number(response.size || pageInfo.size)
    pageInfo.total = Number(response.total || 0)
    pageInfo.pages = Number(response.pages || 0)

    const processedOrders = processOrderData(response.records || [])
    if (targetCurrent === 1) {
      orders.value = processedOrders
    } else {
      orders.value = [...orders.value, ...processedOrders]
    }
  } catch (error) {
    console.error('获取订单列表失败:', error)

    if (error.message === 'AUTH_401') {
      return
    }

    if (isMore) {
      uni.showToast({
        title: '加载更多订单失败，请重试',
        icon: 'none'
      })
    } else if (isRefresh && previousOrders.length > 0) {
      orders.value = previousOrders
      uni.showToast({
        title: '刷新订单失败，请稍后重试',
        icon: 'none'
      })
    } else {
      orders.value = []
      pageInfo.current = 1
      pageInfo.total = 0
      pageInfo.pages = 0
      loadError.value = '订单加载失败，请稍后重试'
    }
  } finally {
    loading.value = false
    if (isRefresh) {
      refreshing.value = false
    }
  }
}

function onRefresh() {
  refreshing.value = true
  fetchOrders('refresh')
}

function loadMore() {
  if (loading.value || pageInfo.pages <= 0 || pageInfo.current >= pageInfo.pages) {
    return
  }

  fetchOrders('more')
}

function retryLoad() {
  fetchOrders('reset')
}

function getOrderActions(status, refundStatus = 0, isReviewed = false) {
  const actions = [{ label: '查看详情', value: 'detail', type: 'default' }]

  switch (Number(status)) {
    case 1:
      actions.push(
        { label: '取消订单', value: 'cancel', type: 'default' },
        { label: '付款', value: 'pay', type: 'primary' }
      )
      break
    case 2:
      if (Number(refundStatus) === 0) {
        actions.push({ label: '申请退款', value: 'refund', type: 'default' })
      }
      break
    case 3:
      actions.push({ label: '查看物流', value: 'logistics', type: 'default' })
      if (Number(refundStatus) === 0) {
        actions.push({ label: '申请退款', value: 'refund', type: 'default' })
      }
      actions.push({ label: '确认收货', value: 'confirm', type: 'primary' })
      break
    case 4:
      if (!isReviewed) {
        if (Number(refundStatus) === 0) {
          actions.push({ label: '申请退款', value: 'refund', type: 'default' })
        }
        actions.push({ label: '去评价', value: 'comment', type: 'primary' })
      } else {
        actions.push({ label: '查看评价', value: 'viewReview', type: 'default' })
      }
      break
    case 7:
      break
    case 6:
      if (Number(refundStatus) === 4) {
        actions.push({ label: '再次申请退款', value: 'refund', type: 'primary' })
      }
      break
    default:
      break
  }

  if (Number(refundStatus) !== 0) {
    const primaryIndex = actions.findIndex((action) => action.type === 'primary')
    const refundAction = {
      label: '退款进度',
      value: 'refundDetail',
      type: primaryIndex === -1 ? 'primary' : 'default'
    }
    if (primaryIndex === -1) {
      actions.push(refundAction)
    } else {
      actions.splice(primaryIndex, 0, refundAction)
    }
  }

  return actions
}

function navigateToPayResult(order, payResultType) {
  uni.navigateTo({
    url: `/pages/order/pay-result?orderId=${order.id}&orderNo=${order.orderNo}&payResultType=${payResultType}`
  })
}

function startPayment(paymentData, order) {
  const method = String(paymentData.paymentMethod || paymentData.tradeType || '').toUpperCase()
  if (method === 'WX_H5' || method === 'H5') {
    if (!paymentData.h5Url) {
      uni.showToast({ title: '获取H5支付链接失败，请稍后重试', icon: 'none' })
      return
    }
    if (typeof window === 'undefined') {
      uni.showToast({ title: 'H5支付仅可在H5客户端使用', icon: 'none' })
      return
    }
    window.location.href = paymentData.h5Url
    return
  }
  if (method === 'MOCK' || paymentData.mockPayment === true) {
    mockPayOrder(order.id)
      .then((result) => navigateToPayResult(order, result.paySuccess ? 'success' : 'fail'))
      .catch((error) => uni.showToast({ title: error?.message || '模拟支付失败', icon: 'none' }))
    return
  }

  const payParams = {
    provider: 'wxpay',
    timeStamp: paymentData.timestamp,
    nonceStr: paymentData.nonceStr,
    package: paymentData.packageStr,
    signType: paymentData.signType,
    paySign: paymentData.paySign
  }

  uni.requestPayment({
    ...payParams,
    success: () => {
      uni.showToast({
        title: '支付成功',
        icon: 'success'
      })
      navigateToPayResult(order, 'success')
    },
    fail: (error) => {
      navigateToPayResult(order, error.errMsg === 'requestPayment:fail cancel' ? 'cancel' : 'fail')
    }
  })
}

function refreshCurrentOrders() {
  fetchOrders('refresh')
}

function handleOrderAction(action, order) {
  switch (action) {
    case 'detail':
      goToDetail(order.id)
      break
    case 'pay':
      uni.showLoading({
        title: '加载支付信息中...'
      })
      fetchPaymentInfo(order.id)
        .then((paymentData) => {
          uni.hideLoading()
          startPayment(paymentData, order)
        })
        .catch((error) => {
          uni.hideLoading()
          console.error('获取支付信息失败:', error)
          uni.showToast({
            title: '获取支付信息失败，请稍后重试',
            icon: 'none'
          })
        })
      break
    case 'cancel':
      uni.showModal({
        title: '取消订单',
        content: '确定要取消该订单吗？',
        confirmText: '确定',
        cancelText: '取消',
        success: (res) => {
          if (!res.confirm) {
            return
          }

          uni.showLoading({
            title: '处理中...'
          })
          cancelOrder(order.id)
            .then(() => {
              uni.hideLoading()
              uni.showToast({
                title: '订单已取消',
                icon: 'success'
              })
              refreshCurrentOrders()
            })
            .catch((error) => {
              uni.hideLoading()
              console.error('取消订单失败:', error)
              uni.showToast({
                title: error.message || '取消订单失败',
                icon: 'none'
              })
            })
        }
      })
      break
    case 'refund':
      uni.navigateTo({
        url: `/pages/order/refund-apply?orderId=${order.id}`
      })
      break
    case 'confirm':
      uni.showModal({
        title: '确认收货',
        content: '请确认您已收到商品',
        confirmText: '确认收货',
        cancelText: '取消',
        success: (res) => {
          if (!res.confirm) {
            return
          }

          uni.showLoading({
            title: '处理中...'
          })
          confirmReceive(order.id)
            .then(() => {
              uni.hideLoading()
              uni.showToast({
                title: '已确认收货',
                icon: 'success'
              })
              refreshCurrentOrders()
            })
            .catch((error) => {
              uni.hideLoading()
              console.error('确认收货失败:', error)
              uni.showToast({
                title: error.message || '确认收货失败',
                icon: 'none'
              })
            })
        }
      })
      break
    case 'refundDetail':
      uni.navigateTo({
        url: `/pages/order/refund-detail?orderId=${order.id}`
      })
      break
    case 'logistics':
      uni.navigateTo({
        url: `/pages/order/logistics?orderId=${order.id}`
      })
      break
    case 'comment':
      uni.navigateTo({
        url: `/pages/order/review?orderId=${order.id}`
      })
      break
    case 'viewReview':
      uni.navigateTo({
        url: `/pages/order/review-detail?orderId=${order.id}`
      })
      break
    default:
      break
  }
}

onLoad((options = {}) => {
  if (options.status) {
    activeTab.value = parseInt(options.status, 10)
  }

  fetchOrders('reset')
})

// onLoad 后首次 onShow 会紧接着触发，跳过以免重复请求；后续返回保留列表并静默刷新。
let firstShow = true
onShow(() => {
  if (firstShow) {
    firstShow = false
    return
  }
  if (loading.value) {
    return
  }
  fetchOrders('refresh')
})
</script>

<style scoped>
	/* 全局样式重置 */
	page {
		background-color: var(--ym-paper);
	}

	/* 订单列表容器 */
	.order-list {
		background-color: var(--ym-paper);
		min-height: 100vh;
	}

	/* 订单状态筛选Tab容器 */
	.status-tabs-container {
		height: 80rpx;
		background-color: #fff;
		margin-top: 0;
		box-shadow: 0 2rpx 10rpx rgba(0, 0, 0, 0.05);
		position: sticky;
		top: 0;
		z-index: 90;
		white-space: nowrap;
	}

	/* 订单状态筛选Tab */
	.status-tabs {
		display: flex;
		align-items: center;
		height: 100%;
		min-width: 100%;
	}

	.tab-item {
		flex: none;
		min-width: 120rpx;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 28rpx;
		color: var(--ym-muted);
		position: relative;
		padding: 0 20rpx;
		box-sizing: border-box;
	}

	.tab-item.active {
		color: var(--ym-brand);
	}

	.tab-item.active::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 40rpx;
		height: 4rpx;
		background-color: var(--ym-brand);
		border-radius: 2rpx;
	}

	/* 评价Tab的子Tab */
	.review-sub-tabs {
		display: flex;
		background-color: #fff;
		border-bottom: 1rpx solid var(--ym-line);
		position: sticky;
		top: 80rpx;
		z-index: 80;
	}

	.review-sub-tab-item {
		flex: 1;
		height: 70rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 26rpx;
		color: var(--ym-muted);
		position: relative;
	}

	.review-sub-tab-item.active {
		color: var(--ym-brand);
	}

	.review-sub-tab-item.active::after {
		content: '';
		position: absolute;
		bottom: 0;
		left: 50%;
		transform: translateX(-50%);
		width: 40rpx;
		height: 4rpx;
		background-color: var(--ym-brand);
		border-radius: 2rpx;
	}

	/* 订单内容区域 */
	.order-content {
		padding: 20rpx;
	}

	/* 加载状态 */
	.loading-container {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 60rpx 0;
	}

	.loading-text {
		color: var(--ym-muted);
		font-size: 28rpx;
	}

	/* 空状态 */
	.empty-state {
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		padding: 100rpx 0;
		background-color: #fff;
		border-radius: 12rpx;
	}

	.empty-icon {
		font-size: 120rpx;
		color: var(--ym-line-strong);
		margin-bottom: 30rpx;
	}

	.empty-text {
		color: var(--ym-muted);
		font-size: 28rpx;
		margin-bottom: 40rpx;
	}

	.go-shop-btn {
		width: 200rpx;
		height: 60rpx;
		line-height: 60rpx;
		background-color: var(--ym-brand);
		color: #fff;
		border-radius: 30rpx;
		font-size: 28rpx;
		border: none;
	}

	/* 加载更多状态 */
	.load-more-container {
		text-align: center;
	}

	.loading-more,
	.no-more,
	.load-more {
		display: flex;
		justify-content: center;
		align-items: center;
		padding: 20rpx 0;
	}

	.loading-text,
	.no-more-text,
	.load-more-text {
		font-size: 26rpx;
		color: var(--ym-muted);
	}

	.loading-text {
		color: var(--ym-brand);
	}

	/* 订单项 */
	.order-item {
		background-color: #fff;
		border-radius: 12rpx;
		margin-bottom: 20rpx;
		overflow: hidden;
		box-shadow: 0 2rpx 8rpx rgba(0, 0, 0, 0.03);
	}

	/* 订单头部 */
	.order-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 20rpx;
		border-bottom: 1rpx solid var(--ym-line);
	}

	.shop-info {
		display: flex;
		align-items: center;
	}

	.shop-icon {
		font-size: 32rpx;
		margin-right: 10rpx;
		color: var(--ym-brand);
	}

	.shop-name {
		font-size: 28rpx;
		color: var(--ym-ink);
		font-weight: 500;
	}

	.order-status {
		font-size: 28rpx;
		color: var(--ym-price);
		font-weight: 500;
	}

	/* 订单商品 */
	.order-goods {
		display: flex;
		padding: 20rpx;
		border-bottom: 1rpx solid var(--ym-line);
		cursor: pointer;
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
		color: var(--ym-ink);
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

	/* 订单金额 */
	.order-amount {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		padding: 20rpx;
		border-bottom: 1rpx solid var(--ym-line);
		font-size: 28rpx;
		color: var(--ym-muted);
	}

	.total-price {
		font-size: 32rpx;
		font-weight: bold;
		color: var(--ym-price);
		margin: 0 10rpx;
	}

	.shipping-fee {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	/* 订单时间 */
	.order-time {
		display: flex;
		justify-content: flex-start;
		align-items: center;
		padding: 0 20rpx 20rpx 20rpx;
		font-size: 26rpx;
		color: var(--ym-muted);
		border-bottom: 1rpx solid var(--ym-line);
	}

	.time-label {
		color: var(--ym-muted);
	}

	.time-value {
		color: var(--ym-muted);
		margin-left: 10rpx;
	}

	/* 订单操作按钮 */
	.order-actions {
		display: flex;
		justify-content: flex-end;
		align-items: center;
		padding: 20rpx;
		flex-wrap: wrap;
		gap: 20rpx;
	}

	.action-btn {
		width: 140rpx;
		height: 60rpx;
		line-height: 60rpx;
		border-radius: 30rpx;
		font-size: 26rpx;
		border: 1rpx solid var(--ym-line-strong);
		background-color: #fff;
		color: var(--ym-muted);
	}

	.action-btn.primary {
		background-color: var(--ym-brand);
		color: #fff;
		border: 1rpx solid var(--ym-brand);
	}

	.action-btn.default {
		background-color: #fff;
		color: var(--ym-muted);
		border: 1rpx solid var(--ym-line-strong);
	}
</style>

<style scoped>
page,
.order-list {
  background: var(--ym-paper);
}

.order-list {
  display: flex;
  height: 100vh;
  min-height: 0;
  overflow: hidden;
  flex-direction: column;
}

.order-list.is-empty,
.order-list.is-empty .order-content {
  background: var(--ym-surface);
}

.status-tabs-container {
  height: 88rpx;
  flex: 0 0 88rpx;
  border-bottom: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
  box-shadow: none;
  position: relative;
}

.status-tabs {
  display: flex;
  width: 100%;
  align-items: center;
  justify-content: space-evenly;
  box-sizing: border-box;
}

.tab-item {
  width: auto;
  min-width: auto;
  flex: 0 0 auto;
  padding: 0;
  color: var(--ym-muted);
  font-size: 25rpx;
  white-space: nowrap;
}

.tab-item.active,
.review-sub-tab-item.active,
.loading-text {
  color: var(--ym-brand);
}

.tab-item.active::after,
.review-sub-tab-item.active::after {
  height: 5rpx;
  border-radius: 3rpx;
  background: var(--ym-brand);
}

.review-sub-tabs {
  flex: 0 0 70rpx;
  top: 0;
  border-bottom-color: var(--ym-line);
  position: relative;
}

.review-sub-tab-item {
  color: var(--ym-muted);
}

.review-sub-tab-item.active::after {
  width: 90rpx;
  height: 4rpx;
  border-radius: 2rpx;
}

.order-content {
  height: 0;
  min-height: 0;
  flex: 1;
  box-sizing: border-box;
  padding: 0;
}

.order-item {
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
  box-shadow: none;
}

.empty-state { margin: 24rpx; border: 0; border-radius: 0; background: var(--ym-surface); box-shadow: none; }

.empty-icon-image {
  width: 104rpx;
  height: 104rpx;
  margin-bottom: 28rpx;
}

.go-shop-btn {
  height: 72rpx;
  color: #fff;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
  line-height: 72rpx;
}

.order-header,
.order-goods,
.order-amount,
.order-time {
  position: relative;
  border-bottom: 0;
}

.order-header::after,
.order-goods::after,
.order-amount::after,
.order-time::after {
  position: absolute;
  right: 20rpx;
  bottom: 0;
  left: 20rpx;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.shop-name,
.goods-name {
  color: var(--ym-ink);
}

.shop-icon {
  color: var(--ym-brand);
}

.shop-icon-image {
  width: 32rpx;
  height: 32rpx;
  margin-right: 10rpx;
}

.order-status {
  padding: 6rpx 12rpx;
  color: var(--ym-price);
  border-radius: 8rpx;
  background: var(--ym-price-soft);
  font-size: 22rpx;
}

.goods-image {
  overflow: hidden;
  border-radius: 18rpx;
  background: var(--ym-paper);
}

.goods-spec,
.goods-quantity,
.order-amount,
.order-time,
.shipping-fee,
.no-more-text,
.load-more-text {
  color: var(--ym-muted);
}

.goods-price,
.total-price,
.discount-amount {
  color: var(--ym-price);
}

.order-amount {
  flex-wrap: wrap;
  gap: 4rpx;
  line-height: 1.55;
}

.order-actions {
  gap: 12rpx;
}

.action-btn {
  min-width: 136rpx;
  width: auto;
  height: 64rpx;
  padding: 0 20rpx;
  color: var(--ym-ink-secondary);
  border-color: var(--ym-line-strong);
  border-radius: var(--ym-radius-control);
  background: var(--ym-surface);
  line-height: 64rpx;
}

.action-btn.primary {
  color: #fff;
  border-color: var(--ym-brand);
  background: var(--ym-brand);
}

.action-btn.default {
  color: var(--ym-ink-secondary);
  border-color: var(--ym-line-strong);
  background: var(--ym-surface);
}

.action-btn::after,
.go-shop-btn::after {
  border: 0;
}

.order-content { padding: 0; }

.order-item {
  margin: 20rpx 0 0;
  overflow: visible;
}

.order-header {
  min-height: 92rpx;
  box-sizing: border-box;
  padding: 0 32rpx;
}

.order-header::after,
.order-goods::after,
.order-amount::after,
.order-time::after { display: none; }

.order-meta-row {
  display: flex;
  min-height: 68rpx;
  align-items: center;
  justify-content: space-between;
  padding: 0 32rpx;
  color: var(--ym-muted);
  font-size: 20rpx;
}

.order-no {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.order-type {
  flex: 0 0 auto;
  padding: 5rpx 10rpx;
  border-radius: 8rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.order-type.type-2 { color: var(--ym-price); background: var(--ym-price-soft); }
.order-type.type-3 { color: var(--ym-brand); background: var(--ym-brand-soft); }

.order-status.status-1,
.order-status.status-5,
.order-status.status-8 {
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
}

.order-status.status-2 {
  color: var(--ym-warning);
  background: var(--ym-warning-soft);
}

.order-status.status-3,
.order-status.status-4 {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.order-status.status-6,
.order-status.status-7 {
  color: var(--ym-price);
  background: var(--ym-price-soft);
}

.order-goods {
  min-height: 196rpx;
  box-sizing: border-box;
  padding: 22rpx 32rpx;
  border: 0;
}

.order-goods + .order-goods::before {
  position: absolute;
  top: 0;
  right: 32rpx;
  left: 206rpx;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.goods-image {
  width: 152rpx;
  height: 152rpx;
  margin-right: 22rpx;
}

.goods-name {
  font-size: 26rpx;
  -webkit-line-clamp: 1;
}

.goods-spec { margin-bottom: 12rpx; font-size: 21rpx; }
.goods-price { font-size: 28rpx; }
.goods-quantity { font-size: 20rpx; }

.order-amount {
  min-height: 92rpx;
  box-sizing: border-box;
  padding: 16rpx 32rpx;
  border: 0;
  gap: 12rpx;
  font-size: 20rpx;
}

.total-price { margin: 0; font-size: 26rpx; }

.order-footer {
  display: flex;
  min-height: 100rpx;
  box-sizing: border-box;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  padding: 8rpx 32rpx 24rpx;
}

.order-time {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  font-size: 20rpx;
}

.time-value { margin-left: 0; color: var(--ym-muted); }

.order-actions {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: flex-end;
  margin-left: auto;
  padding: 0;
  gap: 12rpx;
  flex-wrap: wrap;
}

.action-btn {
  flex: 0 0 auto;
  min-width: 116rpx;
  height: 56rpx;
  margin: 0;
  padding: 0 18rpx;
  border-radius: 12rpx;
  font-size: 20rpx;
  line-height: 54rpx;
}
</style>
