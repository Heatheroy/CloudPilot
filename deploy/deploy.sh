#!/usr/bin/env bash
# 在腾讯云服务器上执行的部署脚本（在服务器的项目目录内运行）
set -e

echo "==> 拉取最新代码"
git pull origin main

echo "==> 安装依赖"
npm ci --include=dev

echo "==> 构建前端"
npm run build

echo "==> 重启后端服务"
sudo systemctl restart cloudpilot

echo "==> 重载 Nginx"
sudo nginx -t && sudo systemctl reload nginx

echo "==> 健康检查"
sleep 2
curl -fsS http://127.0.0.1:3001/api/health
echo
echo "部署完成"
