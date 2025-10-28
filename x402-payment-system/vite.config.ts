import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import sourceIdentifierPlugin from 'vite-plugin-source-identifier'
import imagemin from 'vite-plugin-imagemin'

const isProd = process.env.BUILD_MODE === 'prod'

export default defineConfig({
  plugins: [
    react(), 
    sourceIdentifierPlugin({
      enabled: !isProd,
      attributePrefix: 'data-matrix',
      includeProps: true,
    }),
    // 生产环境图片优化
    ...(isProd ? [
      imagemin({
        gifsicle: {
          optimizationLevel: 7,
          interlaced: false,
        },
        optipng: {
          optimizationLevel: 7,
        },
        mozjpeg: {
          quality: 80,
        },
        pngquant: {
          quality: [0.8, 0.9],
          speed: 4,
        },
        webp: {
          quality: 80,
        },
        svgo: {
          plugins: [
            {
              name: 'removeViewBox',
              active: false,
            },
            {
              name: 'removeEmptyAttrs',
              active: false,
            },
          ],
        },
      })
    ] : [])
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // 生产环境构建配置
  build: {
    // 目标环境
    target: 'es2020',
    // 输出目录
    outDir: 'dist',
    // 静态资源目录
    assetsDir: 'assets',
    // 资源文件命名模式
    rollupOptions: {
      output: {
        // 入口文件命名
        entryFileNames: 'assets/[name]-[hash].js',
        // 块文件命名
        chunkFileNames: 'assets/[name]-[hash].js',
        // 静态资源命名
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.')
          const ext = info[info.length - 1]
          // 图片资源优化命名
          if (/\.(png|jpe?g|gif|svg|webp|ico)$/i.test(assetInfo.name)) {
            return `assets/images/[name]-[hash].${ext}`
          }
          // 字体资源优化命名
          if (/\.(woff2?|ttf|eot)$/i.test(assetInfo.name)) {
            return `assets/fonts/[name]-[hash].${ext}`
          }
          return `assets/[name]-[hash].${ext}`
        },
        // 优化的手动分块策略 - 进一步优化代码分割
        manualChunks: (id) => {
          // 第三方库分离
          if (id.includes('node_modules')) {
            // React核心 - 最小化包大小
            if (id.includes('react') || id.includes('react-dom')) {
              return 'react-core'
            }
            // React Router - 单独分块
            if (id.includes('react-router')) {
              return 'router-core'
            }
            // UI组件库 - 按功能分组
            if (id.includes('@radix-ui')) {
              // 基础UI组件
              if (id.includes('react-slot') || id.includes('class-variance-authority') || id.includes('clsx')) {
                return 'ui-base'
              }
              // 复杂交互组件
              if (id.includes('dialog') || id.includes('dropdown') || id.includes('popover')) {
                return 'ui-interactive'
              }
              // 导航组件
              if (id.includes('navigation') || id.includes('menubar') || id.includes('tabs')) {
                return 'ui-navigation'
              }
              return 'ui-components'
            }
            // Supabase - 单独分块
            if (id.includes('@supabase')) {
              return 'supabase-core'
            }
            // 国际化 - 单独分块
            if (id.includes('i18next') || id.includes('react-i18next') || id.includes('language-detector')) {
              return 'i18n-core'
            }
            // 工具库 - 进一步细分
            if (id.includes('clsx') || id.includes('tailwind-merge')) {
              return 'utils-css'
            }
            if (id.includes('date-fns')) {
              return 'utils-date'
            }
            if (id.includes('zod') || id.includes('hookform') || id.includes('resolvers')) {
              return 'utils-validation'
            }
            if (id.includes('lucide-react') || id.includes('recharts')) {
              return 'utils-ui'
            }
            // 其他第三方库
            return 'vendor-libs'
          }
          // 业务代码分离 - 按页面和功能分组
          if (id.includes('/pages/')) {
            // 核心页面
            if (id.includes('DashboardPage') || id.includes('LoginPage')) {
              return 'core-pages'
            }
            // 交易相关页面
            if (id.includes('TransactionsPage') || id.includes('PaymentSettingsPage')) {
              return 'payment-pages'
            }
            // 管理页面
            if (id.includes('DeveloperPage') || id.includes('PermissionsPage') || id.includes('MonitoringPage')) {
              return 'admin-pages'
            }
            // 区块链页面
            if (id.includes('BlockchainPage')) {
              return 'blockchain-pages'
            }
            return 'pages'
          }
          // 组件分离
          if (id.includes('/components/')) {
            // 布局组件
            if (id.includes('layout') || id.includes('Layout')) {
              return 'layout-components'
            }
            // UI组件
            if (id.includes('ui/') || id.includes('common/')) {
              return 'ui-components'
            }
            return 'components'
          }
          // 配置和工具
          if (id.includes('/config/') || id.includes('/utils/') || id.includes('/lib/')) {
            return 'core-utils'
          }
        }
      }
    },
    // 资源压缩
    minify: 'terser',
    terserOptions: {
      compress: {
        drop_console: isProd,
        drop_debugger: isProd,
        pure_funcs: isProd ? ['console.log', 'console.info', 'console.debug', 'console.warn'] : [],
        // 移除未使用的代码
        dead_code: true,
        // 压缩选项 - 更激进的优化
        booleans_as_integers: true,
        collapse_vars: true,
        comparisons: true,
        conditionals: true,
        evaluate: true,
        if_return: true,
        join_vars: true,
        keep_fargs: false,
        loops: true,
        reduce_vars: true,
        sequences: true,
        unused: true,
        // 额外优化选项
        inline: 3,
        keep_fnames: false,
        passes: 2,
        toplevel: true
      },
      mangle: {
        safari10: true
      },
      format: {
        comments: false,
        // 保留版权信息
        preserve_comments: false
      }
    },
    // CSS代码分割和压缩
    cssCodeSplit: true,
    // CSS文件最小化
    cssMinify: true,
    // 资源内联限制（优化为更合适的值）
    assetsInlineLimit: 4096, // 4KB
    // 启用源码映射（生产环境关闭）
    sourcemap: !isProd,
    // 清理输出目录
    emptyOutDir: true,
    // 文件大小警告限制（优化为更严格的值）
    chunkSizeWarningLimit: 300, // 300KB
    // 启用报告
    reportCompressedSize: !isProd,
    // 启用源码压缩
    sourcemap: false
  },
  // 开发服务器配置
  server: {
    port: 3000,
    host: true,
    cors: true
  },
  // 预览服务器配置
  preview: {
    port: 4173,
    host: true,
    cors: true
  },
  // 优化依赖 - 进一步优化预构建
  optimizeDeps: {
    include: [
      // 核心依赖
      'react',
      'react-dom',
      'react-router-dom',
      // 业务依赖
      '@supabase/supabase-js',
      'i18next',
      'react-i18next',
      'i18next-browser-languagedetector',
      // 工具依赖
      'clsx',
      'tailwind-merge',
      'date-fns',
      'lucide-react',
      'class-variance-authority',
      // 表单依赖
      'react-hook-form',
      '@hookform/resolvers',
      'zod'
    ],
    exclude: [
      // 排除大型组件库，按需加载
      '@radix-ui/react-dialog',
      '@radix-ui/react-dropdown-menu',
      '@radix-ui/react-tabs',
      '@radix-ui/react-popover',
      '@radix-ui/react-tooltip',
      '@radix-ui/react-alert-dialog',
      '@radix-ui/react-context-menu',
      '@radix-ui/react-menubar',
      '@radix-ui/react-navigation-menu',
      '@radix-ui/react-radio-group',
      '@radix-ui/react-scroll-area',
      '@radix-ui/react-separator',
      '@radix-ui/react-slider',
      '@radix-ui/react-switch',
      '@radix-ui/react-toggle',
      '@radix-ui/react-toggle-group',
      // 排除图表库
      'recharts',
      // 排除复杂组件
      'embla-carousel-react',
      'react-day-picker',
      'react-resizable-panels',
      'vaul',
      'sonner'
    ],
    // 预构建优化
    esbuildOptions: {
      target: 'es2020'
    }
  },
  // 预构建优化
  esbuild: {
    // 移除未使用的代码
    treeShaking: true,
    // 目标环境
    target: 'es2020',
    // 启用优化
    minify: isProd,
    // 移除注释
    legalComments: 'none'
  },
  // CSS优化 - 进一步优化CSS处理
  css: {
    // CSS预处理器配置
    preprocessorOptions: {
      scss: {
        additionalData: `@import "src/styles/variables.scss";`
      }
    },
    // CSS模块配置
    modules: {
      localsConvention: 'camelCase'
    },
    // DevTools CSS优化
    devSourcemap: !isProd,
    // PostCSS配置优化
    postcss: {
      plugins: [
        require('autoprefixer'),
        ...(isProd ? [require('cssnano')({ preset: 'default' })] : [])
      ]
    }
  },
  // 性能分析
  define: {
    __DEV__: !isProd,
    __PROD__: isProd
  },
  // 预览服务器优化
  preview: {
    port: 4173,
    host: true,
    cors: true,
    // 启用压缩
    compress: true,
    // 设置代理
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false
      }
    }
  }
})

