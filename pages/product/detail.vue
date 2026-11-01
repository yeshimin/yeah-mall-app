<template>
	<view class="product-detail-container">
		<!-- 自定义标题栏组件 -->
		<custom-nav-bar 
			:show-back="true"
			:show-search="false"
			:title="''"
			:transparent="true"
			:show-shadow="false"
			:background-color="'#ffffff'"
			:background-opacity="tabsOpacity"
			@height-calculated="handleNavBarHeightCalculated"
			@back="goBack"
		/>

		<view v-if="loading" class="detail-state">
			<text class="detail-state-title">商品信息加载中</text>
			<text class="detail-state-desc">正在获取最新商品、库存和活动信息</text>
		</view>
		<view v-else-if="loadError" class="detail-state">
			<text class="detail-state-title">商品加载失败</text>
			<text class="detail-state-desc">{{ loadError }}</text>
			<view class="detail-state-action" @click="retryLoad">重新加载</view>
		</view>

		<template v-else>

		<view
			class="floating-section-tabs"
			:class="{ visible: tabsOpacity > 0 }"
			:style="{
				top: `${navBarHeight}px`,
				opacity: tabsOpacity,
				pointerEvents: tabsOpacity > 0.1 ? 'auto' : 'none'
			}"
		>
			<view
				v-for="tab in detailTabs"
				:key="tab.key"
				class="floating-tab-item"
				:class="{ active: currentSection === tab.key }"
				@click="scrollToSection(tab.key)"
			>
				<text>{{ tab.label }}</text>
			</view>
		</view>
		
		<scroll-view
			class="detail-scroll"
			scroll-y
			scroll-with-animation
			:show-scrollbar="false"
			:scroll-top="detailScrollTarget"
			@scroll="handleDetailScroll"
		>
			<view id="section-base" class="base-section">
			<!-- 商品图片轮播 -->
			<view class="product-gallery">
				<swiper v-if="banners.length" class="product-swiper" indicator-dots autoplay>
					<swiper-item v-for="(banner, index) in banners" :key="index">
						<image class="swiper-image" :src="banner" mode="aspectFill"></image>
					</swiper-item>
				</swiper>
				<view v-if="banners.length === 0" class="product-image-placeholder">暂无商品图片</view>
				<view class="detail-side-actions">
					<!-- #ifdef MP-WEIXIN -->
					<button class="detail-side-action" open-type="share" aria-label="分享商品"><AppIcon name="share" tone="ink" :size="40" /></button>
					<!-- #endif -->
					<!-- #ifndef MP-WEIXIN -->
					<view class="detail-side-action" aria-label="分享商品" @click="shareProduct"><AppIcon name="share" tone="ink" :size="40" /></view>
					<!-- #endif -->
					<view class="detail-side-action" :class="{ active: isCollected }" aria-label="收藏商品" @click="addToFavorites"><AppIcon name="heart" :tone="isCollected ? 'brand' : 'ink'" :size="40" /></view>
				</view>
			</view>
			
			<!-- 价格区域 -->
			<view class="price-section">
				<text class="current-price">￥{{ productPriceText }}</text>
			</view>
			
			<!-- 商品名称区域 -->
			<view class="name-section">
				<text class="product-name">{{ product.name || '商品名称暂不可用' }}</text>
				<text v-if="product.subtitle" class="product-subtitle">{{ product.subtitle }}</text>
				<view class="sales-info">
					<text class="sales-count">已售 {{ product.sales || 0 }}</text>
					<text class="sales-count">好评率 {{ reviewSummary.goodRate == null ? '--' : reviewSummary.goodRate + '%' }}</text>
					<text class="sales-count">总库存 {{ totalStock }}</text>
				</view>
			</view>
			<view v-if="scene !== 'seckill' && scene !== 'groupBuy'" class="spec-choice-row" @click="openSpecChoice">
				<text class="spec-choice-label">已选</text>
				<text class="spec-choice-value">{{ selectedSpecSummary }}</text>
				<AppIcon name="chevron" tone="muted" :size="36" />
			</view>
			</view>
            
			<!-- 评价区域 -->
            <view id="section-review" class="review-section" :class="{ 'review-section-separated': scene === 'seckill' || scene === 'groupBuy' }">
                <view class="review-header">
                    <view class="review-title">
						<view class="shelf-mark"></view>
						<text class="title-text">买家评价</text>
                    </view>
                    <view class="review-more" @click="openReviewList()">
						<text>全部 {{ reviewSummary.totalCount == null ? '--' : reviewSummary.totalCount }}</text>
                        <AppIcon class="arrow" name="chevron" tone="muted" :size="30" />
                    </view>
                </view>
                
                <view class="review-list" v-if="reviewSummary.totalCount > 0">
                    <view class="review-item" v-for="(item, index) in reviewSummary.topReviews" :key="index" @click="openReviewList()">
                        <view class="rp-user">
                            <image :src="item.userAvatar || '/static/logo.png'" class="rp-avatar"></image>
                            <text class="rp-name">{{ item.userName }}</text>
                            <text class="rp-time">{{ formatReviewDate(item.createTime) }}</text>
                        </view>
                        <view class="rp-content">
                            {{ item.content }}
                        </view>
                        <view v-if="item.images && item.images.length" class="rp-images" @click.stop>
                            <view
                                v-for="(image, imageIndex) in item.images"
                                :key="image"
                                class="rp-image-slot"
                            >
                                <image
                                    class="rp-image"
                                    :src="getStoragePreviewUrl(image)"
                                    mode="aspectFill"
                                    @click="previewReviewImages(item.images, imageIndex)"
                                ></image>
                            </view>
                        </view>
                        <view v-if="item.replies && item.replies.length" class="rp-replies">
                            <view v-for="reply in item.replies.slice(0, 2)" :key="reply.id" class="rp-reply">
                                <text class="rp-reply-label">{{ reply.senderType === 1 ? '买家回复：' : '商家回复：' }}</text>
                                <text>{{ reply.content }}</text>
                            </view>
                            <view v-if="item.replies.length > 2" class="rp-more-replies">
                                <text>查看全部 {{ item.replies.length }} 条回复</text>
                                <AppIcon name="chevron" tone="brand" :size="22" />
                            </view>
                        </view>
                    </view>
                </view>
				<view v-else-if="reviewSummary.totalCount === 0" class="review-empty">
					<text>暂无评价内容</text>
				</view>
				<view v-else class="review-empty">
					<text>评价加载中...</text>
				</view>
            </view>
			
			<!-- 商品详情介绍图文区域 -->
			<view id="section-detail" class="detail-section" :class="{ 'with-group-choice': scene === 'groupBuy' }">
				<view class="detail-section-heading"><view class="shelf-mark"></view><text class="section-title">商品详情</text></view>
				<view class="detail-content">
					<rich-text v-if="product.detailDesc" :nodes="product.detailDesc"></rich-text>
					<text v-else class="review-empty">暂无商品详情</text>
				</view>
			</view>
		</scroll-view>
		
			<view v-if="scene === 'groupBuy'" class="group-buy-choice" @click="openGroupSelector">
				<view class="group-choice-title">拼团方式</view>
				<view class="group-choice-summary">
					<text>{{ groupChoiceText }}</text>
					<view class="group-choice-link"><text>{{ groupBuyPurchasable ? '选择拼团' : '活动已结束' }}</text><AppIcon v-if="groupBuyPurchasable" name="chevron" tone="brand" :size="24" /></view>
				</view>
			</view>

			<view v-if="showGroupSelector" class="group-selector-popup" @click="closeGroupSelector">
				<view class="group-selector-content" @click.stop>
					<view class="group-selector-header">
						<view>
							<text class="group-selector-title">选择拼团</text>
							<text class="group-selector-subtitle">{{ groupLimitText }}</text>
						</view>
						<text class="close-btn" @click="closeGroupSelector">×</text>
					</view>
					<view v-if="groupOptions.hasJoinedActivity" class="group-joined-tip">你已参与本活动的拼团，可以查看全部团况，但不能再次参团。</view>
					<view
						v-if="groupOptions.joinedGroup && !isJoinedGroupListed"
						class="group-option-card group-my-card"
					>
						<view class="group-option-main">
							<text class="group-leader-name">{{ groupOptions.joinedGroup.leaderMemberName || '团长' }}的团</text>
							<text class="group-option-progress">已支付 {{ groupOptions.joinedGroup.memberCount }}/{{ groupOptions.joinedGroup.minPeople }} 人 · 已占 {{ groupOptions.joinedGroup.reservedMemberCount }}/{{ groupOptions.joinedGroup.minPeople }} 席</text>
						</view>
						<view class="group-option-side">
							<text class="group-my-label">我参与的团</text>
							<text class="group-option-status">{{ getGroupStatusText(groupOptions.joinedGroup) }}</text>
						</view>
					</view>
					<view v-if="canRandomJoin" class="group-random-card" @click="selectRandomGroup">
						<view>
							<text class="group-card-title">随机加入</text>
							<text class="group-card-desc">优先加入即将成团的拼团</text>
						</view>
						<text class="group-card-action">去拼团</text>
					</view>
					<scroll-view scroll-y class="group-list-scroll">
						<view
							v-for="group in groupOptions.groups"
							:key="group.id"
							class="group-option-card"
							:class="{
								active: isGroupJoinable(group) && groupJoinMode === 'specific' && String(groupId) === String(group.id),
								disabled: !isGroupJoinable(group)
							}"
							@click="selectSpecificGroup(group)"
						>
							<view class="group-option-main">
								<text class="group-leader-name">{{ group.leaderMemberName || '团长' }}的团</text>
								<text class="group-option-progress">已支付 {{ group.memberCount }}/{{ group.minPeople }} 人 · 已占 {{ group.reservedMemberCount }}/{{ group.minPeople }} 席</text>
							</view>
							<view class="group-option-side">
								<text v-if="isJoinedGroup(group)" class="group-my-label">我参与的团</text>
								<text class="group-option-status">{{ getGroupStatusText(group) }}</text>
								<text class="group-option-expire">活动结束统一结算</text>
							</view>
						</view>
						<view
							class="group-create-card"
							:class="{ disabled: !canCreateGroup }"
							@click="selectNewGroup"
						>
							<text class="group-card-title">+ 发起新团</text>
							<text class="group-card-desc">{{ groupCreateDescription }}</text>
						</view>
					</scroll-view>
				</view>
			</view>

			<view v-if="!shopPurchasable" class="product-shop-closed">
				<text class="product-shop-closed-title">{{ shopStatusText }}</text>
				<text class="product-shop-closed-copy">商品暂不可购买，你仍可查看详情或收藏</text>
			</view>

			<!-- 底部操作栏 -->
			<view class="bottom-bar" :class="{ 'single-shop-bottom-bar': shopApp, 'campaign-bottom-bar': scene === 'seckill' || scene === 'groupBuy' }">
				<view v-if="!shopApp" class="bar-item" @click="goToStore">
					<AppIcon name="store" tone="muted" :size="40" />
					<text>店铺</text>
				</view>
				<view class="bar-item" @click="contactService">
					<AppIcon name="message" tone="muted" :size="40" />
					<text>客服</text>
				</view>
				<view class="bar-item cart-item" :class="{ disabled: !shopPurchasable }" @click="addToCart" v-if="scene !== 'seckill' && scene !== 'groupBuy'">
				<text class="cart-text">加入购物车</text>
			</view>
			<view class="bar-item buy-item" :class="{ disabled: !shopPurchasable }" @click="buyNow">
				<text class="buy-text">{{ shopPurchasable ? '购买' : '暂停营业' }}</text>
			</view>
		</view>
		
		<!-- 规格选择弹窗 -->
		<view class="spec-popup" v-if="showSpec" @click="closeSpecPopup">
			<view class="popup-content" @click.stop>
				<text class="close-btn" @click="closeSpecPopup">×</text>
				<view class="popup-header">
					<image class="popup-image" :src="banners[0] || '/static/logo.png'" mode="aspectFill"></image>
					<view class="popup-info">
						<text class="popup-price">￥{{ getCurrentSkuInfo().price !== null ? getCurrentSkuInfo().price : '无价格' }}</text>
						<text class="popup-stock" v-if="getCurrentSkuInfo().stock > 0">库存: {{ getCurrentSkuInfo().stock }}件</text>
						<text class="popup-stock out-of-stock" v-else>无货</text>
							<text class="popup-spec" v-if="scene !== 'seckill' && scene !== 'groupBuy'">已选: {{ getSelectedSpecDesc() }}</text>
						<text class="popup-spec" v-else>已选: {{ selectedSku ? selectedSku.name : '请选择规格' }}</text>
					</view>
				</view>
				
				<!-- 普通场景：规格选择 -->
					<view v-if="scene !== 'seckill' && scene !== 'groupBuy'">
					<view class="spec-options" v-for="spec in specs" :key="spec.specId">
						<text class="spec-title">{{ spec.specName }}</text>
						<view class="spec-list">
							<view 
									class="spec-item" 
									:class="{ 
										active: selectedSpecs[spec.specId] === opt.optId,
										disabled: isOptionDisabled(spec.specId, opt.optId)
									}"
									v-for="opt in spec.opts" 
									:key="opt.optId"
									@click="selectSpecOption(spec.specId, opt.optId)"
								>
									{{ opt.optName }}
								</view>
						</view>
					</view>
				</view>
				
				<!-- 秒杀场景：直接展示SKU列表 -->
					<view v-else-if="scene === 'seckill' || scene === 'groupBuy'" class="sku-list">
					<text class="spec-title">选择规格</text>
					<view class="sku-items">
						<view 
							class="sku-item" 
							:class="{ active: selectedSku && selectedSku.id === sku.id }"
							v-for="sku in skus" 
							:key="sku.id"
							@click="selectSku(sku)"
						>
							<view class="sku-image-container">
								<image class="sku-image" :src="sku.mainImage || '/static/logo.png'"
								     style="width: 40px; height: 40px; border-radius: 4px;"></image>
							</view>
							<view class="sku-info">
						<text class="sku-name">{{ sku.name }}</text>
					</view>
						</view>
					</view>
				</view>
				
					<view class="quantity-selector" v-if="scene !== 'seckill' && scene !== 'groupBuy'">
					<text class="quantity-title">数量</text>
					<view class="quantity-controls">
						<view class="control-btn" @click="decreaseQuantity"><AppIcon name="minus" tone="ink" :size="24" /></view>
						<text class="quantity">{{ selectedQuantity }}</text>
						<view class="control-btn" @click="increaseQuantity"><AppIcon name="plus" tone="ink" :size="24" /></view>
					</view>
				</view>
				
				<!-- 秒杀场景：固定数量为1 -->
				<view class="quantity-selector" v-else>
					<text class="quantity-title">数量</text>
					<view class="quantity-controls">
						<text class="quantity">1</text>
					</view>
				</view>
					<view class="confirm-btn" @click="confirmSpec">{{ scene === 'seckill' ? '秒杀' : scene === 'groupBuy' ? '去拼团' : '确定' }}</view>
			</view>
		</view>
		
		<!-- 购物车弹窗 -->
		<view class="cart-popup" v-if="showCartPopup" @click="closeCartPopup">
			<view class="popup-content" @click.stop>
				<text class="close-btn" @click="closeCartPopup">×</text>
				<view class="popup-header">
					<image class="popup-image" :src="banners[0] || '/static/logo.png'" mode="aspectFill"></image>
					<view class="popup-info">
						<text class="popup-price">￥{{ getCurrentSkuInfo().price !== null ? getCurrentSkuInfo().price : '无价格' }}</text>
						<text class="popup-stock" v-if="getCurrentSkuInfo().stock > 0">库存: {{ getCurrentSkuInfo().stock }}件</text>
						<text class="popup-stock out-of-stock" v-else>无货</text>
							<text class="popup-spec" v-if="scene !== 'seckill' && scene !== 'groupBuy'">已选: {{ getSelectedSpecDesc() }}</text>
						<text class="popup-spec" v-else>已选: {{ selectedSku ? selectedSku.name : '请选择规格' }}</text>
					</view>
				</view>
				
				<!-- 普通场景：规格选择 -->
					<view v-if="scene !== 'seckill' && scene !== 'groupBuy'">
					<view class="spec-options" v-for="spec in specs" :key="spec.specId">
						<text class="spec-title">{{ spec.specName }}</text>
						<view class="spec-list">
							<view 
								class="spec-item" 
								:class="{ 
									active: selectedSpecs[spec.specId] === opt.optId,
									disabled: isOptionDisabled(spec.specId, opt.optId)
								}"
								v-for="opt in spec.opts" 
								:key="opt.optId"
								@click="selectSpecOption(spec.specId, opt.optId)"
							>
								{{ opt.optName }}
							</view>
						</view>
					</view>
				</view>
				
				<!-- 秒杀场景：直接展示SKU列表 -->
					<view v-else-if="scene === 'seckill' || scene === 'groupBuy'" class="sku-list">
					<text class="spec-title">选择规格</text>
					<view class="sku-items">
						<view 
							class="sku-item" 
							:class="{ active: selectedSku && selectedSku.id === sku.id }"
							v-for="sku in skus" 
							:key="sku.id"
							@click="selectSku(sku)"
						>
							<view class="sku-image-container">
								<image class="sku-image" :src="sku.mainImage || '/static/logo.png'"
								     style="width: 40px; height: 40px; border-radius: 4px;"></image>
							</view>
							<view class="sku-info">
						<text class="sku-name">{{ sku.name }}</text>
					</view>
						</view>
					</view>
				</view>
				
					<view class="quantity-selector" v-if="scene !== 'seckill' && scene !== 'groupBuy'">
					<text class="quantity-title">数量</text>
					<view class="quantity-controls">
						<view class="control-btn" @click="decreaseQuantity"><AppIcon name="minus" tone="ink" :size="24" /></view>
						<text class="quantity">{{ selectedQuantity }}</text>
						<view class="control-btn" @click="increaseQuantity"><AppIcon name="plus" tone="ink" :size="24" /></view>
					</view>
				</view>
				
				<!-- 秒杀场景：固定数量为1 -->
				<view class="quantity-selector" v-else>
					<text class="quantity-title">数量</text>
					<view class="quantity-controls">
						<text class="quantity">1</text>
					</view>
				</view>
				<view class="confirm-btn" :class="{ disabled: !shopPurchasable }" @click="confirmAddToCart">{{ shopPurchasable ? (purchaseMode === 'buy' ? '立即购买' : '加入购物车') : '店铺暂停营业' }}</view>
			</view>
		</view>
		</template>
	</view>
