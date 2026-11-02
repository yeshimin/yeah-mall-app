<template>
  <view class="review-detail-container" :class="{ 'is-state': loading || loadError }">
    <view v-if="loading" class="review-page-state">评价详情加载中...</view>
    <EmptyState
      v-else-if="loadError"
      icon="close"
      tone="danger"
      title="评价详情加载失败"
      :description="loadError"
      :action-text="orderId ? '重新加载' : '返回订单列表'"
      fill
      @action="handleStateAction"
    />
    <template v-else>
      <view class="review-detail-content-v2">
        <view class="review-detail-meta-v2">
          <view>
            <text>订单编号</text>
            <text class="mono">{{ orderDetail.orderNo }}</text>
          </view>
          <view>
            <text v-if="orderDetail.isAnonymous" class="review-anonymous-tag">匿名评价</text>
            <text>{{ formatTime(orderDetail.reviewTime) }}</text>
          </view>
        </view>

        <view class="review-detail-shop-v2">
          <view class="review-detail-section-head">
            <text>店铺评分</text>
            <text>本次购物体验</text>
          </view>
          <view v-for="rate in shopRatingItems" :key="rate.field" class="review-detail-shop-row">
            <text>{{ rate.label }}</text>
            <RatingStars :value="Number(orderDetail[rate.field] || 0)" :size="32" :gap="5" />
            <text>{{ orderDetail[rate.field] }}分</text>
          </view>
        </view>

        <view
          v-for="item in orderDetail.items"
          :key="item.id"
          class="review-detail-item-v2"
        >
          <view class="review-detail-product-v2">
            <image :src="getImageUrl(item.spuMainImage)" mode="aspectFill" />
            <view>
              <text>{{ item.spuName }}</text>
              <text>{{ getSpecString(item.specs) || '默认规格' }}</text>
            </view>
          </view>

          <view class="review-detail-score-v2">
            <RatingStars :value="Number(item.overallRating || 0)" :size="32" :gap="5" />
            <text>{{ getRatingText(item.overallRating) }}</text>
          </view>
          <text class="review-detail-copy-v2">{{ item.content || '未填写评价内容' }}</text>

          <view v-if="item.images && item.images.length" class="review-detail-images-v2">
            <image
              v-for="(image, imageIndex) in item.images"
              :key="`${image}-${imageIndex}`"
              :src="getImageUrl(image)"
              mode="aspectFill"
              @click="previewImage(item.images, imageIndex)"
            />
          </view>

          <view v-if="item.replies && item.replies.length" class="review-detail-thread-v2">
            <view
              v-for="reply in item.replies"
              :key="reply.id"
              class="review-detail-reply-row"
              :class="String(reply.senderType) === '1' ? 'buyer' : 'merchant'"
            >
              <view>
                <view class="review-detail-reply-role">
                  <view class="review-detail-reply-dot" />
                  <text>{{ String(reply.senderType) === '1' ? '我的回复' : '商家回复' }}</text>
                </view>
                <text class="review-detail-reply-time">{{ formatTime(reply.updateTime || reply.createTime) }}</text>
              </view>
              <text>{{ reply.content }}</text>
            </view>
          </view>

          <view v-if="item.canReply || editingReplyIds[item.id]" class="review-detail-editor-v2">
            <textarea
              v-model="replyDrafts[item.id]"
              maxlength="500"
              :placeholder="editingReplyIds[item.id] ? '修改你的最新回复' : '回复商家，继续沟通使用体验'"
            />
            <view>
              <text>{{ (replyDrafts[item.id] || '').length }}/500</text>
              <view class="review-detail-editor-actions">
                <button v-if="editingReplyIds[item.id]" class="secondary" @click="cancelEditReply(item)">取消</button>
                <button
                  :loading="replyingReviewId === item.id"
                  :disabled="replyingReviewId === item.id"
                  @click="submitReply(item)"
                >{{ editingReplyIds[item.id] ? '保存修改' : '发表回复' }}</button>
              </view>
            </view>
          </view>
          <view v-else-if="item.canEditReply" class="review-detail-edit-ready-v2">
            <text>你已回复，可修改最新回复</text>
            <button @click="startEditReply(item)">修改回复</button>
          </view>
          <view v-else-if="item.replyStatusText" class="review-detail-waiting-v2">
            <AppIcon name="clock" tone="muted" :size="30" />
            <text>{{ item.replyStatusText }}</text>
          </view>
        </view>

        <EmptyState
          v-if="!orderDetail.items || orderDetail.items.length === 0"
          icon="message"
          title="暂无评价信息"
          description="评价发布后会显示在这里"
          fill
        />
        <ListBoundary v-else text="没有更多评价内容了" />
      </view>
    </template>
  </view>
