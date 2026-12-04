<template>
  <view class="about-page">
    <view v-if="legalType" class="legal-page">
      <view v-if="loading" class="legal-state">正在加载内容...</view>
      <template v-else>
        <view v-if="showAgreement" class="legal-section">
          <text class="legal-title">服务协议</text>
          <rich-text class="legal-content" :nodes="agreementContent"></rich-text>
        </view>
        <view v-if="showPrivacy" class="legal-section">
          <text class="legal-title">隐私政策</text>
          <rich-text class="legal-content" :nodes="privacyPolicyContent"></rich-text>
        </view>
      </template>
    </view>
    <view v-else-if="shopApp && shopContext" class="shop-brand-card">
      <image v-if="shopLogo" class="shop-brand-logo" :src="shopLogo" mode="aspectFill" />
      <view v-else class="shop-brand-mark">{{ String(shopContext.shopName || '店').slice(0, 1) }}</view>
      <text class="shop-brand-name">{{ shopContext.shopName }}</text>
      <text class="shop-brand-no">店铺编号 {{ shopContext.shopNo }}</text>
      <text class="shop-brand-copy">欢迎来到 {{ shopContext.shopName }}，店内商品、优惠活动与客户服务均由当前店铺提供。</text>
      <view class="about-info-list shop-service-list">
        <view class="about-info-row" @click="openService">
          <view><AppIcon name="message" tone="ink" :size="34" /><text>联系客服</text></view>
          <AppIcon name="chevron" tone="muted" :size="30" />
        </view>
        <view class="about-info-row" @click="openLegal('legal')">
          <view><AppIcon name="order" tone="ink" :size="34" /><text>服务协议与隐私政策</text></view>
          <AppIcon name="chevron" tone="muted" :size="30" />
        </view>
      </view>
    </view>
    <view v-else class="about-platform">
      <view class="about-mark">Y</view>
      <text class="about-name">Yeah Mall</text>
      <text v-if="content" class="about-content">{{ content }}</text>
      <text v-else-if="!loading" class="about-content">一个面向多店铺零售场景的开源商城项目，覆盖商品、交易、营销、评价、客服与会员积分。</text>
      <text v-else class="about-content">正在加载关于我们内容...</text>
      <view class="about-info-list">
        <view class="about-info-row static-row">
          <text>当前版本</text>
          <text class="about-version">{{ appVersion }}</text>
        </view>
        <view class="about-info-row" @click="openLegal('agreement')">
          <text>服务协议</text>
          <AppIcon name="chevron" tone="muted" :size="30" />
        </view>
        <view class="about-info-row" @click="openLegal('privacy')">
          <text>隐私政策</text>
          <AppIcon name="chevron" tone="muted" :size="30" />
        </view>
      </view>
    </view>
  </view>
</template>

<script setup>
import { computed, ref } from 'vue'
import { onLoad } from '@dcloudio/uni-app'
import AppIcon from '@/components/app-icon.vue'
import {
  fetchAboutContent,
  fetchLegalContent
} from '@/utils/api.js'
import { getStoragePreviewUrl } from '@/utils/config.js'
import { ensureMallAppContext, getMallAppContext, isShopAppBuild } from '@/utils/mall-app-context.js'

const shopApp = isShopAppBuild()
const shopContext = ref(getMallAppContext())
const content = ref('')
const loading = ref(false)
const legalType = ref('')
const agreementContent = ref('')
const privacyPolicyContent = ref('')
const appVersion = '1.0.0'
const showAgreement = computed(() => legalType.value === 'agreement' || legalType.value === 'legal')
const showPrivacy = computed(() => legalType.value === 'privacy' || legalType.value === 'legal')
const shopLogo = computed(() => shopContext.value?.shopLogo
  ? getStoragePreviewUrl(shopContext.value.shopLogo)
  : '')

const DEFAULT_AGREEMENT = `本服务协议为开源项目的默认示例内容。正式运营前，请由商城运营主体根据实际业务、服务范围和适用法律配置完整协议。\n\n使用本商城服务时，请遵守平台规则，不得利用本服务从事违法违规活动。商品交易、支付、配送、售后等具体权利义务，以订单信息、商家承诺及正式发布的服务协议为准。`
const DEFAULT_PRIVACY_POLICY = `本隐私政策为开源项目的默认示例内容。正式运营前，请由商城运营主体根据实际收集和处理的数据配置完整政策。\n\n为提供账号、购物、订单履约、支付结果、售后和客服服务，商城可能在必要范围内处理账号信息、订单信息、收货地址及客服记录。商城将采取合理措施保护相关信息，并依法提供查询、更正和删除等权利渠道。`

