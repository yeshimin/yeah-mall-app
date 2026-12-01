<script setup>
import { onLaunch, onShow } from '@dcloudio/uni-app'
import wsManager from '@/utils/websocket.js'
import {
  ensureMallAppContext,
  isMallAppContextInvalidError,
  isShopAppBuild
} from '@/utils/mall-app-context.js'
import { bindCurrentWxIdentity } from '@/utils/wx-identity.js'
import { getNotificationPreferences } from '@/utils/preferences.js'
import {
  captureInviteCodeFromQuery,
  recordDistributionVisit,
  savePendingInviteCode
} from '@/utils/distribution.js'

function captureInviteFromLaunch(options = {}) {
  let code = captureInviteCodeFromQuery(options.query || {})
  if (!code && typeof window !== 'undefined') {
    const search = new URLSearchParams(window.location.search)
    const hashQuery = String(window.location.hash || '').split('?')[1] || ''
    code = search.get('inviteCode') || new URLSearchParams(hashQuery).get('inviteCode') || ''
    if (code) savePendingInviteCode(code)
  }
  if (code && uni.getStorageSync('token')) {
    recordDistributionVisit(code).catch(() => {})
  }
}

function currentPageRoute() {
  const pages = getCurrentPages()
  return pages.length ? pages[pages.length - 1].route : ''
}

function handleServiceNotification(message) {
  if (message?.subCmd !== 'msg.mch2mem') return
  if (!getNotificationPreferences().service) return
  if (currentPageRoute() === 'pages/customer-service/index') return

  const payload = message.payload || {}
  const type = Number(payload.type ?? payload.msgType ?? 1)
  const title = type === 2
    ? '收到一张客服图片'
    : type === 3
      ? '收到一条客服视频'
      : type === 4
        ? '收到一个客服文件'
        : '收到新的客服消息'
  uni.showToast({ title, icon: 'none', duration: 2500 })
}

function ensureRealtimeConnection() {
  if (uni.getStorageSync('token') && !wsManager.getConnectionStatus()) {
    wsManager.init()
  }
}

function ensureWxIdentity() {
  if (!uni.getStorageSync('token')) return
  bindCurrentWxIdentity().catch((error) => {
    console.warn('微信身份绑定失败，将在后续启动时重试', error)
  })
}

onLaunch((options = {}) => {
  captureInviteFromLaunch(options)
  wsManager.on('biz-handle', 'cs-chat.mch', handleServiceNotification)
  ensureMallAppContext().catch((error) => {
    console.error('商城App上下文加载失败', error)
    if (isShopAppBuild() && isMallAppContextInvalidError(error)) {
      uni.reLaunch({ url: '/pages/index/index' })
    }
  })
  // 刷新或冷启动恢复登录态后，立即恢复客服长连接。
  ensureRealtimeConnection()
  ensureWxIdentity()
})

onShow(() => {
  // 从后台回到前台时检查连接，系统回收连接后可自动恢复。
  ensureRealtimeConnection()
})

</script>

