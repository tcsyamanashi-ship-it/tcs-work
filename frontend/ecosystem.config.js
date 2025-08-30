module.exports = {
  apps: [{
    name: 'careservice-frontend',
    script: 'npm',
    args: 'run dev',
    cwd: '/home/user/webapp/frontend',
    env: {
      NODE_ENV: 'development',
      PORT: 3000,
      NEXT_PUBLIC_API_BASE_URL: 'https://3001-ic6aow52n7s68lzme3zen-6532622b.e2b.dev/api'
    }
  }]
}