import './uni.promisify.adaptor'
import { createSSRApp } from 'vue'
import App from './App'
import { installMallAppRequestInterceptor } from './utils/mall-app-context.js'

installMallAppRequestInterceptor()

export function createApp() {
  const app = createSSRApp(App)
  return {
    app
  }
}