</template>

<script setup>
import { computed, getCurrentInstance, nextTick, reactive, ref } from 'vue'
import { onLoad, onReady, onShareAppMessage, onShareTimeline } from '@dcloudio/uni-app'
import CustomNavBar from '../../components/custom-nav-bar.vue'
import AppIcon from '@/components/app-icon.vue'
import { fetchReviewSummary } from '@/utils/api.js'
import { authRequest, getToken, handleAuthFailure } from '@/utils/auth.js'
import { BASE_API, getStoragePreviewUrl } from '@/utils/config.js'
import { getPrivacyPreferences } from '@/utils/preferences.js'
import { isShopAppBuild } from '@/utils/mall-app-context.js'

const instance = getCurrentInstance()
const shopApp = isShopAppBuild()

const showSpec = ref(false)
const showCartPopup = ref(false)
const purchaseMode = ref('cart')
const product = ref({})
const banners = ref([])
const specs = ref([])
const skuOptIds = ref([])
const skus = ref([])
const selectedSpecs = reactive({})
const selectedSku = ref(null)
const isCollected = ref(false)
const selectedQuantity = ref(1)
const loading = ref(true)
const loadError = ref('')
const currentProductId = ref('')
const reviewSummary = reactive({
  totalCount: null,
  goodRate: null,
  topReviews: []
})
const shop = ref({})
const shopPurchasable = computed(() => shop.value?.isEnabled !== false && shop.value?.isOpen !== false)
const shopStatusText = computed(() => shop.value?.isEnabled === false ? '店铺已被平台停用' : '店铺暂停营业')
const scene = ref('')
const activityBeginTime = ref('')
const activityEndTime = ref('')
const activityId = ref('')
const groupId = ref('')
const groupJoinMode = ref('create')
const groupBuyPurchasable = ref(true)
const showGroupSelector = ref(false)
const groupOptionsLoading = ref(false)
const groupOptionsLoaded = ref(false)
const groupOptionsError = ref('')
const groupOptions = reactive({
  groupLimit: -1,
  usedGroupCount: 0,
  remainingGroupCount: -1,
  hasJoinedActivity: false,
  joinedGroup: null,
  groups: []
})
const navBarHeight = ref(0)
const detailScrollTarget = ref(0)
const currentSection = ref('base')
const detailScrollTop = ref(0)
const sectionOffsets = reactive({
  base: 0,
  review: 0,
  detail: 0
})