async function loadContent(options = {}) {
  const type = ['agreement', 'privacy', 'legal'].includes(options.type) ? options.type : ''
  legalType.value = type
  loading.value = true
  try {
    if (type) {
      const titles = { agreement: '服务协议', privacy: '隐私政策', legal: '服务协议与隐私政策' }
      uni.setNavigationBarTitle({ title: titles[type] })
      const legalContent = await fetchLegalContent()
      agreementContent.value = showAgreement.value
        ? (legalContent.serviceAgreement || DEFAULT_AGREEMENT)
        : ''
      privacyPolicyContent.value = showPrivacy.value
        ? (legalContent.privacyPolicy || DEFAULT_PRIVACY_POLICY)
        : ''
      return
    }
    if (shopApp) {
      shopContext.value = await ensureMallAppContext()
      uni.setNavigationBarTitle({ title: '品牌信息' })
      return
    }
    content.value = await fetchAboutContent()
  } catch (error) {
    if (type) {
      agreementContent.value = showAgreement.value ? DEFAULT_AGREEMENT : ''
      privacyPolicyContent.value = showPrivacy.value ? DEFAULT_PRIVACY_POLICY : ''
    }
    uni.showToast({ title: error.message || '获取内容失败', icon: 'none' })
  } finally {
    loading.value = false
  }
}

function openLegal(type) {
  uni.navigateTo({ url: `/pages/profile/about?type=${type}` })
}

function openService() {
  const shopId = shopContext.value?.shopId
  if (!shopId) return
  uni.navigateTo({
    url: `/pages/customer-service/index?shopId=${encodeURIComponent(shopId)}`
  })
}

onLoad((options = {}) => loadContent(options))
</script>

<style scoped>
.about-page {
  min-height: 100vh;
  background: #fff;
  box-sizing: border-box;
}

.about-platform { display: flex; min-height: 100vh; align-items: center; flex-direction: column; box-sizing: border-box; padding: 104rpx 48rpx 48rpx; text-align: center; }
.about-mark { display: flex; width: 132rpx; height: 132rpx; align-items: center; justify-content: center; border-radius: 32rpx; color: #fff; background: var(--ym-brand); font-size: 66rpx; font-weight: 700; }
.about-name { margin-top: 28rpx; color: var(--ym-ink); font-size: 40rpx; font-weight: 700; }

.shop-brand-card {
  display: flex;
  min-height: 520rpx;
  align-items: center;
  flex-direction: column;
  box-sizing: border-box;
  padding: 72rpx 40rpx 48rpx;
  text-align: center;
  background: var(--ym-surface);
}

.shop-brand-logo {
  width: 152rpx;
  height: 152rpx;
  border-radius: 36rpx;
  background: var(--ym-brand-soft);
}

.shop-brand-mark {
  display: grid;
  width: 152rpx;
  height: 152rpx;
  place-items: center;
  border-radius: 36rpx;
  color: #fff;
  background: var(--ym-brand);
  font-size: 60rpx;
  font-weight: 700;
}

.shop-brand-name {
  margin-top: 30rpx;
  color: var(--ym-ink);
  font-size: 40rpx;
  font-weight: 700;
}

.shop-brand-no {
  margin-top: 10rpx;
  color: var(--ym-muted);
  font-size: 23rpx;
}

.shop-brand-copy {
  max-width: 580rpx;
  margin-top: 36rpx;
  color: var(--ym-ink-secondary);
  font-size: 27rpx;
  line-height: 1.8;
}

.about-content {
  max-width: 620rpx;
  margin-top: 18rpx;
  color: var(--ym-ink-secondary);
  font-size: 22rpx;
  line-height: 1.7;
  white-space: pre-wrap;
}

.about-info-list {
  width: 100%;
  margin-top: 56rpx;
  border-top: 1rpx solid var(--ym-line);
}

.about-info-row {
  display: flex;
  min-height: 96rpx;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1rpx solid var(--ym-line);
  color: var(--ym-ink-secondary);
  font-size: 24rpx;
}

.about-info-row > view {
  display: flex;
  align-items: center;
  gap: 16rpx;
}

.about-version { color: var(--ym-ink); font-weight: 600; }

.shop-service-list {
  margin-top: 56rpx;
  text-align: left;
}

.legal-page {
  min-height: 100vh;
  box-sizing: border-box;
  padding: 20rpx 0 40rpx;
  background: var(--ym-paper);
}

.legal-section {
  display: flex;
  padding: 36rpx 32rpx 44rpx;
  flex-direction: column;
  background: var(--ym-surface);
}

.legal-section + .legal-section { margin-top: var(--ym-section-gap); }
.legal-title { color: var(--ym-ink); font-size: 34rpx; font-weight: 700; }
.legal-content { margin-top: 24rpx; color: var(--ym-ink-secondary); font-size: 25rpx; line-height: 1.9; white-space: pre-wrap; }
.legal-state { padding: 160rpx 32rpx; color: var(--ym-muted); font-size: 25rpx; text-align: center; background: var(--ym-surface); }
</style>
