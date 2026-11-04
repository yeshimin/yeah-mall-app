# YeahMall App

YeahMall App 是 YeahMall 的消费者端 UniApp 工程，基于 Vue 3，可构建 H5 和微信小程序。

同一套代码支持平台商城和独立店铺 App。两种模式使用相同的会员账号与业务权限，通过构建目标控制可见店铺和交易数据范围。

## 主要功能

- 首页、分类、店铺和商品浏览
- 购物车、订单、支付、物流和售后
- 收藏、足迹、地址、评价和在线客服
- 优惠券、秒杀、拼团和积分商城
- 手机号登录与微信小程序身份绑定

## 技术栈

- UniApp
- Vue 3
- Vite
- H5、微信小程序

## 快速开始

```bash
npm ci
npm run dev:h5
```

微信小程序开发：

```bash
npm run dev:mp-weixin
```

## 相关项目

- `yeah-mall`：Java 后端
- `yeah-mall-admin`：平台后台与商家后台
- `yeah-mall-app`：消费者端，本仓库

## License

许可证信息见 [LICENSE](./LICENSE)。