const detailTabs = [
  { key: 'base', label: '宝贝' },
  { key: 'review', label: '评价' },
  { key: 'detail', label: '详情' }
]

const tabsOpacity = computed(() => {
  return detailScrollTop.value >= 240 ? 1 : 0
})

const totalStock = computed(() => skus.value.reduce((total, sku) => total + Math.max(Number(sku.stock || 0), 0), 0))

const productPriceText = computed(() => {
  const minPrice = Number(product.value.minPrice)
  const maxPrice = Number(product.value.maxPrice)
  if (!Number.isFinite(minPrice)) {
    return '--'
  }
  if (Number.isFinite(maxPrice) && maxPrice > minPrice) {
    return `${minPrice.toFixed(2)} - ${maxPrice.toFixed(2)}`
  }
  return minPrice.toFixed(2)
})

const selectedSpecSummary = computed(() => {
  const description = getSelectedSpecDesc()
  return description ? `${description} · ${selectedQuantity.value} 件` : '请选择规格'
})

const canCreateGroup = computed(() => groupOptionsLoaded.value && !groupOptions.hasJoinedActivity
  && (Number(groupOptions.remainingGroupCount) < 0 || Number(groupOptions.remainingGroupCount) > 0))

const canRandomJoin = computed(() => groupOptionsLoaded.value && !groupOptions.hasJoinedActivity
  && groupOptions.groups.some((group) => isGroupJoinable(group)))

const isJoinedGroupListed = computed(() => groupOptions.joinedGroup
  && groupOptions.groups.some((group) => String(group.id) === String(groupOptions.joinedGroup.id)))

const groupCreateDescription = computed(() => {
  if (groupOptions.hasJoinedActivity) {
    return '已参团，不可再发起或加入其他团'
  }
  return canCreateGroup.value ? '支付后成为团长，邀请好友参团' : '当前活动已达到最大团数'
})

const groupLimitText = computed(() => {
  if (groupOptionsLoading.value) return '拼团信息加载中...'
  if (groupOptionsError.value) return '拼团信息加载失败'
  if (!groupOptionsLoaded.value) return '拼团信息暂不可用'
  return Number(groupOptions.groupLimit) < 0
    ? '不限开团数量'
    : `已开 ${groupOptions.usedGroupCount}/${groupOptions.groupLimit} 个团`
})

const groupChoiceText = computed(() => {
  if (groupOptionsLoading.value) return '拼团信息加载中...'
  if (groupOptionsError.value) return '拼团信息加载失败'
  if (!groupOptionsLoaded.value) return '拼团信息暂不可用'
  if (groupJoinMode.value === 'random') {
    return '随机加入拼团'
  }
  if (groupJoinMode.value === 'specific') {
    const group = groupOptions.groups.find((item) => String(item.id) === String(groupId.value))
    return group ? `加入 ${group.memberCount}/${group.minPeople} 人团` : '已选择指定拼团'
  }
  return '发起新团'
})

function request(options) {
  return new Promise((resolve, reject) => {
    uni.request({
      ...options,
      success: resolve,
      fail: reject
    })
  })
}

function buildAuthHeader() {
  const header = {
    'Content-Type': 'application/json'
  }
  const token = getToken()

  if (token) {
    header.Authorization = `Bearer ${token}`
  }

  return header
}

