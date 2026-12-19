import { defineConfig } from 'vite';
import plugin from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

// https://vitejs.dev/config/
export default defineConfig({
    plugins: [plugin(), tailwindcss()],
    resolve: {
        alias: {
            '@': path.resolve(process.cwd(), 'src'),
        },
    },
    server: {
        port: 64860,
        proxy: {
            '/api': {
                target: 'https://localhost:7219',
                changeOrigin: true,
                secure: false,
            },
            '/hubs': {
                target: 'https://localhost:7219',
                changeOrigin: true,
                secure: false,
                ws: true,
            },
        },
    }
})
