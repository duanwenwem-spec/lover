import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [vue()],
  base: './' // 关键细节：确保打包后在任何静态托管平台上（如 Gitee Pages）都能正常加载资源
})