# 商城 App 模式

Yeah Mall App 使用同一套源码支持平台商城和独立店铺两种构建目标。

## 平台商城

未指定构建目标时默认为平台商城：

```bash
npm run build:h5
npm run build:mp-weixin
```

也可以显式指定：

```bash
VITE_MALL_APP_TARGET=platform npm run build:h5
VITE_MALL_APP_TARGET=platform npm run build:mp-weixin
```

## 独立店铺

将构建目标设置为平台后台已有店铺的 `shopNo`：

```bash
VITE_MALL_APP_TARGET=<shopNo> npm run build:h5
VITE_MALL_APP_TARGET=<shopNo> npm run build:mp-weixin
```

App 会在所有请求中携带 `X-Mall-App-Target`，后端据此解析当前店铺范围。店铺编号无效或店铺配置不可用时，独立店铺 App 不会回退到平台商城数据。

`platform` 是平台商城保留目标，不能作为店铺编号。店铺编号支持数字、英文字母、中划线和下划线，最长 32 个字符；系统自动生成的编号由大小写字母和数字组成。店铺编号位于 `X-Mall-App-Target` 请求头的值中，Nginx 的 `underscores_in_headers` 限制不影响该值。

临时网络异常只会进入不可用状态并允许重新加载，不会被误判为店铺配置失效；后端明确返回店铺配置无效时会清理本地缓存的旧店铺信息。

构建目标不是鉴权密钥。商品、购物车、订单、优惠券、营销活动、评价和客服等数据范围由后端再次校验。
