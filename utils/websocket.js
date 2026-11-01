// WebSocket 管理工具
import { getToken } from './auth.js';
import { BASE_WS } from './config.js';

class WebSocketManager {
  constructor() {
    this.ws = null;
    this.heartbeatInterval = null;
    this.reconnectInterval = null;
    this.isConnected = false;
    this.isConnecting = false;
    this.isReconnecting = false;
    this.reconnectAttempts = 0;
    this.heartbeatIntervalTime = 30000; // 30秒
    this.baseReconnectDelay = 3000; // 基础重连延迟
    this.reconnectDelay = 3000; // 当前重连延迟
    this.url = BASE_WS;
    this.messageHandlers = {};
    this.reconnectHandlers = new Set();
    this.hasConnectedOnce = false;
    this.isWechatMiniProgram = typeof wx !== 'undefined' && typeof wx.connectSocket !== 'undefined';
    this.initNetworkListener(); // 初始化网络状态监听
  }

  log() {}

  // 初始化 WebSocket 连接
  init() {
    const token = getToken();
    if (!token) {
      this.log('WebSocket: 未登录，无法连接');
      return;
    }
    if (this.isConnected || this.isConnecting) {
      return;
    }

    this.isConnecting = true;

    // 构建 WebSocket URL，携带 token 参数
    const wsUrl = `${this.url}?token=${token}`;

    try {
      if (this.isWechatMiniProgram) {
        // 在微信小程序环境中使用 wx.connectSocket
        this.initWechatWebSocket(wsUrl);
      } else {
        // 在浏览器环境中使用标准 WebSocket
        this.initBrowserWebSocket(wsUrl);
      }
    } catch (error) {
      this.isConnecting = false;
      console.error('WebSocket: 创建连接失败', error);
      this.attemptReconnect();
    }
  }

