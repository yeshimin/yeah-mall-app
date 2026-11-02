<template>
	<view class="reviews-container" :class="{ 'is-empty': !loading && !list.length }">
		<view class="review-summary">
			<view class="review-rate">
				<text class="review-rate-value">{{ goodRate == null ? '--' : goodRate }}<text v-if="goodRate != null">%</text></text>
				<text>好评率</text>
			</view>
			<view class="review-stat"><text>{{ allCount == null ? '--' : allCount }}</text><text>全部评价</text></view>
			<view class="review-stat"><text>{{ picCount == null ? '--' : picCount }}</text><text>有图评价</text></view>
		</view>

		<view class="review-filter">
			<view
				v-for="item in filterOptions"
				:key="item.value"
				class="filter-item"
				:class="{ active: currentType === item.value }"
				@click="switchType(item.value)"
			>{{ item.label }}</view>
		</view>

		<view class="reviews-list">
			<view class="review-item" v-for="(item, index) in list" :key="item.id">
				<view class="user-info">
					<image class="avatar" :src="item.userAvatar || '/static/logo.png'" mode="aspectFill"></image>
					<text class="nickname">{{ item.userName || '匿名用户' }}</text>
					<text class="time">{{ formatDate(item.createTime) }}</text>
			</view>
				<RatingStars class="stars" :value="Number(item.rate || 0)" :size="24" :gap="4" />
				
				<view class="review-content">{{ item.content || '此用户没有填写评价。' }}</view>
				
				<view class="review-images" v-if="item.images && item.images.length">
					<view
						v-for="(img, imgIndex) in item.images" 
						:key="imgIndex"
						class="review-image-slot"
					>
						<image
							:src="getImageUrl(img)"
							mode="aspectFill"
							class="review-img"
							@click="previewImage(item.images, imgIndex)"
						></image>
					</view>
				</view>
				
				<view class="review-replies" v-if="item.replies && item.replies.length">
					<view v-for="reply in item.replies" :key="reply.id" class="review-reply-item" :class="String(reply.senderType) === '1' ? 'buyer' : 'merchant'">
						<view class="reply-copy"><text class="reply-label">{{ reply.senderType === 1 ? '买家回复：' : '商家回复：' }}</text><text class="reply-content">{{ reply.content }}</text></view>
						<text class="reply-time">{{ formatDate(reply.updateTime || reply.createTime) }}</text>
					</view>
				</view>

				<view class="sku-info" v-if="item.skuInfo">规格：{{ item.skuInfo }}</view>
				<view v-if="index < list.length - 1" class="review-item-divider"></view>
			</view>

			<EmptyState
				v-if="!loading && !list.length"
				icon="message"
				title="暂无相关评价"
				description="切换筛选条件后再看看"
				fill
			/>
			<view v-if="loading" class="loading-more">加载中...</view>
			<ListBoundary v-if="!loading && noMore && list.length" text="没有更多评价了" />
		</view>
	</view>
</template>

<script setup>
import { ref } from 'vue'
import { onLoad, onReachBottom } from '@dcloudio/uni-app'
import EmptyState from '@/components/empty-state.vue'
import ListBoundary from '@/components/list-boundary.vue'
import RatingStars from '@/components/rating-stars.vue'
import { fetchProductReviews, fetchReviewSummary } from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'

const productId = ref('')
const currentType = ref('all')
const list = ref([])
const allCount = ref(null)
const picCount = ref(null)
const goodRate = ref(null)
const page = ref(1)
const loading = ref(false)
const noMore = ref(false)
const filterOptions = [
  { label: '全部', value: 'all' },
  { label: '有图', value: 'pic' },
  { label: '好评', value: 'good' }
]

function switchType(type) {
  if (currentType.value === type) {
    return
  }

  currentType.value = type
  loadData(true)
}

function loadData(refresh = false) {
  if (refresh) {
    page.value = 1
    list.value = []
    noMore.value = false
  }

  if (loading.value || noMore.value) {
    return
  }

  loading.value = true
  fetchProductReviews(productId.value, {
    current: page.value,
    size: 10,
    hasImage: currentType.value === 'pic' ? true : undefined,
    goodOnly: currentType.value === 'good' ? true : undefined
  })
    .then((res) => {
      const filteredTotal = Number(res.total || 0)

      const records = (res.records || []).map((item) => {
        const replies = item.replies || []
        return {
          ...item,
          replies,
          userName: item.nickname,
          userAvatar: item.avatar,
          rate: item.overallRating,
          skuInfo: item.skuName
        }
      })
      if (records.length > 0) {
        list.value = [...list.value, ...records]
        page.value += 1
        noMore.value = list.value.length >= filteredTotal
      } else {
        noMore.value = true
      }
    })
    .catch(() => {
      uni.showToast({
        title: '加载失败',
        icon: 'none'
      })
    })
    .finally(() => {
      loading.value = false
    })
}

function loadMore() {
  loadData()
}