function processRichText(html) {
  if (!html) return ''

  // 富文本可能保存后台相对地址或旧环境地址，统一按 fileKey 重建当前 App 可访问的预览地址。
  html = html.replace(/(<img\b[^>]*\bsrc\s*=\s*)(["'])(.*?)\2/gi, (match, prefix, quote, source) => {
    const normalizedSource = String(source || '').replace(/&amp;/gi, '&')
    const fileKeyMatch = normalizedSource.match(/[?&]fileKey=([^&#"']+)/i)
    if (!fileKeyMatch) {
      return match
    }

    let fileKey = fileKeyMatch[1]
    try {
      fileKey = decodeURIComponent(fileKey)
    } catch (error) {
      console.warn('富文本图片fileKey解码失败，使用原始值', error)
    }

    const previewUrl = getStoragePreviewUrl(fileKey)
    return previewUrl ? `${prefix}${quote}${previewUrl}${quote}` : match
  })

  html = html.replace(/<img/gi, '<img style="max-width:100%;height:auto;width:100%;display:block;"')
  html = html.replace(/<p/gi, '<p style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<div/gi, '<div style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<span/gi, '<span style="max-width:100%;word-break:break-word;overflow-wrap:break-word;"')
  html = html.replace(/<h1/gi, '<h1 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<h2/gi, '<h2 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<h3/gi, '<h3 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<h4/gi, '<h4 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<h5/gi, '<h5 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<h6/gi, '<h6 style="max-width:100%;word-break:break-word;overflow-wrap:break-word;line-height:1.5;"')
  html = html.replace(/<table/gi, '<table style="max-width:100%;width:100%;table-layout:fixed;"')
  html = html.replace(/<td/gi, '<td style="word-break:break-word;overflow-wrap:break-word;padding:8px;font-size:12px;"')
  html = html.replace(/<th/gi, '<th style="word-break:break-word;overflow-wrap:break-word;padding:8px;font-size:12px;"')
  html = html.replace(/<pre/gi, '<pre style="max-width:100%;word-break:break-word;overflow-wrap:break-word;font-size:12px;"')
  html = html.replace(/<code/gi, '<code style="max-width:100%;word-break:break-word;overflow-wrap:break-word;font-size:12px;"')

  return html
}

function formatReviewDate(value) {
  if (!value) return '-'
  return String(value).replace('T', ' ').slice(0, 10)
}

function openSpecChoice() {
  purchaseMode.value = 'select'
  showSpec.value = true
}

function buildSharePath() {
  const params = [`productId=${encodeURIComponent(currentProductId.value)}`]
  if (scene.value) params.push(`scene=${encodeURIComponent(scene.value)}`)
  if (activityId.value) params.push(`activityId=${encodeURIComponent(activityId.value)}`)
  if (activityBeginTime.value) params.push(`activityBeginTime=${encodeURIComponent(activityBeginTime.value)}`)
  if (activityEndTime.value) params.push(`activityEndTime=${encodeURIComponent(activityEndTime.value)}`)
  return `/pages/product/detail?${params.join('&')}`
}

function shareProduct() {
  const title = product.value.name || '商品详情'
  const path = buildSharePath()

  // #ifdef H5
  const url = typeof window !== 'undefined' ? window.location.href : path
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    navigator.share({ title, url }).catch(() => {})
    return
  }
  uni.setClipboardData({ data: url, showToast: false, success: () => uni.showToast({ title: '链接已复制', icon: 'success' }) })
  // #endif

  // #ifndef H5
  uni.setClipboardData({ data: `${title}\n${path}`, showToast: false, success: () => uni.showToast({ title: '分享信息已复制', icon: 'success' }) })
  // #endif
}

function goBack() {
  const pages = getCurrentPages()
  const currentIndex = pages.length - 1
  const currentRoute = pages[currentIndex]?.route
  let targetIndex = currentIndex - 1

  // 跳过页面栈中连续重复的商品详情页，避免返回后仍停留在当前页面。
  while (targetIndex >= 0 && pages[targetIndex]?.route === currentRoute) {
    targetIndex -= 1
  }

  if (targetIndex >= 0) {
    uni.navigateBack({
      delta: currentIndex - targetIndex,
      fail: goToHome
    })
    return
  }

  goToHome()
}

function goToHome() {
  uni.switchTab({ url: '/pages/index/index' })
}

function handleNavBarHeightCalculated(event) {
  navBarHeight.value = event.plusHeight
  nextTick(() => {
    measureSections()
  })
}

async function loadReviewSummary(productId) {
  try {
    const data = await fetchReviewSummary(productId)
    reviewSummary.totalCount = data.totalCount || 0
    reviewSummary.goodRate = data.goodRate || 0
    reviewSummary.topReviews = (data.topReviews || []).map((item) => ({
      ...item,
      userName: item.nickname,
      userAvatar: item.avatar,
      rate: item.overallRating
    }))
    nextTick(() => {
      measureSections()
    })
  } catch (error) {
    console.error('获取商品评价概览失败:', error)
  }
}

/**
 * 预览商品评价图片。
 */
function previewReviewImages(images, currentIndex) {
  const urls = images.map((image) => getStoragePreviewUrl(image)).filter(Boolean)
  if (!urls.length) {
    return
  }
  uni.previewImage({
    urls,
    current: urls[currentIndex] || urls[0]
  })
}

/**
 * 跳转至当前商品的全部评价列表。
 */
function openReviewList() {
  const spuId = getSourceSpuId()
  if (!spuId) {
    return
  }
  uni.navigateTo({
    url: `/pages/product/reviews?productId=${spuId}`
  })
}

function measureSections() {
  const query = uni.createSelectorQuery().in(instance?.proxy)
  query.select('.detail-scroll').boundingClientRect()
  query.select('#section-base').boundingClientRect()
  query.select('#section-review').boundingClientRect()
  query.select('#section-detail').boundingClientRect()
  query.exec((res) => {
    const scrollRect = res[0]
    const baseRect = res[1]
    const reviewRect = res[2]
    const detailRect = res[3]

    if (!scrollRect || !baseRect || !reviewRect || !detailRect) {
      return
    }

    sectionOffsets.base = baseRect.top - scrollRect.top + detailScrollTop.value
    sectionOffsets.review = reviewRect.top - scrollRect.top + detailScrollTop.value
    sectionOffsets.detail = detailRect.top - scrollRect.top + detailScrollTop.value
    updateCurrentSection(detailScrollTop.value)
  })
}

function updateCurrentSection(scrollTop) {
  const marker = scrollTop + navBarHeight.value + 64
  if (marker >= sectionOffsets.detail - 20) {
    currentSection.value = 'detail'
  } else if (marker >= sectionOffsets.review - 20) {
    currentSection.value = 'review'
  } else {
    currentSection.value = 'base'
  }
}

function handleDetailScroll(event) {
  detailScrollTop.value = event.detail.scrollTop || 0
  updateCurrentSection(detailScrollTop.value)
}

function scrollToSection(sectionKey) {
  currentSection.value = sectionKey
  const sectionTop = Number(sectionOffsets[sectionKey] || 0)
  const target = Math.max(sectionTop - navBarHeight.value - 44, 0)
  // 同一 Tab 重复点击时也触发 scroll-view 更新。
  detailScrollTarget.value = detailScrollTarget.value === target ? target + 1 : target
}

function initSelectedSpecs() {
  Object.keys(selectedSpecs).forEach((key) => {
    delete selectedSpecs[key]
  })

  specs.value.forEach((spec) => {
    if (spec.opts && spec.opts.length > 0) {
      selectedSpecs[spec.specId] = spec.opts[0].optId
    }
  })
}

async function fetchProductDetail(productId, sceneValue) {
  loading.value = true
  loadError.value = ''
  reviewSummary.totalCount = null
  reviewSummary.goodRate = null
  reviewSummary.topReviews = []
  groupOptionsLoaded.value = false
  groupOptionsError.value = ''
  if (!productId) {
    loadError.value = '缺少商品ID'
    loading.value = false
    return
  }

  const url = sceneValue === 'seckill'
    ? `${BASE_API}/app/seckill/queryProductDetail?id=${productId}`
    : sceneValue === 'groupBuy'
      ? `${BASE_API}/app/groupBuy/queryProductDetail?id=${productId}`
      : `${BASE_API}/app/product/detail?id=${productId}&recordBrowse=${getPrivacyPreferences().browseHistory !== false}`

  try {
    const res = await request({
      url,
      method: 'GET',
      header: buildAuthHeader()
    })

    if (res.statusCode !== 200 || res.data.code !== 0) {
      throw new Error((res.data && res.data.message) || '请稍后重试')
    }

    const data = res.data.data || {}
    product.value = data.product || {}
    groupBuyPurchasable.value = sceneValue !== 'groupBuy' || data.activityPurchasable === true

    if (product.value.detailDesc) {
      product.value.detailDesc = processRichText(product.value.detailDesc)
    }

    banners.value = (data.banners || []).map((item) => getStoragePreviewUrl(item)).filter(Boolean)
    if (!banners.value.length && product.value.mainImage) {
      banners.value = [getStoragePreviewUrl(product.value.mainImage)].filter(Boolean)
    }
    specs.value = data.specs || []
    skuOptIds.value = data.skuOptIds || []
    skus.value = (data.skus || []).map((sku) => ({
      ...sku,
      mainImage: getStoragePreviewUrl(sku.mainImage)
    }))
    shop.value = data.shop || {}
    selectedSku.value = null
    selectedQuantity.value = 1

    initSelectedSpecs()

    const sourceSpuId = getSourceSpuId()
    if (sourceSpuId) {
      checkCollectStatus()
      loadReviewSummary(sourceSpuId)
    }
    if (product.value.id) {
      if (sceneValue === 'groupBuy' && groupBuyPurchasable.value) {
        loadGroupOptions(product.value.id)
      }
    }

    nextTick(() => {
      measureSections()
    })
  } catch (error) {
    console.error('请求商品详情失败:', error)
    loadError.value = error?.message || '请检查网络后重试'
  } finally {
    loading.value = false
  }
}

function retryLoad() {
  fetchProductDetail(currentProductId.value, scene.value)
}

function loadGroupOptions(groupBuySpuId) {
  groupOptionsLoading.value = true
  groupOptionsError.value = ''
  request({
    url: `${BASE_API}/app/groupBuy/queryGroupOptions?groupBuySpuId=${groupBuySpuId}`,
    method: 'GET',
    header: buildAuthHeader()
  }).then((res) => {
    if (res.statusCode === 200 && res.data.code === 0) {
      Object.assign(groupOptions, {
        groupLimit: -1,
        usedGroupCount: 0,
        remainingGroupCount: -1,
        hasJoinedActivity: false,
        joinedGroup: null,
        groups: [],
        ...(res.data.data || {})
      })
      groupOptionsLoaded.value = true
    } else {
      groupOptionsLoaded.value = false
      groupOptionsError.value = (res.data && res.data.message) || '拼团信息加载失败'
    }
  }).catch((error) => {
    groupOptionsLoaded.value = false
    groupOptionsError.value = error?.message || '拼团信息加载失败'
    Object.assign(groupOptions, { groups: [] })
  }).finally(() => {
    groupOptionsLoading.value = false
  })
}

function openGroupSelector() {
  if (!groupBuyPurchasable.value) {
    uni.showToast({ title: '拼团活动已结束，仅可查看', icon: 'none' })
    return
  }
  if (!groupOptionsLoaded.value) {
    if (product.value.id && !groupOptionsLoading.value) {
      loadGroupOptions(product.value.id)
    }
    uni.showToast({ title: groupOptionsLoading.value ? '拼团信息加载中' : '正在重新加载拼团信息', icon: 'none' })
    return
  }
  showGroupSelector.value = true
}

function closeGroupSelector() {
  showGroupSelector.value = false
}

function selectNewGroup() {
  if (groupOptions.hasJoinedActivity) {
    uni.showToast({ title: '你已参与本活动的拼团', icon: 'none' })
    return
  }
  if (!canCreateGroup.value) {
    uni.showToast({ title: '当前活动已达到最大团数', icon: 'none' })
    return
  }
  groupJoinMode.value = 'create'
  groupId.value = ''
  closeGroupSelector()
}

function selectRandomGroup() {
  if (!canRandomJoin.value) {
    return
  }
  groupJoinMode.value = 'random'
  groupId.value = ''
  closeGroupSelector()
}

function selectSpecificGroup(group) {
  if (groupOptions.hasJoinedActivity) {
    uni.showToast({ title: '你已参与本活动的拼团', icon: 'none' })
    return
  }
  if (!isGroupJoinable(group)) {
    uni.showToast({ title: '该拼团已成团或已满员', icon: 'none' })
    return
  }
  groupJoinMode.value = 'specific'
  groupId.value = group.id
  closeGroupSelector()
}

function hasAvailableGroupSeat(group) {
  if (String(group.status) !== '2') {
    return false
  }
  const reservedMemberCount = Math.max(Number(group.reservedMemberCount || 0), Number(group.memberCount || 0))
  return reservedMemberCount < Number(group.minPeople || 0)
}

function isGroupJoinable(group) {
  return !groupOptions.hasJoinedActivity && hasAvailableGroupSeat(group)
}

function isJoinedGroup(group) {
  return groupOptions.joinedGroup && String(group.id) === String(groupOptions.joinedGroup.id)
}

function getGroupStatusText(group) {
  const status = String(group.status)
  if (status === '1') {
    return '待团长支付'
  }
  if (status === '2') {
    return hasAvailableGroupSeat(group) ? '可加入' : '拼团中（已满员）'
  }
  if (status === '3') {
    return '已成团'
  }
  if (status === '4') {
    return '拼团失败'
  }
  if (status === '5') {
    return '已关闭'
  }
  return '状态未知'
}

function goToStore() {
  if (shop.value && shop.value.shopId) {
    uni.navigateTo({
      url: `/pages/shop/detail?shopId=${shop.value.shopId}&shopName=${encodeURIComponent(shop.value.shopName || '店铺')}`
    })
    return
  }

  uni.showToast({
    title: '暂无店铺信息',
    icon: 'none'
  })
}

async function contactService() {
  const token = getToken()
  if (!token) {
    handleAuthFailure()
    return
  }

  const shopId = shop.value.shopId
  const mchId = shop.value.mchId
  if (!shopId) {
    uni.showToast({
      title: '暂无店铺信息',
      icon: 'none'
    })
    return
  }

  uni.showLoading({ title: '初始化会话...' })
  try {
    const res = await request({
      url: `${BASE_API}/app/csConversation/init`,
      method: 'POST',
      header: buildAuthHeader(),
      data: {
        shopId
      }
    })

    uni.hideLoading()
    if (res.statusCode === 200 && res.data.code === 0) {
      const conversationId = res.data.data.id
      uni.navigateTo({
        url: `/pages/customer-service/index?shopId=${shopId}&mchId=${mchId}&conversationId=${conversationId}`
      })
      return
    }

    console.error('初始化会话失败:', res.data && res.data.message)
    uni.showToast({
      title: '初始化会话失败，请重试',
      icon: 'none'
    })
  } catch (error) {
    uni.hideLoading()
    console.error('请求初始化会话失败:', error)
    uni.showToast({
      title: '网络错误，请检查网络连接',
      icon: 'none'
    })
  }
}

function closeSpecPopup() {
  showSpec.value = false
}

function closeCartPopup() {
  showCartPopup.value = false
}

function hasCompleteSpecSelection() {
  if (scene.value === 'seckill' || scene.value === 'groupBuy') {
    return !!selectedSku.value
  }

  return specs.value.every((spec) => selectedSpecs[spec.specId] !== undefined)
}

function validateCurrentSelection() {
  if (!shopPurchasable.value) {
    uni.showToast({ title: shopStatusText.value, icon: 'none' })
    return false
  }
  if (scene.value === 'groupBuy' && !groupBuyPurchasable.value) {
    uni.showToast({ title: '拼团活动已结束，暂不可购买', icon: 'none' })
    return false
  }
  if ((scene.value === 'seckill' || scene.value === 'groupBuy') && !isWithinActivityTime()) {
    uni.showToast({
      title: scene.value === 'seckill' ? '当前不在秒杀活动时间范围内' : '当前不在拼团活动时间范围内',
      icon: 'none'
    })
    return false
  }

  if (!hasCompleteSpecSelection()) {
    uni.showToast({
      title: scene.value === 'seckill' || scene.value === 'groupBuy' ? '请选择商品规格' : '请选择完整的规格',
      icon: 'none'
    })
    return false
  }

  const currentSkuInfo = getCurrentSkuInfo()
  if (!currentSkuInfo.id) {
    uni.showToast({
      title: '未找到有效的商品规格',
      icon: 'none'
    })
    return false
  }

  if (scene.value !== 'seckill' && scene.value !== 'groupBuy' && selectedQuantity.value > currentSkuInfo.stock) {
    uni.showToast({
      title: '购买数量超过库存',
      icon: 'none'
    })
    return false
  }

  return true
}

function addToCart() {
  if (!shopPurchasable.value) {
    uni.showToast({ title: shopStatusText.value, icon: 'none' })
    return
  }
  if ((scene.value === 'seckill' || scene.value === 'groupBuy') && !isWithinActivityTime()) {
    uni.showToast({
      title: scene.value === 'seckill' ? '当前不在秒杀活动时间范围内' : '当前不在拼团活动时间范围内',
      icon: 'none'
    })
    return
  }

  purchaseMode.value = 'cart'
  showCartPopup.value = true
}

function navigateToOrderConfirm(skuId, quantity, previewData) {
  const params = [
    `skuId=${skuId}`,
    `quantity=${quantity}`
  ]

  if (scene.value) {
    params.push(`scene=${scene.value}`)
  }
  if (groupId.value) {
    params.push(`groupId=${groupId.value}`)
  }
  if (scene.value === 'groupBuy') {
    params.push(`groupJoinMode=${groupJoinMode.value}`)
  }
  if (previewData) {
    params.push(`orderPreview=${encodeURIComponent(JSON.stringify(previewData))}`)
  }

  uni.navigateTo({
    url: `/pages/order/confirm?${params.join('&')}`
  })
}

async function requestSeckillPreview(skuId, quantity) {
  const res = await request({
    url: `${BASE_API}/app/order/previewForSeckill`,
    method: 'POST',
    header: buildAuthHeader(),
    data: {
      items: [{
        skuId,
        quantity
      }]
    }
  })

  if (res.statusCode === 200 && res.data.code === 0) {
    return res.data.data
  }

  throw new Error((res.data && res.data.message) || '获取订单信息失败')
}

async function requestSeckillOrder(skuId) {
  const res = await request({
    url: `${BASE_API}/app/order/seckill`,
    method: 'POST',
    header: buildAuthHeader(),
    data: {
      skuId,
      activityId: activityId.value || ''
    }
  })

  if (res.statusCode === 200 && res.data.code === 0 && res.data.data && res.data.data.success) {
    return res.data.data
  }

  throw new Error((res.data && res.data.data && res.data.data.message) || (res.data && res.data.message) || '秒杀失败')
}

async function confirmAddToCart() {
  if (!validateCurrentSelection()) {
    return
  }

  const currentSkuInfo = getCurrentSkuInfo()
  const quantity = scene.value === 'seckill' || scene.value === 'groupBuy' ? 1 : selectedQuantity.value

  if (purchaseMode.value === 'buy') {
    closeCartPopup()
    navigateToOrderConfirm(currentSkuInfo.id, quantity)
    return
  }

  authRequest({
    url: `${BASE_API}/app/cartItem/create`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      skuId: currentSkuInfo.id,
      quantity
    }
  }, (res) => {
    if (res.data.code === 0) {
      uni.showToast({
        title: '已添加到购物车',
        icon: 'success'
      })
      closeCartPopup()
      return
    }

    uni.showToast({
      title: res.data.message || '添加购物车失败',
      icon: 'none'
    })
  }, (error) => {
    console.error('加入购物车请求失败:', error)
    uni.showToast({
      title: '请求失败，请稍后重试',
      icon: 'none'
    })
  })
}

function buyNow() {
  if (!shopPurchasable.value) {
    uni.showToast({ title: shopStatusText.value, icon: 'none' })
    return
  }
  if (scene.value === 'groupBuy' && groupOptions.hasJoinedActivity) {
    uni.showToast({ title: '你已参与本活动的拼团', icon: 'none' })
    openGroupSelector()
    return
  }
  purchaseMode.value = 'buy'
  showSpec.value = true
}

function addToFavorites() {
  if (!getToken()) {
    handleAuthFailure()
    return
  }

  if (isCollected.value) {
    cancelCollect()
  } else {
    addCollect()
  }
}

function addCollect() {
  const sourceSpuId = getSourceSpuId()
  if (!sourceSpuId) {
    return
  }
  authRequest({
    url: `${BASE_API}/app/productFavorites/add`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      id: sourceSpuId
    }
  }, (res) => {
    if (res.data.code === 0 && res.data.data && res.data.data.success) {
      isCollected.value = true
      uni.showToast({
        title: '收藏成功',
        icon: 'success'
      })
      return
    }

    if (res.data.code === 401) {
      handleAuthFailure()
      return
    }

    uni.showToast({
      title: res.data.message || '收藏失败',
      icon: 'none'
    })
  }, (error) => {
    console.error('收藏失败', error)
    uni.showToast({
      title: '收藏失败',
      icon: 'none'
    })
  })
}

function cancelCollect() {
  const sourceSpuId = getSourceSpuId()
  if (!sourceSpuId) {
    return
  }
  authRequest({
    url: `${BASE_API}/app/productFavorites/remove`,
    method: 'POST',
    header: {
      'Content-Type': 'application/json'
    },
    data: {
      id: sourceSpuId
    }
  }, (res) => {
    if (res.data.code === 0 && res.data.data && res.data.data.success) {
      isCollected.value = false
      uni.showToast({
        title: '已取消收藏',
        icon: 'success'
      })
      return
    }

    if (res.data.code === 401) {
      handleAuthFailure()
      return
    }

    uni.showToast({
      title: res.data.message || '取消收藏失败',
      icon: 'none'
    })
  }, (error) => {
    console.error('取消收藏失败', error)
    uni.showToast({
      title: '取消收藏失败',
      icon: 'none'
    })
  })
}

function checkCollectStatus() {
  const sourceSpuId = getSourceSpuId()
  if (!getToken() || !sourceSpuId) {
    return
  }

  authRequest({
    url: `${BASE_API}/app/productFavorites/status?spuId=${sourceSpuId}`,
    method: 'GET'
  }, (res) => {
    if (res.statusCode === 200 && res.data.code === 0) {
      isCollected.value = !!res.data.data.result
    } else if (res.statusCode === 401) {
      handleAuthFailure()
    } else {
      console.error('检查收藏状态失败:', res.data && res.data.message)
    }
  }, (error) => {
    console.error('检查收藏状态请求失败:', error)
  })
}

function getSourceSpuId() {
  return product.value.sourceSpuId || product.value.id
}


function selectSpecOption(specId, optId) {
  if (selectedSpecs[specId] === optId) {
    delete selectedSpecs[specId]
    return
  }

  selectedSpecs[specId] = optId
}

function selectSku(sku) {
  selectedSku.value = sku
}

function isWithinActivityTime() {
  if (scene.value !== 'seckill' && scene.value !== 'groupBuy') {
    return true
  }

  if (!activityBeginTime.value || !activityEndTime.value) {
    return true
  }

  const beginTime = new Date(activityBeginTime.value)
  const endTime = new Date(activityEndTime.value)
  if (Number.isNaN(beginTime.getTime()) || Number.isNaN(endTime.getTime())) {
    return true
  }

  const now = new Date()
  return now >= beginTime && now <= endTime
}

function getSelectedSpecDesc() {
  const selected = []
  specs.value.forEach((spec) => {
    const selectedOptId = selectedSpecs[spec.specId]
    if (!selectedOptId) {
      return
    }

    const selectedOpt = (spec.opts || []).find((opt) => opt.optId === selectedOptId)
    if (selectedOpt) {
      selected.push(`${spec.specName}:${selectedOpt.optName}`)
    }
  })

  return selected.join(' ')
}

function getCurrentSkuInfo() {
  if (scene.value === 'seckill' || scene.value === 'groupBuy') {
    if (!selectedSku.value) {
      return { id: null, price: null, stock: 0 }
    }

    return {
      id: selectedSku.value.id,
      price: selectedSku.value.price,
      stock: selectedSku.value.stock
    }
  }

  const selectedOptIds = Object.values(selectedSpecs).filter(Boolean).map((id) => id.toString()).sort()
  if (!Array.isArray(skus.value)) {
    return { id: null, price: null, stock: 0 }
  }

  const matchedSku = skus.value.find((sku) => {
    if (!sku.specCode) {
      return false
    }

    const skuOptIdsSorted = sku.specCode.split('-').sort()
    return selectedOptIds.length === skuOptIdsSorted.length && selectedOptIds.every((id) => skuOptIdsSorted.includes(id))
  })

  if (!matchedSku) {
    return { id: null, price: null, stock: 0 }
  }

  return {
    id: matchedSku.id,
    price: matchedSku.price,
    stock: matchedSku.stock
  }
}

function isOptionDisabled(specId, optId) {
  if (scene.value === 'seckill' || scene.value === 'groupBuy') {
    return false
  }

  const tempSelectedSpecs = { ...selectedSpecs, [specId]: optId }
  const selectedOptIds = Object.values(tempSelectedSpecs).filter(Boolean).map((id) => id.toString()).sort()

  if (!Array.isArray(skus.value) || skus.value.length === 0) {
    return false
  }

  const hasMatchingSku = skus.value.some((sku) => {
    if (!sku.specCode) {
      return false
    }

    const skuOptIdsSorted = sku.specCode.split('-').sort()
    return selectedOptIds.every((id) => skuOptIdsSorted.includes(id))
  })

  return !hasMatchingSku
}

function decreaseQuantity() {
  if (selectedQuantity.value > 1) {
    selectedQuantity.value -= 1
  }
}

function increaseQuantity() {
  const currentStock = getCurrentSkuInfo().stock
  if (selectedQuantity.value < currentStock) {
    selectedQuantity.value += 1
  }
}

async function confirmSpec() {
  if (!validateCurrentSelection()) {
    return
  }

  const currentSkuInfo = getCurrentSkuInfo()
  const quantity = scene.value === 'seckill' || scene.value === 'groupBuy' ? 1 : selectedQuantity.value

  closeSpecPopup()

  if (purchaseMode.value !== 'buy') {
    uni.showToast({
      title: '已选择规格',
      icon: 'success'
    })
    return
  }

  if (scene.value === 'seckill') {
    uni.showLoading({ title: '正在抢购...' })
    try {
      await requestSeckillOrder(currentSkuInfo.id)
      uni.showLoading({ title: '加载订单信息...' })
      const previewData = await requestSeckillPreview(currentSkuInfo.id, quantity)
      uni.hideLoading()
      navigateToOrderConfirm(currentSkuInfo.id, quantity, previewData)
    } catch (error) {
      uni.hideLoading()
      console.error('秒杀流程失败:', error)
      uni.showToast({
        title: error.message || '秒杀失败',
        icon: 'none'
      })
    }
    return
  }

  if (scene.value === 'groupBuy') {
    navigateToOrderConfirm(currentSkuInfo.id, 1)
    return
  }

  navigateToOrderConfirm(currentSkuInfo.id, quantity)
}

onLoad((options = {}) => {
  const productId = options.productId || options.id
  const sceneValue = options.scene || ''
  scene.value = sceneValue
  currentProductId.value = productId || ''

  if (sceneValue === 'seckill' || sceneValue === 'groupBuy') {
    activityBeginTime.value = options.activityBeginTime ? decodeURIComponent(options.activityBeginTime) : ''
    activityEndTime.value = options.activityEndTime ? decodeURIComponent(options.activityEndTime) : ''
    activityId.value = options.activityId || ''
    groupId.value = options.groupId || ''
    groupJoinMode.value = options.groupId ? 'specific' : 'create'
  }

  fetchProductDetail(productId, sceneValue)
})

onReady(() => {
  nextTick(() => {
    measureSections()
  })
})

onShareAppMessage(() => ({
  title: product.value.name || '商品详情',
  path: buildSharePath(),
  imageUrl: banners.value[0] || ''
}))

onShareTimeline(() => ({
  title: product.value.name || '商品详情',
  query: buildSharePath().split('?')[1] || '',
  imageUrl: banners.value[0] || ''
}))
</script>

<style scoped>
		.product-detail-container {
			height: 100vh;
			position: relative;
		}

		.group-buy-choice {
			position: fixed;
			left: 0;
			right: 0;
			bottom: 104rpx;
			z-index: 90;
			padding: 14rpx 24rpx 18rpx;
			background: #fff7f0;
			box-shadow: 0 -4rpx 16rpx rgba(117, 67, 28, 0.08);
		}

		.group-choice-title {
			margin-bottom: 10rpx;
			color: #56351d;
			font-size: 24rpx;
			font-weight: 600;
		}

		.group-choice-summary {
			display: flex;
			align-items: center;
			justify-content: space-between;
			color: #7e4c2c;
			font-size: 26rpx;
		}

		.group-choice-link {
			color: #dc6430;
			font-size: 24rpx;
		}

		.group-selector-popup {
			position: fixed;
			z-index: 300;
			top: 0;
			right: 0;
			bottom: 0;
			left: 0;
			display: flex;
			align-items: flex-end;
			background: rgba(0, 0, 0, 0.45);
		}

		.group-selector-content {
			box-sizing: border-box;
			width: 100%;
			max-height: 76vh;
			padding: 30rpx 28rpx calc(30rpx + env(safe-area-inset-bottom));
			background: #fffaf6;
			border-radius: 28rpx 28rpx 0 0;
		}

		.group-selector-header {
			display: flex;
			align-items: flex-start;
			justify-content: space-between;
			padding-bottom: 24rpx;
		}

		.group-selector-title {
			display: block;
			color: #392115;
			font-size: 34rpx;
			font-weight: 700;
		}

		.group-selector-subtitle {
			display: block;
			margin-top: 8rpx;
			color: #9a6745;
			font-size: 24rpx;
		}

		.group-joined-tip {
			padding: 24rpx;
			color: #9a5c21;
			font-size: 26rpx;
			line-height: 1.6;
			background: #fff0d9;
			border-radius: 16rpx;
		}

		.group-random-card,
		.group-option-card,
		.group-create-card {
			display: flex;
			align-items: center;
			justify-content: space-between;
			box-sizing: border-box;
			width: 100%;
			margin-bottom: 16rpx;
			padding: 24rpx;
			background: #fff;
			border: 2rpx solid #f2ded0;
			border-radius: 18rpx;
		}

		.group-random-card {
			background: linear-gradient(135deg, #fff0e3, #fff8f1);
			border-color: #f49c66;
		}

		.group-card-title,
		.group-leader-name {
			display: block;
			color: #4b2818;
			font-size: 28rpx;
			font-weight: 600;
		}

		.group-card-desc,
		.group-option-progress {
			display: block;
			margin-top: 8rpx;
			color: #9a7b67;
			font-size: 23rpx;
		}

		.group-card-action,
		.group-option-expire {
			color: #d85d2b;
			font-size: 24rpx;
		}

		.group-list-scroll {
			max-height: 53vh;
		}

		.group-option-card.active {
			background: #fff2e9;
			border-color: #dc6430;
		}

		.group-option-card.disabled {
			background: #fafafa;
			border-color: #e8e2de;
		}

		.group-my-card {
			background: #fff4e9;
			border-color: #e89b61;
		}

		.group-option-side {
			display: flex;
			align-items: flex-end;
			flex-direction: column;
			gap: 8rpx;
		}

		.group-option-status {
			color: #895536;
			font-size: 24rpx;
			font-weight: 600;
		}

		.group-my-label {
			padding: 4rpx 10rpx;
			color: #c65322;
			font-size: 21rpx;
			background: #ffe4d0;
			border-radius: 999rpx;
		}

		.group-create-card {
			border-style: dashed;
		}

		.group-create-card.disabled {
			opacity: 0.5;
		}

	.floating-section-tabs {
		position: fixed;
		left: 0;
		right: 0;
		z-index: 120;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 12rpx 24rpx;
		background-color: rgba(255, 255, 255, 0.96);
		border-bottom: 1rpx solid #f1f1f1;
		transform: translateY(-8rpx);
		transition: transform 0.2s ease;
	}

	.floating-section-tabs.visible {
		transform: translateY(0);
	}

	.floating-tab-item {
		position: relative;
		padding: 10rpx 28rpx 14rpx;
		font-size: 28rpx;
		color: #666;
		font-weight: 500;
	}

	.floating-tab-item.active {
		color: #111;
		font-weight: 600;
	}

	.floating-tab-item.active::after {
		content: '';
		position: absolute;
		left: 50%;
		bottom: 0;
		transform: translateX(-50%);
		width: 42rpx;
		height: 4rpx;
		border-radius: 999rpx;
		background-color: #111;
	}
	
	.detail-scroll {
		height: 100vh;
		margin-bottom: 100rpx;
		padding-top: 0;
	}

	.base-section {
		background-color: #fff;
	}
	
	.product-swiper {
		height: 500rpx;
	}
	
	.swiper-image {
		width: 100%;
		height: 100%;
	}
	
	.price-section {
		padding: 20rpx;
		background-color: #fff;
	}
	
	.current-price {
		font-size: 40rpx;
		color: #ff0000;
		font-weight: bold;
		margin-right: 20rpx;
	}
	
	.original-price {
		font-size: 28rpx;
		color: #888;
		text-decoration: line-through;
	}
	
	.sales-info {
		display: flex;
		margin-top: 10rpx;
	}
	
	.sales-count, .collect-count {
		font-size: 24rpx;
		color: #888;
		margin-right: 20rpx;
	}
	
	.name-section {
		padding: 20rpx;
		background-color: #fff;
	}
	
	.product-name {
		font-size: 32rpx;
		font-weight: bold;
		margin-bottom: 0;
	}
    
    .review-section {
        margin-top: 20rpx;
        padding: 20rpx;
        background-color: #fff;
    }
    
    .review-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 20rpx;
    }
    
    .review-title {
        display: flex;
        align-items: center;
    }
    
    .title-text {
        font-size: 30rpx;
        font-weight: bold;
        margin-right: 20rpx;
    }
    
    .good-rate {
        font-size: 24rpx;
        color: #ff5000;
        background-color: #fff1eb;
        padding: 2rpx 10rpx;
        border-radius: 20rpx;
    }
    
    .review-more {
        font-size: 24rpx;
        color: #999;
        display: flex;
        align-items: center;
    }
    
    .arrow {
        margin-left: 6rpx;
    }
    
    .rp-user {
        display: flex;
        align-items: center;
        margin-bottom: 10rpx;
    }
    
    .rp-avatar {
        width: 40rpx;
        height: 40rpx;
        border-radius: 50%;
        margin-right: 10rpx;
        background-color: #eee;
    }
    
    .rp-name {
        font-size: 24rpx;
        color: #666;
    }
    
    .rp-content {
        font-size: 26rpx;
        color: #333;
        line-height: 1.4;
    }

    .rp-replies {
        margin-top: 14rpx;
    }

    .rp-reply {
        padding: 14rpx 16rpx;
        border-radius: 8rpx;
        background-color: #f7f7f7;
        color: #666;
        font-size: 24rpx;
        line-height: 1.5;
    }

    .rp-reply + .rp-reply {
        margin-top: 10rpx;
    }

    .rp-reply-label {
        color: #333;
        font-weight: 600;
    }

    .rp-images {
        display: flex;
        flex-wrap: wrap;
        gap: 12rpx;
        margin-top: 16rpx;
    }

    .rp-image-slot {
        width: 160rpx;
        height: 160rpx;
        border-radius: 8rpx;
        overflow: hidden;
        background-color: #f1f1f1;
    }

    .rp-image {
        width: 100%;
        height: 100%;
    }

	.review-empty {
		padding: 20rpx 0 10rpx;
		font-size: 26rpx;
		color: #999;
	}
    
    .text-ellipsis {
        overflow: hidden;
        text-overflow: ellipsis;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
    }
	
	.detail-section {
		padding: 20rpx;
		padding-bottom: calc(136rpx + env(safe-area-inset-bottom));
		background-color: #fff;
	}

	.detail-section.with-group-choice {
		padding-bottom: calc(286rpx + env(safe-area-inset-bottom));
	}
	
	.section-title {
		font-size: 32rpx;
		font-weight: bold;
		margin-bottom: 20rpx;
	}
	
	.detail-content {
		width: 100%;
		padding: 0 20rpx;
		box-sizing: border-box;
	}
	
	.detail-content rich-text {
		width: 100%;
	}
	
	.detail-image {
		width: 100%;
		height: 400rpx;
		margin-bottom: 20rpx;
	}
	
	.detail-text {
		font-size: 28rpx;
		line-height: 40rpx;
		margin-bottom: 20rpx;
		padding: 0 20rpx;
	}
	
	.bottom-bar {
		display: flex;
		height: 100rpx;
		position: fixed;
		bottom: 0;
		left: 0;
		width: 100%;
		background-color: #fff;
		border-top: 1rpx solid #eee;
		z-index: 100;
	}
	
	.bar-item {
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
	}
	
	.cart-item {
		flex: 2;
		background-color: #ff9900;
		color: #fff;
	}
	
	.buy-item {
		flex: 2;
		background-color: #ff0000;
		color: #fff;
	}
	
	.icon {
		font-size: 40rpx;
		margin-bottom: 5rpx;
	}
	
	.cart-text, .buy-text {
		font-size: 32rpx;
		font-weight: bold;
	}
	
	.buy-text {
		color: #fff;
	}
	
	.spec-popup, .cart-popup {
		position: fixed;
		top: 0;
		left: 0;
		width: 100%;
		height: 100%;
		background-color: rgba(0, 0, 0, 0.5);
		z-index: 200;
		display: flex;
		justify-content: center;
		align-items: flex-end;
	}
	
	.popup-content {
		width: 100%;
		background-color: #fff;
		padding: 20rpx;
		border-top-left-radius: 20rpx;
		border-top-right-radius: 20rpx;
		position: relative;
	}
	
	.close-btn {
		position: absolute;
		top: 20rpx;
		right: 20rpx;
		font-size: 40rpx;
	}
	
	.popup-header {
		display: flex;
		margin-bottom: 30rpx;
	}
	
	.popup-image {
		width: 192rpx;
		height: 144rpx;
		flex: 0 0 192rpx;
		margin-right: 20rpx;
	}
	
	.popup-info {
		display: flex;
		flex-direction: column;
		justify-content: center;
	}
	
	.popup-price {
		font-size: 36rpx;
		color: #ff0000;
		margin-bottom: 10rpx;
	}
	
	.popup-spec {
		font-size: 24rpx;
		color: #888;
	}
	
	.popup-stock {
		font-size: 24rpx;
		color: #333;
	}
	
	.popup-stock.out-of-stock {
		color: #ff0000;
	}
	
	.spec-options {
		margin-bottom: 30rpx;
	}
	
	.spec-title {
		font-size: 28rpx;
		font-weight: bold;
		margin-bottom: 20rpx;
	}
	
	.spec-list {
		display: flex;
		flex-wrap: wrap;
	}
	
	.spec-item {
		padding: 10rpx 20rpx;
		border: 1rpx solid #eee;
		border-radius: 10rpx;
		margin-right: 20rpx;
		margin-bottom: 20rpx;
	}
	
	.spec-item.active {
		border-color: #ff0000;
		color: #ff0000;
	}
	
	.spec-item.disabled {
		opacity: 0.5;
		cursor: not-allowed;
		background-color: #e0e0e0; /* 加深的灰色背景 */
	}
	
	.quantity-selector {
		display: flex;
		justify-content: space-between;
		align-items: center;
		margin-bottom: 30rpx;
	}
	
	.quantity-title {
		font-size: 28rpx;
		font-weight: bold;
	}
	
	.quantity-controls {
		display: flex;
		align-items: center;
	}
	
	.control-btn {
		padding: 10rpx 20rpx;
		border: 1rpx solid #eee;
	}
	
	.quantity {
		padding: 10rpx 30rpx;
		border-top: 1rpx solid #eee;
		border-bottom: 1rpx solid #eee;
	}
	
	.confirm-btn {
				background-color: #ff0000;
				color: #fff;
				padding: 20rpx;
				text-align: center;
				border-radius: 10rpx;
			}
			
			/* 秒杀场景下的SKU列表样式 */
			.sku-list {
				margin-bottom: 30rpx;
			}
			
			.sku-items {
				display: flex;
				flex-direction: column;
				gap: 15rpx;
			}
			
			.sku-item {
				display: flex;
				padding: 20rpx;
				border: 1rpx solid #eee;
				border-radius: 10rpx;
				align-items: center;
			}
			
			.sku-item.active {
				border-color: #ff0000;
				background-color: #fff5f5;
			}
			
			.sku-image-container {
				margin-right: 20rpx;
			}
			
			.sku-image {
				width: 120rpx;
				height: 120rpx;
				border-radius: 8rpx;
			}
			
			.sku-info {
				flex: 1;
				display: flex;
				flex-direction: column;
				gap: 10rpx;
			}
			
			.sku-name {
				font-size: 28rpx;
				font-weight: bold;
				color: #333;
			}
			
			.sku-price {
				font-size: 32rpx;
				color: #ff0000;
				font-weight: bold;
			}
			
			.sku-stock {
				font-size: 24rpx;
				color: #888;
			}
			
			.sku-stock.out-of-stock {
				color: #ff0000;
			}
</style>

<style scoped>
.product-detail-container {
  color: var(--ym-ink);
  background: var(--ym-paper);
}

.detail-state {
  display: flex;
  min-height: 60vh;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  gap: 16rpx;
  box-sizing: border-box;
  padding: calc(var(--status-bar-height) + 120rpx) 48rpx 80rpx;
  text-align: center;
}

.detail-state-title {
  color: var(--ym-ink);
  font-size: 32rpx;
  font-weight: 700;
}

.detail-state-desc {
  color: var(--ym-muted);
  font-size: 25rpx;
  line-height: 1.6;
}

.detail-state-action {
  margin-top: 12rpx;
  padding: 16rpx 34rpx;
  border-radius: 999rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 25rpx;
}

.detail-scroll {
  box-sizing: border-box;
  margin-bottom: calc(116rpx + env(safe-area-inset-bottom));
  background: var(--ym-paper);
}

.product-swiper {
  height: 650rpx;
  background: #edf1ee;
}

.product-image-placeholder {
  display: flex;
  height: 650rpx;
  align-items: center;
  justify-content: center;
  color: var(--ym-muted);
  background: #edf1ee;
  font-size: 25rpx;
}

.swiper-image {
  object-fit: cover;
}

.price-section {
  padding: 28rpx 24rpx 14rpx;
}

.current-price,
.popup-price,
.sku-price {
  color: var(--ym-price);
}

.current-price {
  font-size: 46rpx;
  letter-spacing: -1rpx;
}

.original-price,
.sales-count,
.collect-count,
.review-more,
.review-empty,
.popup-spec,
.sku-stock,
.end-text {
  color: var(--ym-muted);
}

.sales-info {
  justify-content: space-between;
  margin-top: 16rpx;
}

.sales-count,
.collect-count {
  margin-right: 0;
}

.name-section {
  padding: 8rpx 24rpx 30rpx;
}

.name-section .product-name {
  color: var(--ym-ink);
  font-size: 34rpx;
  line-height: 1.45;
}

.review-section,
.detail-section {
  margin: 18rpx 24rpx 0;
  padding: 24rpx;
  border: 1rpx solid var(--ym-line);
  border-radius: var(--ym-radius-card);
  background: var(--ym-surface);
}

.review-section-separated {
  border-top: 16rpx solid var(--ym-paper);
}

.review-header {
  padding-bottom: 18rpx;
  border-bottom: 1rpx solid #edf0ed;
}

.title-text,
.section-title {
  color: var(--ym-ink);
  font-size: 30rpx;
}

.good-rate {
  color: var(--ym-price);
  border-radius: 8rpx;
  background: var(--ym-price-soft);
}

.review-item + .review-item {
  margin-top: 22rpx;
  padding-top: 22rpx;
  border-top: 1rpx solid #edf0ed;
}

.rp-content,
.rp-reply-label,
.sku-name,
.popup-stock {
  color: var(--ym-ink-secondary);
}

.rp-reply {
  border-radius: var(--ym-radius-control);
  background: var(--ym-paper);
}

.rp-image-slot {
  border-radius: 16rpx;
  background: var(--ym-paper);
}

.detail-content {
  padding: 0;
}

.floating-section-tabs {
  border-bottom-color: var(--ym-line);
  display: grid;
  height: 88rpx;
  grid-template-columns: repeat(3, 1fr);
  box-sizing: border-box;
  padding: 0;
  background: #fff;
}

.floating-tab-item {
  display: flex;
  height: 88rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 0;
  color: var(--ym-muted);
}

.floating-tab-item.active {
  color: var(--ym-brand);
}

.floating-tab-item.active::after {
  background: var(--ym-brand);
}

.group-buy-choice {
  bottom: calc(116rpx + env(safe-area-inset-bottom));
  padding: 16rpx 24rpx 18rpx;
  border-top: 1rpx solid var(--ym-line);
  background: var(--ym-brand-soft);
  box-shadow: none;
}

.group-choice-title,
.group-choice-summary {
  color: var(--ym-ink-secondary);
}

.group-choice-link {
  display: flex;
  align-items: center;
  gap: 4rpx;
  color: var(--ym-brand);
  font-weight: 700;
}

.group-selector-content,
.popup-content {
  box-sizing: border-box;
  padding: 30rpx 28rpx calc(30rpx + env(safe-area-inset-bottom));
  border-radius: 32rpx 32rpx 0 0;
  background: var(--ym-surface);
}

.group-selector-title,
.group-card-title,
.group-leader-name {
  color: var(--ym-ink);
}

.group-selector-subtitle,
.group-card-desc,
.group-option-progress {
  color: var(--ym-muted);
}

.group-random-card,
.group-option-card,
.group-create-card {
  border-color: var(--ym-line);
  border-radius: var(--ym-radius-card);
}

.group-random-card,
.group-option-card.active,
.group-my-card {
  border-color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.group-card-action,
.group-option-expire,
.group-option-status {
  color: var(--ym-brand);
}

.group-my-label {
  color: var(--ym-brand);
  border-radius: 8rpx;
  background: #d8e8df;
}

.bottom-bar {
  min-height: 116rpx;
  height: auto;
  box-sizing: border-box;
  padding-bottom: env(safe-area-inset-bottom);
  border-top-color: var(--ym-line);
  background: rgba(255, 255, 255, 0.98);
}

.bar-item,
.bottom-bar-item {
  color: var(--ym-muted);
  font-size: 22rpx;
}

.bar-item .icon,
.bottom-bar-item .icon {
  font-size: 34rpx;
}

.bottom-action-icon {
  width: 34rpx;
  height: 34rpx;
  margin-bottom: 6rpx;
}

.cart-item {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.buy-item {
  background: var(--ym-brand);
}

.cart-text,
.buy-text {
  font-size: 28rpx;
}

.product-shop-closed {
	margin: 0 24rpx 24rpx;
	padding: 20rpx 24rpx;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20rpx;
	border-radius: 18rpx;
	background: #fff5e6;
	color: #8a5414;
}

.product-shop-closed-title {
	font-size: 26rpx;
	font-weight: 700;
}

.product-shop-closed-copy {
	font-size: 22rpx;
	color: #9a6a2f;
	text-align: right;
}

.cart-item.disabled,
.buy-item.disabled,
.confirm-btn.disabled {
	background: #c8cfca !important;
	color: #ffffff !important;
}

.popup-image,
.sku-image {
  overflow: hidden;
  border-radius: 18rpx;
  background: var(--ym-paper);
}

.spec-item,
.sku-item {
  border-color: var(--ym-line);
  border-radius: var(--ym-radius-control);
  background: var(--ym-paper);
}

.spec-item.active,
.sku-item.active {
  color: var(--ym-brand);
  border-color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.quantity-controls {
  width: 232rpx;
  height: 72rpx;
  overflow: hidden;
  border: 1rpx solid var(--ym-line);
  border-radius: var(--ym-radius-control);
}

.control-btn,
.quantity {
  display: flex;
  height: 72rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  padding: 0;
  border: 0;
}

.control-btn {
  width: 72rpx;
  flex: 0 0 72rpx;
  background: var(--ym-paper);
}

.quantity {
  width: 88rpx;
  background: var(--ym-surface);
}

.confirm-btn {
  padding: 22rpx;
  color: #fff;
  border-radius: var(--ym-radius-control);
  background: var(--ym-brand);
}

/* 商品详情精修：白色连续内容面、真实指标和轮播图浮层操作。 */
.product-gallery {
  position: relative;
}

.detail-side-actions {
  position: absolute;
  z-index: 5;
  top: auto;
  right: 24rpx;
  bottom: 24rpx;
  display: flex;
  flex-direction: row;
  gap: 4rpx;
  padding: 8rpx;
  border: 1rpx solid rgba(255, 255, 255, .72);
  border-radius: 999rpx;
  background: rgba(255, 255, 255, .9);
  box-shadow: 0 10rpx 32rpx rgba(18, 38, 29, .14);
}

.detail-side-action {
  display: flex;
  width: 64rpx;
  height: 64rpx;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  box-shadow: none;
}

.detail-side-action::after {
  border: 0;
}

.detail-side-action.active {
  background: var(--ym-price-soft);
}

.price-section {
  padding: 30rpx 32rpx 16rpx;
  background: var(--ym-surface);
}

.current-price {
  margin-right: 0;
  font-size: 44rpx;
}

.sales-info {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20rpx;
  margin-top: 24rpx;
  padding-top: 20rpx;
  border-top: 1rpx solid var(--ym-line);
}

.sales-count {
  min-width: 0;
  margin-right: 0;
  color: var(--ym-muted);
  font-size: 22rpx;
  white-space: nowrap;
}

.name-section {
  display: flex;
  padding: 8rpx 32rpx 30rpx;
  flex-direction: column;
  gap: 12rpx;
  background: var(--ym-surface);
}

.product-subtitle {
  color: var(--ym-muted);
  font-size: 25rpx;
  line-height: 1.55;
}

.spec-choice-row {
  display: grid;
  min-height: 108rpx;
  grid-template-columns: 72rpx minmax(0, 1fr) 34rpx;
  align-items: center;
  gap: 14rpx;
  box-sizing: border-box;
  padding: 0 32rpx;
  border-top: 16rpx solid var(--ym-paper);
  border-bottom: 16rpx solid var(--ym-paper);
  background: var(--ym-surface);
}

.spec-choice-label {
  color: var(--ym-muted);
  font-size: 24rpx;
}

.spec-choice-value {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 26rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.review-section,
.detail-section {
  margin: 0;
  padding: 30rpx 32rpx;
  border: 0;
  border-radius: 0;
  background: var(--ym-surface);
}

.review-header {
  margin-bottom: 0;
  padding-bottom: 20rpx;
  border-bottom: 0;
}

.review-title,
.detail-section-heading {
  display: flex;
  align-items: center;
  gap: 12rpx;
}

.shelf-mark {
  width: 8rpx;
  height: 28rpx;
  flex: 0 0 8rpx;
  border-radius: 2rpx;
  background: var(--ym-brand);
}

.title-text,
.section-title {
  margin: 0;
  margin-right: 0;
  color: var(--ym-ink);
  font-size: 30rpx;
  font-weight: 700;
  line-height: 28rpx;
}

.review-more {
  gap: 6rpx;
  color: var(--ym-muted);
  font-size: 24rpx;
}

.review-item {
  padding: 24rpx 0;
  border-top: 1rpx solid var(--ym-line);
}

.review-item + .review-item {
  margin-top: 0;
  padding-top: 24rpx;
}

.rp-user {
  display: grid;
  grid-template-columns: 76rpx minmax(0, 1fr) auto;
  align-items: center;
  gap: 20rpx;
  margin-bottom: 0;
}

.rp-avatar {
  width: 76rpx;
  height: 76rpx;
  flex: 0 0 76rpx;
  margin-right: 0;
}

.rp-name {
  overflow: hidden;
  color: var(--ym-ink);
  font-size: 25rpx;
  font-weight: 600;
  white-space: nowrap;
  text-overflow: ellipsis;
}

.rp-time {
  margin-left: 0;
  color: var(--ym-muted);
  font-size: 22rpx;
  white-space: nowrap;
}

.rp-content,
.rp-images,
.rp-replies {
  margin-left: 96rpx;
}

.rp-content {
  margin-top: 16rpx;
  line-height: 1.65;
}

.rp-images {
  gap: 16rpx;
  margin-top: 18rpx;
}

.rp-image-slot {
  width: 128rpx;
  height: 128rpx;
  border-radius: 16rpx;
}

.rp-replies {
  overflow: hidden;
  margin-top: 18rpx;
  padding: 20rpx 24rpx;
  border-radius: 16rpx;
  background: var(--ym-surface-subtle);
}

.rp-replies .rp-reply {
  margin: 0;
  padding: 0;
  border-radius: 0;
  color: var(--ym-ink-secondary);
  background: transparent;
  font-size: 22rpx;
  line-height: 1.6;
}

.rp-replies .rp-reply + .rp-reply {
  margin-top: 10rpx;
  border-top: 0;
}

.rp-replies .rp-reply-label {
  color: var(--ym-brand);
}

.rp-more-replies {
  display: flex;
  min-height: 0;
  align-items: center;
  gap: 4rpx;
  box-sizing: border-box;
  margin-top: 14rpx;
  padding: 0;
  border-top: 0;
  color: var(--ym-brand);
  font-size: 22rpx;
  font-weight: 700;
}

.detail-section-heading {
  margin-bottom: 20rpx;
}

.detail-section {
  margin-top: 16rpx;
  padding-bottom: calc(156rpx + env(safe-area-inset-bottom));
}

.detail-section.with-group-choice {
  padding-bottom: calc(306rpx + env(safe-area-inset-bottom));
}

.popup-content {
  padding-bottom: calc(52rpx + env(safe-area-inset-bottom));
}

.detail-scroll {
  margin-bottom: calc(124rpx + env(safe-area-inset-bottom));
}

.group-buy-choice {
  bottom: calc(124rpx + env(safe-area-inset-bottom));
}

.bottom-bar {
  display: grid;
  min-height: 124rpx;
  height: auto;
  grid-template-columns: 96rpx 96rpx minmax(0, 1fr) minmax(0, 1fr);
  align-items: center;
  gap: 14rpx;
  box-sizing: border-box;
  padding: 16rpx 20rpx calc(16rpx + env(safe-area-inset-bottom));
  border-top: 1rpx solid var(--ym-line);
  background: rgba(255, 255, 255, .98);
}

.bottom-bar.single-shop-bottom-bar {
  grid-template-columns: 96rpx minmax(0, 1fr) minmax(0, 1fr);
}

.bottom-bar.campaign-bottom-bar {
  grid-template-columns: 96rpx 96rpx minmax(0, 1fr);
}

.bottom-bar.single-shop-bottom-bar.campaign-bottom-bar {
  grid-template-columns: 96rpx minmax(0, 1fr);
}

.bottom-bar .bar-item {
  display: flex;
  min-width: 0;
  height: 92rpx;
  align-items: center;
  justify-content: center;
  box-sizing: border-box;
  flex: none;
  border-radius: 18rpx;
}

.bottom-bar .bar-item:not(.cart-item):not(.buy-item) {
  flex-direction: column;
  gap: 4rpx;
  color: var(--ym-muted);
  background: transparent;
}

.bottom-bar .cart-item {
  color: var(--ym-brand);
  background: var(--ym-brand-soft);
}

.bottom-bar .buy-item {
  color: #fff;
  background: var(--ym-brand);
}
</style>