<style>
	/*每个页面公共css */
	/*
	 * H5 橡皮筋回弹会露出页面组件之外的宿主节点。统一设置商城纸张色，
	 * 避免灰底页面在顶部或底部继续拖动时出现白色闪层。
	 */
	html,
	body,
	#app,
	uni-app,
	uni-page,
	uni-page-wrapper {
		background-color: #f4f6f3;
		font-family: "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
	}

	/* 禁用所有滚动条 */
	::-webkit-scrollbar {
		display: none;
		width: 0 !important;
		height: 0 !important;
		-webkit-appearance: none;
		background: transparent;
	}
	
	/* 页面容器样式 */
	page {
		height: 100%;
		--ym-font-body: "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif;
		--ym-font-display: "DIN Condensed", "Arial Narrow", "Roboto Condensed", var(--ym-font-body);
		--ym-font-mono: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
		--ym-ink: #17251f;
		--ym-ink-secondary: #30423a;
		--ym-brand: #24634f;
		--ym-brand-strong: #174b3b;
		--ym-brand-disabled: #729487;
		--ym-brand-soft: #e8f2ed;
		--ym-price: #be412b;
		--ym-price-soft: #f9ebe7;
		--ym-paper: #f4f6f3;
		--ym-surface: #ffffff;
		--ym-line: #dce4de;
		--ym-line-strong: #c8d4cc;
		--ym-muted: #65726a;
		--ym-muted-light: #6b776f;
		--ym-warning: #986019;
		--ym-warning-soft: #fbf0df;
		--ym-danger: #b6403a;
		--ym-rating: #c98b2e;
		--ym-info: #3d7a78;
		--ym-info-soft: #e7f0f3;
		--ym-disabled: #a9b4ae;
		--ym-image-placeholder: #e6ebe8;
		--ym-mask: rgba(18, 32, 25, 0.42);
		--ym-surface-subtle: #f8faf8;
		--ym-radius-card: 24rpx;
		--ym-radius-control: 16rpx;
		--ym-control-height: 88rpx;
		--ym-section-gap: 20rpx;
		--ym-shadow-card: 0 8rpx 24rpx rgba(18, 38, 29, 0.06);
		color: var(--ym-ink);
		background-color: var(--ym-paper);
		font-family: var(--ym-font-body);
	}

	/* 设置页面根元素的样式 */
	uni-page-body {
		height: 100%;
		display: flex;
		flex-direction: column;
		background-color: var(--ym-paper);
		font-family: var(--ym-font-body);
	}
	
	/* 设置页面主要内容区域的样式 */
	.page-container {
		flex: 1;
		display: flex;
		flex-direction: column;
		position: relative;
		height: 100%;
	}
	
	/* 设置固定定位元素的基准 */
	.fixed-bottom {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 100;
		background-color: #fff;
	}

	button {
		box-sizing: border-box;
	}

	button,
	input,
	textarea,
	picker,
	uni-button,
	uni-input,
	uni-textarea,
	uni-picker {
		font-family: inherit;
	}

	/* 价格与关键金额沿用原型的紧凑数字字体。 */
	.product-price,
	.current-price,
	.popup-price,
	.goods-price,
	.total-price,
	.amount-value,
	.refund-amount,
	.coupon-amount,
	.coupon-value,
	.balance-value,
	.price-value,
	.points-value,
	.ledger-value,
	.seckill-price,
	.original-price-text {
		font-family: var(--ym-font-display);
		font-variant-numeric: tabular-nums;
	}

	.review-rate-value {
		font-family: var(--ym-font-display);
		font-variant-numeric: tabular-nums;
	}

	/* 编号、运单号、时间和计数使用统一等宽数字。 */
	.mono,
	.order-no,
	.tracking-number,
	.ledger-time,
	.history-time,
	.message-time,
	.content-count,
	.description-count {
		font-family: var(--ym-font-mono);
		font-variant-numeric: tabular-nums;
	}

	.review-stat > text:first-child,
	.summary-value,
	.quantity-value,
	.stat-number,
	.metric-number {
		font-family: var(--ym-font-mono);
		font-variant-numeric: tabular-nums;
	}

	button::after {
		border: 0;
	}

	/*
	 * App 内的卡片、图标和操作文本不需要被选中。统一关闭长按选择、
	 * H5 系统呼出菜单和点击高亮，避免每个页面重复处理。
	 */
	view,
	text,
	image,
	button,
	uni-view,
	uni-text,
	uni-image,
	uni-button {
		-webkit-tap-highlight-color: transparent;
		-webkit-touch-callout: none;
		-webkit-user-select: none;
		user-select: none;
	}

	image,
	uni-image {
		background-color: #edf1ee;
		-webkit-user-drag: none;
	}

	input,
	textarea {
		box-sizing: border-box;
		color: var(--ym-ink-secondary);
	}

	/* 输入与富文本内容保留光标、选择和复制能力。 */
	input,
	textarea,
	rich-text,
	uni-input,
	uni-textarea,
	uni-rich-text {
		-webkit-touch-callout: default;
		-webkit-user-select: text;
		user-select: text;
	}
</style>