function loadSummary() {
  fetchReviewSummary(productId.value)
    .then((summary) => {
      allCount.value = Number(summary.totalCount || 0)
      picCount.value = Number(summary.imageCount || 0)
      goodRate.value = Number(summary.goodRate || 0)
    })
    .catch(() => {})
}

function previewImage(urls, current) {
  const previewUrls = urls.map((url) => getImageUrl(url))
  uni.previewImage({
    urls: previewUrls,
    current: previewUrls[current]
  })
}

/**
 * 将评价图片的文件标识转换为可访问的预览地址。
 */
function getImageUrl(fileKey) {
  return getStoragePreviewUrl(fileKey) || '/static/logo.png'
}

function formatDate(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 10)
}

onLoad((options = {}) => {
  if (options.productId) {
    productId.value = options.productId
    loadSummary()
    loadData(true)
  }
})

onReachBottom(loadMore)
</script>

<style scoped>
	.reviews-container {
		display: flex;
		flex-direction: column;
		height: 100vh;
		background: var(--ym-paper);
	}

	.reviews-container.is-empty,
	.reviews-container.is-empty .reviews-list {
		background: var(--ym-surface);
	}

	.reviews-header {
		background: var(--ym-surface);
		padding: 20rpx;
		margin-bottom: 0;
		position: sticky;
		top: 0;
		z-index: 10;
		border-bottom: 1rpx solid var(--ym-line);
	}

	.tags-row {
		display: flex;
		flex-wrap: wrap;
	}

	.tag-item {
		padding: 10rpx 24rpx;
		color: var(--ym-ink-secondary);
		background: var(--ym-brand-soft);
		border-radius: 30rpx;
		font-size: 24rpx;
		margin-right: 20rpx;
		margin-bottom: 10rpx;
		transition: all 0.3s;
	}

	.tag-item.active {
		color: #fff;
		background: var(--ym-brand);
	}

	.reviews-list {
		flex: 1;
		height: 0; /* Important for scroll-view in flex layout */
		box-sizing: border-box;
		padding: 20rpx 0 40rpx;
	}

	.review-item {
		margin: 0 24rpx 16rpx;
		padding: 30rpx;
		border: 1rpx solid var(--ym-line);
		border-radius: var(--ym-radius-card);
		background: var(--ym-surface);
	}

	.user-info {
		display: flex;
		align-items: center;
		margin-bottom: 20rpx;
	}

	.avatar {
		width: 64rpx;
		height: 64rpx;
		border-radius: 12rpx;
		margin-right: 20rpx;
		background: var(--ym-brand-soft);
	}

	.user-detail {
		flex: 1;
	}

	.nickname {
		font-size: 28rpx;
		color: var(--ym-ink);
		margin-bottom: 6rpx;
		display: block;
	}

	.stars {
		display: flex;
	}

	.star-icon {
		font-size: 24rpx;
		color: var(--ym-line-strong);
		margin-right: 4rpx;
	}

	.star-icon.active {
		color: var(--ym-rating);
	}

	.time {
		font-size: 24rpx;
		color: var(--ym-muted);
	}

	.review-content {
		font-size: 28rpx;
		color: var(--ym-ink-secondary);
		line-height: 1.5;
		margin-bottom: 20rpx;
	}

	.review-images {
		display: flex;
		flex-wrap: wrap;
		margin-bottom: 10rpx;
	}

	.review-image-slot {
		width: 220rpx;
		height: 220rpx;
		margin-right: 15rpx;
		margin-bottom: 15rpx;
		border-radius: 8rpx;
		overflow: hidden;
		background: var(--ym-paper);
	}
    
    .review-image-slot:nth-child(3n) {
        margin-right: 0;
    }

	.review-img {
		width: 100%;
		height: 100%;
	}

	.sku-info {
		font-size: 24rpx;
		color: var(--ym-muted);
		margin-bottom: 20rpx;
	}

	.review-replies {
		margin-top: 12rpx;
	}

	.review-reply-item {
		background: var(--ym-brand-soft);
		padding: 20rpx;
		border-radius: 8rpx;
		font-size: 26rpx;
		line-height: 1.4;
		margin-top: 10rpx;
	}

	.reply-label {
		color: var(--ym-brand);
		font-weight: bold;
	}

	.reply-content {
		color: var(--ym-ink-secondary);
	}

	.reply-time {
		display: block;
		margin-top: 8rpx;
		font-size: 22rpx;
		color: var(--ym-muted);
	}

	.loading-more {
		text-align: center;
		padding: 30rpx;
		color: var(--ym-muted);
		font-size: 24rpx;
	}

	/* 与已确认原型保持一致的白色连续评价列表。 */
	.reviews-container {
		display: block;
		height: auto;
		min-height: 100vh;
		background: var(--ym-surface);
	}

	.review-summary {
		display: grid;
		min-height: 208rpx;
		grid-template-columns: 1.25fr 1fr 1fr;
		align-items: center;
		box-sizing: border-box;
		padding: 36rpx 32rpx;
		border-bottom: 16rpx solid var(--ym-paper);
		background: var(--ym-surface);
	}

	.review-rate,
	.review-stat {
		display: flex;
		align-items: center;
		justify-content: center;
		flex-direction: column;
		gap: 10rpx;
	}

	.review-rate {
		align-items: flex-start;
	}

	.review-rate-value {
		color: var(--ym-brand);
		font-size: 60rpx;
		font-weight: 700;
		line-height: 1;
	}

	.review-rate-value text {
		font-size: 26rpx;
	}

	.review-rate > text:last-child,
	.review-stat > text:last-child {
		color: var(--ym-muted);
		font-size: 22rpx;
	}

	.review-stat > text:first-child {
		color: var(--ym-ink);
		font-size: 34rpx;
		font-weight: 700;
	}

	.review-filter {
		display: flex;
		gap: 16rpx;
		padding: 24rpx 32rpx;
		border-bottom: 1rpx solid var(--ym-line);
		background: var(--ym-surface);
	}

	.filter-item {
		display: flex;
		min-width: 128rpx;
		height: 68rpx;
		align-items: center;
		justify-content: center;
		box-sizing: border-box;
		padding: 0 28rpx;
		border-radius: 34rpx;
		color: var(--ym-muted);
		background: var(--ym-surface-subtle);
		font-size: 24rpx;
	}

	.filter-item.active {
		color: var(--ym-brand);
		background: var(--ym-brand-soft);
		font-weight: 700;
	}

	.reviews-list {
		height: auto;
		padding: 0 0 40rpx;
		background: var(--ym-surface);
	}

	.review-item {
		position: relative;
		margin: 0;
		padding: 32rpx;
		border: 0;
		border-radius: 0;
		background: var(--ym-surface);
	}

	.review-item-divider {
		position: absolute;
		right: 32rpx;
		bottom: 0;
		left: 128rpx;
		height: 2rpx;
		background: var(--ym-line);
	}

	.user-info {
		display: grid;
		grid-template-columns: 76rpx minmax(0, 1fr) auto;
		align-items: center;
		gap: 20rpx;
		margin-bottom: 0;
	}

	.avatar {
		width: 76rpx;
		height: 76rpx;
		margin-right: 0;
	}

	.nickname {
		display: block;
		overflow: hidden;
		margin-bottom: 0;
		color: var(--ym-ink);
		font-size: 26rpx;
		font-weight: 600;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	.time {
		color: var(--ym-muted);
		font-size: 22rpx;
		white-space: nowrap;
	}

	.stars,
	.review-content,
	.review-images,
	.review-replies,
	.sku-info {
		margin-left: 96rpx;
	}

	.stars {
		display: flex;
		margin-top: 20rpx;
	}

	.star-icon {
		margin-right: 4rpx;
		color: #d5dcd7;
		font-size: 26rpx;
	}

	.star-icon.active {
		color: var(--ym-rating);
	}

	.review-content {
		margin-top: 16rpx;
		margin-bottom: 0;
		color: var(--ym-ink-secondary);
		font-size: 26rpx;
		line-height: 1.65;
	}

	.review-images {
		display: flex;
		flex-wrap: wrap;
		gap: 16rpx;
		margin-top: 24rpx;
		margin-bottom: 0;
	}

	.review-image-slot,
	.review-image-slot:nth-child(3n) {
		width: 144rpx;
		height: 144rpx;
		margin: 0;
		border-radius: 16rpx;
	}

	.review-replies {
		overflow: hidden;
		margin-top: 24rpx;
		border-radius: 16rpx;
		background: var(--ym-surface-subtle);
	}

	.review-reply-item {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		gap: 20rpx;
		margin-top: 0;
		padding: 18rpx 22rpx;
		border-radius: 0;
		background: transparent;
		font-size: 22rpx;
	}

	.review-reply-item + .review-reply-item {
		border-top: 2rpx solid var(--ym-line);
	}

	.review-reply-item.buyer {
		background: rgba(232, 242, 237, .78);
	}

	.review-reply-item.merchant {
		background: transparent;
	}

	.reply-copy {
		line-height: 1.55;
	}

	.reply-label {
		color: var(--ym-brand);
		font-weight: 700;
	}

	.reply-content {
		color: var(--ym-ink-secondary);
	}

	.reply-time {
		display: block;
		margin-top: 0;
		color: var(--ym-muted);
		font-size: 20rpx;
		white-space: nowrap;
	}

	.sku-info {
		margin-top: 20rpx;
		margin-bottom: 0;
		color: var(--ym-muted);
		font-size: 22rpx;
	}

	.empty-state {
		display: flex;
		min-height: 360rpx;
		align-items: center;
		justify-content: center;
		flex-direction: column;
		gap: 12rpx;
		color: var(--ym-muted);
		font-size: 23rpx;
	}

	.empty-state text:first-child {
		color: var(--ym-ink);
		font-size: 28rpx;
		font-weight: 700;
	}
</style>
