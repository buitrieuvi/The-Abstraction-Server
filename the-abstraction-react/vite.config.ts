import { defineConfig } from 'vite';
import plugin from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [plugin()],
    server: {
        port: 64860,
        proxy: {
            '/api': {
                target: 'https://localhost:7219',
                changeOrigin: true,
                secure: false,
            },
        },
    }
})