  // 初始化浏览器环境中的 WebSocket 连接
  initBrowserWebSocket(wsUrl) {
    this.ws = new WebSocket(wsUrl);

    this.ws.onopen = () => {
      this.log('WebSocket: 连接成功');
      this.isConnected = true;
      this.isConnecting = false;
      this.resetReconnectState(); // 使用新的重置方法
      this.startHeartbeat();
      this.notifyConnected();
    };

    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('WebSocket: 解析消息失败', error);
      }
    };

    this.ws.onerror = (error) => {
      this.isConnecting = false;
      console.error('WebSocket: 错误', error);
    };

    this.ws.onclose = () => {
      this.log('WebSocket: 连接关闭');
      this.isConnected = false;
      this.isConnecting = false;
      this.stopHeartbeat();
      this.attemptReconnect();
    };
  }

  // 初始化微信小程序环境中的 WebSocket 连接
  initWechatWebSocket(wsUrl) {
    // 关闭之前的连接
    if (this.ws) {
      wx.closeSocket();
      this.ws = null;
    }

    // 连接 WebSocket
    wx.connectSocket({
      url: wsUrl,
      success: () => {
        this.log('WebSocket: 连接请求发送成功');
      },
      fail: (error) => {
        this.isConnecting = false;
        console.error('WebSocket: 连接请求发送失败', error);
        this.attemptReconnect();
      }
    });

    // 监听 WebSocket 连接打开事件
    wx.onSocketOpen(() => {
      this.log('WebSocket: 连接成功');
      this.isConnected = true;
      this.isConnecting = false;
      this.resetReconnectState(); // 使用新的重置方法
      this.startHeartbeat();
      this.notifyConnected();
    });

    // 监听 WebSocket 接收到服务器的消息事件
    wx.onSocketMessage((res) => {
      try {
        const message = JSON.parse(res.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('WebSocket: 解析消息失败', error);
      }
    });

    // 监听 WebSocket 错误事件
    wx.onSocketError((error) => {
      this.isConnecting = false;
      console.error('WebSocket: 错误', error);
    });

    // 监听 WebSocket 连接关闭事件
    wx.onSocketClose(() => {
      this.log('WebSocket: 连接关闭');
      this.isConnected = false;
      this.isConnecting = false;
      this.stopHeartbeat();
      this.attemptReconnect();
    });

    // 保存连接状态
    this.ws = { isWechatSocket: true };
  }

  // 处理接收到的消息
  handleMessage(message) {
    const { category, command } = message;
    this.log('WebSocket: 收到消息', message);

    // 处理心跳响应
    if (category === 'heartbeat' && command === 'pong') {
      this.log('WebSocket: 收到心跳响应:', message);
      return;
    }

    // 处理其他消息
    const handlerKey = `${category}:${command}`;
    const handlers = this.messageHandlers[handlerKey];
    if (handlers) {
      handlers.forEach((handler) => {
        try {
          handler(message);
        } catch (error) {
          console.error(`WebSocket: 消息处理器执行失败 [${handlerKey}]`, error);
        }
      });
    }
  }

  // 首次连接由页面初始化加载历史消息，只有重连才通知页面补拉数据。
  notifyConnected() {
    if (this.hasConnectedOnce) {
      this.reconnectHandlers.forEach((handler) => handler());
    }
    this.hasConnectedOnce = true;
  }

  // 发送消息
  send(message) {
    if (!this.isConnected) {
      console.error('WebSocket: 连接未就绪，无法发送消息');
      return false;
    }

    try {
      const messageStr = JSON.stringify(message);
      if (this.isWechatMiniProgram) {
        // 在微信小程序环境中使用 wx.sendSocketMessage
        try {
          wx.sendSocketMessage({
            data: messageStr,
            success: () => {
              this.log('WebSocket: 消息发送成功');
            },
            fail: (error) => {
              console.error('WebSocket: 发送消息失败', error);
            }
          });
          return true;
        } catch (wxError) {
          console.error('WebSocket: 微信小程序发送消息失败', wxError);
          return false;
        }
      } else {
        // 在浏览器环境中使用标准 WebSocket 的 send 方法
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(messageStr);
          return true;
        } else {
          console.error('WebSocket: 连接未就绪，无法发送消息');
          return false;
        }
      }
    } catch (error) {
      console.error('WebSocket: 发送消息失败', error);
      return false;
    }
  }

  // 启动心跳机制
  startHeartbeat() {
    this.stopHeartbeat();
    this.log('WebSocket: 启动心跳机制，每30秒发送一次心跳包');
    this.heartbeatInterval = setInterval(() => {
      this.sendHeartbeat();
    }, this.heartbeatIntervalTime);
  }

  // 停止心跳机制
  stopHeartbeat() {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }
  }

  // 发送心跳包
  sendHeartbeat() {
    const heartbeatMessage = {
      category: 'heartbeat',
      command: 'ping',
      payload: {}
    };
    this.log('WebSocket: 发送心跳包:', heartbeatMessage);
    this.send(heartbeatMessage);
  }

  // 初始化网络状态监听
  initNetworkListener() {
    if (this.isWechatMiniProgram) {
      // 微信小程序环境
      wx.onNetworkStatusChange((res) => {
        if (res.isConnected) {
          this.log('WebSocket: 网络已连接，尝试重连');
          if (!this.isConnected && !this.isReconnecting) {
            this.resetReconnectState();
            this.init();
          }
        } else {
          this.log('WebSocket: 网络已断开');
        }
      });
    } else if (typeof window !== 'undefined') {
      // 浏览器环境
      window.addEventListener('online', () => {
        this.log('WebSocket: 网络已连接，尝试重连');
        if (!this.isConnected && !this.isReconnecting) {
          this.resetReconnectState();
          this.init();
        }
      });
      
      window.addEventListener('offline', () => {
        this.log('WebSocket: 网络已断开');
      });
    }
  }

  // 重置重连状态
  resetReconnectState() {
    this.reconnectAttempts = 0;
    this.reconnectDelay = this.baseReconnectDelay;
    this.stopReconnect();
  }

  // 尝试重连
  attemptReconnect() {
    if (this.isReconnecting) {
      return;
    }

    const token = getToken();
    if (!token) {
      this.log('WebSocket: 未登录，停止重连');
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    // 使用指数退避策略，每次重连延迟翻倍，最大不超过30秒
    this.reconnectDelay = Math.min(this.baseReconnectDelay * Math.pow(2, Math.min(this.reconnectAttempts - 1, 5)), 30000);

    this.log(`WebSocket: 尝试重连 (${this.reconnectAttempts})，延迟 ${this.reconnectDelay}ms`);

    this.reconnectInterval = setTimeout(() => {
      this.isReconnecting = false;
      this.init();
    }, this.reconnectDelay);
  }

  // 停止重连
  stopReconnect() {
    if (this.reconnectInterval) {
      clearTimeout(this.reconnectInterval);
      this.reconnectInterval = null;
    }
    this.isReconnecting = false;
    this.reconnectAttempts = 0;
  }

  // 关闭 WebSocket 连接
  close() {
    this.stopHeartbeat();
    this.stopReconnect();
    if (this.isWechatMiniProgram) {
      // 在微信小程序环境中使用 wx.closeSocket
      wx.closeSocket();
    } else if (this.ws) {
      // 在浏览器环境中使用标准 WebSocket 的 close 方法
      this.ws.close();
    }
    this.ws = null;
    this.isConnected = false;
    this.isConnecting = false;
    this.hasConnectedOnce = false;
    this.log('WebSocket: 连接已关闭');
  }

  // 注册消息处理器
  on(category, command, callback) {
    const handlerKey = `${category}:${command}`;
    if (!this.messageHandlers[handlerKey]) {
      this.messageHandlers[handlerKey] = new Set();
    }
    this.messageHandlers[handlerKey].add(callback);
  }

  // 移除消息处理器
  off(category, command, callback) {
    const handlerKey = `${category}:${command}`;
    if (!callback) {
      delete this.messageHandlers[handlerKey];
      return;
    }
    const handlers = this.messageHandlers[handlerKey];
    if (!handlers) {
      return;
    }
    handlers.delete(callback);
    if (handlers.size === 0) {
      delete this.messageHandlers[handlerKey];
    }
  }

  // 注册重连成功处理器
  onReconnect(callback) {
    this.reconnectHandlers.add(callback);
  }

  // 移除重连成功处理器
  offReconnect(callback) {
    this.reconnectHandlers.delete(callback);
  }

  // 获取连接状态
  getConnectionStatus() {
    return this.isConnected;
  }
}

// 导出单例
const wsManager = new WebSocketManager();
export default wsManager;