</template>

<script setup>
import { reactive, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import RatingStars from '@/components/rating-stars.vue'
import { fetchOrderReviewDetail, replyProductReview } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const orderId = ref('')
const orderDetail = ref(null)
const replyingReviewId = ref('')
const replyDrafts = reactive({})
const editingReplyIds = reactive({})
const loading = ref(true)
const loadError = ref('')
const shopRatingItems = [
  { field: 'descriptionRating', label: '描述相符' },
  { field: 'deliveryRating', label: '物流服务' },
  { field: 'serviceRating', label: '服务态度' }
]

function formatTime(timeStr) {
  if (!timeStr) return ''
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
  return `${year}-${month}-${day} ${hours}:${minutes}`
}

function getImageUrl(path) {
  return getStoragePreviewUrl(path) || '/static/logo.png'
}

function getSpecString(specs) {
  if (!specs || !specs.length) return ''
  return specs.map((spec) => `${spec.specName}:${spec.optName}`).join('; ')
}

function getRatingText(rating) {
  return ['', '很差', '较差', '一般', '满意', '非常满意'][Number(rating) || 0] || '未评价'
}

function handleStateAction() {
  if (orderId.value) {
    loadOrderReviewDetail()
  } else {
    goOrderList()
  }
}

function previewImage(images, current) {
  const urls = images.map((img) => getImageUrl(img))
  uni.previewImage({
    urls,
    current: urls[current]
  })
}

function loadOrderReviewDetail() {
  loading.value = true
  loadError.value = ''
  uni.showLoading({ title: '加载中...' })
  fetchOrderReviewDetail(orderId.value)
    .then((data) => {
      orderDetail.value = {
        orderNo: data.orderNo,
        reviewTime: data.reviewTime,
        isAnonymous: data.isAnonymous,
        descriptionRating: data.descriptionRating,
        deliveryRating: data.deliveryRating,
        serviceRating: data.serviceRating,
        items: (data.items || []).map((item) => {
          const replies = item.replies || []
          return {
            ...item,
            replies,
            overallRating: item.overallRating,
            images: item.images || []
          }
        })
      }
      Object.keys(replyDrafts).forEach((key) => delete replyDrafts[key])
      Object.keys(editingReplyIds).forEach((key) => delete editingReplyIds[key])
      uni.hideLoading()
      loading.value = false
    })
    .catch((error) => {
      uni.hideLoading()
      console.error('获取订单评价详情失败', error)
      loadError.value = error?.message || '评价详情加载失败，请稍后重试'
      loading.value = false
    })
}

function goOrderList() {
  uni.redirectTo({ url: '/pages/order/list' })
}

async function submitReply(item) {
  const content = (replyDrafts[item.id] || '').trim()
  if (!content) {
    uni.showToast({ title: '请输入回复内容', icon: 'none' })
    return
  }
  replyingReviewId.value = item.id
  try {
    await replyProductReview({ id: item.id, replyContent: content })
    uni.showToast({ title: editingReplyIds[item.id] ? '回复已修改' : '回复成功', icon: 'success' })
    delete replyDrafts[item.id]
    delete editingReplyIds[item.id]
    loadOrderReviewDetail()
  } catch (error) {
    uni.showToast({ title: error.message || '回复失败', icon: 'none' })
  } finally {
    replyingReviewId.value = ''
  }
}

function startEditReply(item) {
  const latestReply = item.replies?.[item.replies.length - 1]
  replyDrafts[item.id] = latestReply?.content || ''
  editingReplyIds[item.id] = true
}

function cancelEditReply(item) {
  delete replyDrafts[item.id]
  delete editingReplyIds[item.id]
}

onLoad((options = {}) => {
  if (options.orderId) {
    orderId.value = options.orderId
    loadOrderReviewDetail()
  } else {
    loading.value = false
    loadError.value = '订单参数错误，暂时无法查看评价详情'
  }
})
</script>

<style scoped>
	.review-detail-container {
		min-height: 100vh;
		background-color: var(--ym-paper);
		padding-bottom: 30rpx;
	}

	.review-page-state {
		display: flex;
		min-height: 60vh;
		align-items: center;
		justify-content: center;
		flex-direction: column;
		gap: 20rpx;
		padding: 48rpx;
		color: var(--ym-muted);
		font-size: 26rpx;
		text-align: center;
	}

	.review-state-action {
		padding: 14rpx 32rpx;
		border-radius: 999rpx;
		color: #fff;
		background: var(--ym-brand);
	}

	.order-info {
		background-color: #fff;
		padding: 20rpx 30rpx;
		margin-bottom: 20rpx;
	}

	.order-header {
		margin-bottom: 10rpx;
	}

	.order-label {
		font-size: 28rpx;
		color: var(--ym-muted);
	}

	.order-value {
		font-size: 28rpx;
		color: var(--ym-ink);
	}

	.order-time {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.order-review {
		background-color: #fff;
		padding: 20rpx 30rpx;
		margin-bottom: 20rpx;
	}

	.review-header {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.header-title {
		font-size: 30rpx;
		color: var(--ym-ink);
		font-weight: bold;
	}

	.anonymous-tag {
		font-size: 24rpx;
		color: var(--ym-muted);
		background-color: var(--ym-surface-subtle);
		padding: 5rpx 15rpx;
		border-radius: 15rpx;
	}

	.sub-rates {
		margin-bottom: 20rpx;
	}

	.rate-row {
		display: flex;
		align-items: center;
		margin-bottom: 15rpx;
	}

	.label {
		font-size: 28rpx;
		color: var(--ym-ink);
		margin-right: 20rpx;
		width: 140rpx;
	}

	.stars {
		display: flex;
		margin-right: 20rpx;
	}

	.star-icon {
		font-size: 36rpx;
		color: var(--ym-line-strong);
		margin-right: 5rpx;
	}

	.star-icon.active {
		color: var(--ym-rating);
	}

	.rate-score {
		font-size: 28rpx;
		color: var(--ym-muted);
	}

	.goods-reviews {
		background-color: #fff;
		padding-bottom: 20rpx;
	}

	.review-section-header {
		padding: 20rpx 30rpx;
		border-bottom: 1rpx solid var(--ym-line);
	}

	.section-title {
		font-size: 30rpx;
		color: var(--ym-ink);
		font-weight: bold;
	}

	.goods-review-item {
		padding: 20rpx 30rpx;
	}

	.goods-info {
		display: flex;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.goods-image {
		width: 120rpx;
		height: 120rpx;
		border-radius: 8rpx;
		margin-right: 20rpx;
		background-color: #f9f9f9;
	}

	.goods-details {
		flex: 1;
	}

	.goods-name {
		font-size: 28rpx;
		color: var(--ym-ink);
		margin-bottom: 10rpx;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.goods-spec {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.review-content {
		margin-left: 140rpx;
	}

	.overall-rating {
		margin-bottom: 15rpx;
	}

	.rating-text {
		font-size: 26rpx;
		color: var(--ym-brand);
		font-weight: bold;
	}

	.review-text {
		background-color: #f9f9f9;
		padding: 20rpx;
		border-radius: 8rpx;
		margin-bottom: 20rpx;
	}

	.review-text text {
		font-size: 26rpx;
		color: var(--ym-ink-secondary);
		line-height: 1.5;
	}

	.review-images {
		margin-bottom: 20rpx;
	}

	.image-list {
		display: flex;
		flex-wrap: wrap;
	}

	.review-image-slot {
		width: 160rpx;
		height: 160rpx;
		border-radius: 8rpx;
		margin-right: 15rpx;
		margin-bottom: 15rpx;
		overflow: hidden;
		background-color: #f1f1f1;
	}

	.review-image {
		width: 100%;
		height: 100%;
	}

	.review-replies {
		margin-top: 12rpx;
	}

	.review-reply-item {
		margin-top: 10rpx;
		padding: 16rpx;
		border-radius: 8rpx;
		background-color: var(--ym-surface-subtle);
		font-size: 24rpx;
		color: var(--ym-muted);
		line-height: 1.5;
	}

	.reply-label {
		color: var(--ym-ink);
		font-weight: bold;
	}

	.reply-status {
		display: block;
		margin-top: 12rpx;
		font-size: 22rpx;
		color: var(--ym-muted);
	}

	.reply-editor {
		display: flex;
		align-items: center;
		margin-top: 16rpx;
		padding: 12rpx;
		background-color: #f7f7f7;
		border-radius: 8rpx;
	}

	.reply-input {
		flex: 1;
		height: 60rpx;
		padding: 0 16rpx;
		background-color: #fff;
		border-radius: 6rpx;
		font-size: 24rpx;
	}

	.reply-button {
		margin-left: 12rpx;
		padding: 0 20rpx;
		font-size: 24rpx;
		line-height: 60rpx;
		color: #fff;
		background-color: var(--ym-brand);
		border-radius: 6rpx;
	}

	.divider {
		height: 1rpx;
		background-color: var(--ym-line);
		margin: 20rpx -30rpx;
	}

	.empty-review {
		background-color: #fff;
		padding: 100rpx 30rpx;
		display: flex;
		justify-content: center;
		align-items: center;
		margin-top: 50rpx;
	}

	.empty-text {
		font-size: 28rpx;
		color: var(--ym-muted);
	}

	/* Unified review detail finish. Keep the existing structure and business bindings intact. */
	.review-detail-container {
		min-height: 100vh;
		box-sizing: border-box;
		padding: 0 0 40rpx;
		background: var(--ym-paper);
	}

	.order-info,
	.order-review,
	.goods-reviews,
	.empty-review {
		margin: 0 0 var(--ym-section-gap);
		padding: 28rpx 32rpx;
		border: 0;
		border-radius: 0;
		background: var(--ym-surface);
	}

	.order-label,
	.order-time,
	.rate-score,
	.goods-spec,
	.reply-status,
	.empty-text {
		color: var(--ym-muted);
	}

	.order-value,
	.header-title,
	.section-title,
	.goods-name {
		color: var(--ym-ink);
	}

	.anonymous-tag {
		padding: 6rpx 14rpx;
		color: var(--ym-muted);
		border-radius: 8rpx;
		background: var(--ym-surface-subtle);
	}

	.star-icon {
		color: #d8dfda;
	}

	.star-icon.active {
		color: var(--ym-rating);
	}

	.goods-reviews {
		padding: 0;
		overflow: hidden;
	}

	.review-section-header {
		padding: 24rpx 26rpx;
		border-bottom-color: var(--ym-line);
	}

	.goods-review-item {
		padding: 26rpx;
	}

	.goods-image {
		border-radius: var(--ym-radius-control);
		background: #edf1ee;
	}

	.review-text {
		padding: 20rpx;
		border-radius: var(--ym-radius-control);
		background: var(--ym-surface-subtle);
	}

	.review-text text {
		color: var(--ym-ink-secondary);
		line-height: 1.6;
	}

	.image-list {
		gap: 14rpx;
	}

	.review-image-slot {
		margin: 0;
		border: 1rpx solid var(--ym-line);
		border-radius: var(--ym-radius-control);
		background: #edf1ee;
	}

	.review-reply-item {
		padding: 18rpx;
		color: var(--ym-ink-secondary);
		border-radius: var(--ym-radius-control);
		background: var(--ym-brand-soft);
		line-height: 1.55;
	}

	.reply-label {
		color: var(--ym-brand);
	}

	.reply-editor {
		display: grid;
		grid-template-columns: minmax(0, 1fr) 116rpx;
		gap: 12rpx;
		padding: 12rpx;
		border-radius: var(--ym-radius-control);
		background: var(--ym-surface-subtle);
	}

	.reply-input {
		width: 100%;
		height: 68rpx;
		box-sizing: border-box;
		padding: 0 16rpx;
		border: 1rpx solid var(--ym-line);
		border-radius: 12rpx;
		background: #fff;
	}

	.reply-button {
		width: 116rpx;
		height: 68rpx;
		margin: 0;
		padding: 0;
		border-radius: 12rpx;
		background: var(--ym-brand);
		line-height: 68rpx;
	}

	.divider {
		margin: 24rpx -26rpx 0;
		background: var(--ym-line);
	}

	.empty-review {
		min-height: 240rpx;
		box-sizing: border-box;
	}

	@media (max-width: 360px) {
		.review-content {
			margin-left: 0;
		}
	}
</style>

<style scoped>
.review-detail-container {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 0;
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.review-detail-container.is-state {
  background: var(--ym-surface);
}

.review-page-state {
  min-height: 100vh;
  background: var(--ym-surface);
}

.review-detail-content-v2 {
  padding-bottom: 32rpx;
}

.review-detail-meta-v2 {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 32rpx;
  background: var(--ym-surface);
}

.review-detail-meta-v2 > view {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 10rpx;
}

.review-detail-meta-v2 > view:last-child {
  align-items: flex-end;
  flex: 0 0 auto;
}

.review-detail-meta-v2 text:first-child,
.review-detail-meta-v2 > view:last-child > text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-detail-meta-v2 .mono {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 24rpx;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-anonymous-tag {
  padding: 6rpx 14rpx;
  border-radius: 10rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 20rpx;
}

.review-detail-shop-v2 {
  margin-top: 16rpx;
  padding: 30rpx 32rpx 34rpx;
  background: var(--ym-surface);
}

.review-detail-section-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 14rpx;
}

.review-detail-section-head text:first-child {
  color: var(--ym-ink);
  font-size: 28rpx;
  font-weight: 700;
}

.review-detail-section-head text:last-child {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-detail-shop-row {
  display: grid;
  min-height: 80rpx;
  grid-template-columns: 144rpx minmax(0, 1fr) 76rpx;
  align-items: center;
}

.review-detail-shop-row > text:first-child {
  color: var(--ym-ink-secondary);
  font-size: 24rpx;
}

.review-detail-shop-row > text:last-child {
  color: var(--ym-muted);
  font-size: 21rpx;
  text-align: right;
}

.review-detail-item-v2 {
  margin-top: 16rpx;
  padding: 30rpx 32rpx 36rpx;
  background: var(--ym-surface);
}

.review-detail-product-v2 {
  display: grid;
  grid-template-columns: 144rpx minmax(0, 1fr);
  align-items: center;
  gap: 22rpx;
}

.review-detail-product-v2 > image {
  width: 144rpx;
  height: 128rpx;
  border-radius: 20rpx;
  background: var(--ym-surface-subtle);
}

.review-detail-product-v2 > view {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 12rpx;
}

.review-detail-product-v2 text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-detail-product-v2 text:first-child {
  color: var(--ym-ink);
  font-size: 27rpx;
  font-weight: 600;
}

.review-detail-product-v2 text:last-child {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.review-detail-score-v2 {
  display: flex;
  align-items: center;
  gap: 18rpx;
  margin-top: 26rpx;
}

.review-detail-score-v2 > text {
  color: var(--ym-brand);
  font-size: 21rpx;
  font-weight: 600;
}

.review-detail-copy-v2 {
  display: block;
  margin-top: 24rpx;
  color: var(--ym-ink-secondary);
  font-size: 25rpx;
  line-height: 1.65;
}

.review-detail-images-v2 {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 16rpx;
  margin-top: 24rpx;
}

.review-detail-images-v2 image {
  width: 100%;
  height: 176rpx;
  border-radius: 20rpx;
  background: var(--ym-surface-subtle);
}

.review-detail-thread-v2 {
  margin-top: 28rpx;
  overflow: hidden;
  border-radius: 20rpx;
  background: var(--ym-surface-subtle);
}

.review-detail-reply-row {
  position: relative;
  padding: 20rpx 22rpx;
  background: transparent;
}

.review-detail-reply-row + .review-detail-reply-row {
  border-top: 0;
}

.review-detail-reply-row + .review-detail-reply-row::before {
  position: absolute;
  top: 0;
  right: 22rpx;
  left: 22rpx;
  height: 1rpx;
  background: var(--ym-line);
  content: '';
}

.review-detail-reply-row.merchant,
.review-detail-reply-row.buyer {
  background: transparent;
}

.review-detail-reply-row > view {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.review-detail-reply-role {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.review-detail-reply-role text {
  color: var(--ym-ink-secondary);
  font-size: 22rpx;
  font-weight: 700;
}

.review-detail-reply-dot {
  width: 12rpx;
  height: 12rpx;
  flex: 0 0 12rpx;
  border-radius: 50%;
  background: var(--ym-muted);
}

.review-detail-reply-row.merchant .review-detail-reply-role text {
  color: var(--ym-brand);
}

.review-detail-reply-row.merchant .review-detail-reply-dot {
  background: var(--ym-brand);
}

.review-detail-reply-time {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-detail-reply-row > text {
  display: block;
  margin-top: 12rpx;
  color: var(--ym-ink-secondary);
  font-size: 23rpx;
  line-height: 1.55;
}

.review-detail-editor-v2 {
  margin-top: 28rpx;
  padding: 20rpx;
  border-radius: 20rpx;
  background: var(--ym-surface-subtle);
}

.review-detail-editor-v2 textarea {
  width: 100%;
  height: 132rpx;
  box-sizing: border-box;
  padding: 16rpx 18rpx;
  color: var(--ym-ink-secondary);
  background: transparent;
  font-size: 23rpx;
  line-height: 1.55;
}

.review-detail-editor-v2 > view {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-top: 14rpx;
}

.review-detail-editor-v2 > view > text {
  color: var(--ym-muted);
  font-size: 20rpx;
}

.review-detail-editor-actions {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.review-detail-editor-v2 button {
  min-width: 164rpx;
  height: 64rpx;
  margin: 0;
  padding: 0 24rpx;
  color: #fff;
  border: 0;
  border-radius: 16rpx;
  background: var(--ym-brand);
  font-size: 22rpx;
  font-weight: 600;
  line-height: 64rpx;
}

.review-detail-editor-v2 button::after {
  border: 0;
}

.review-detail-editor-v2 button.secondary {
  min-width: 112rpx;
  color: var(--ym-ink-secondary);
  background: var(--ym-surface);
}

.review-detail-edit-ready-v2 {
  display: flex;
  min-height: 76rpx;
  align-items: center;
  justify-content: space-between;
  margin-top: 28rpx;
  padding: 0 20rpx;
  border-radius: 18rpx;
  color: var(--ym-muted);
  background: var(--ym-surface-subtle);
  font-size: 21rpx;
}

.review-detail-edit-ready-v2 button {
  height: 56rpx;
  margin: 0;
  padding: 0 20rpx;
  color: var(--ym-brand);
  border: 0;
  background: transparent;
  font-size: 21rpx;
  line-height: 56rpx;
}

.review-detail-edit-ready-v2 button::after {
  border: 0;
}

.review-detail-waiting-v2 {
  display: flex;
  align-items: center;
  gap: 14rpx;
  margin-top: 28rpx;
  padding: 20rpx;
  color: var(--ym-muted);
  border-radius: 18rpx;
  background: var(--ym-surface-subtle);
  font-size: 21rpx;
}

.review-detail-content-v2 :deep(.list-boundary) {
  margin: 0 32rpx;
}
</style>
