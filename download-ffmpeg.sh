#!/bin/bash

# 下载 ffmpeg 静态二进制文件的脚本
# 用于将 ffmpeg 打包到 Tauri 应用中

FFMPEG_VERSION="6.0"
RESOURCES_DIR="src-tauri/resources"

mkdir -p "$RESOURCES_DIR"

echo "正在下载 ffmpeg 静态二进制文件..."

# macOS (Intel)
if [[ "$OSTYPE" == "darwin"* ]]; then
    ARCH=$(uname -m)
    if [[ "$ARCH" == "x86_64" ]]; then
        echo "检测到 macOS Intel 架构"
        # 从 ffmpeg 官方或第三方源下载静态编译版本
        # 这里使用 evermeet.cx 提供的 macOS 静态构建
        curl -L "https://evermeet.cx/ffmpeg/ffmpeg-${FFMPEG_VERSION}.zip" -o /tmp/ffmpeg.zip
        unzip -o /tmp/ffmpeg.zip -d /tmp/
        mv /tmp/ffmpeg "$RESOURCES_DIR/ffmpeg"
        chmod +x "$RESOURCES_DIR/ffmpeg"
        rm /tmp/ffmpeg.zip
    elif [[ "$ARCH" == "arm64" ]]; then
        echo "检测到 macOS Apple Silicon 架构"
        curl -L "https://evermeet.cx/ffmpeg/ffmpeg-${FFMPEG_VERSION}.zip" -o /tmp/ffmpeg.zip
        unzip -o /tmp/ffmpeg.zip -d /tmp/
        mv /tmp/ffmpeg "$RESOURCES_DIR/ffmpeg"
        chmod +x "$RESOURCES_DIR/ffmpeg"
        rm /tmp/ffmpeg.zip
    fi
fi

# Windows
if [[ "$OSTYPE" == "msys" ]] || [[ "$OSTYPE" == "win32" ]]; then
    echo "检测到 Windows 系统"
    # 从 gyan.dev 下载 Windows 静态构建
    curl -L "https://github.com/GyanD/codexffmpeg/releases/download/${FFMPEG_VERSION}/ffmpeg-${FFMPEG_VERSION}-essentials_build.zip" -o /tmp/ffmpeg.zip
    unzip -o /tmp/ffmpeg.zip -d /tmp/
    mv /tmp/ffmpeg-${FFMPEG_VERSION}-essentials_build/bin/ffmpeg.exe "$RESOURCES_DIR/ffmpeg.exe"
    rm -rf /tmp/ffmpeg.zip /tmp/ffmpeg-${FFMPEG_VERSION}-essentials_build
fi

# Linux
if [[ "$OSTYPE" == "linux-gnu"* ]]; then
    echo "检测到 Linux 系统"
    # 从 johnvansickle.com 下载 Linux 静态构建
    curl -L "https://johnvansickle.com/ffmpeg/releases/ffmpeg-release-amd64-static.tar.xz" -o /tmp/ffmpeg.tar.xz
    tar -xf /tmp/ffmpeg.tar.xz -C /tmp/
    mv /tmp/ffmpeg-*-amd64-static/ffmpeg "$RESOURCES_DIR/ffmpeg"
    chmod +x "$RESOURCES_DIR/ffmpeg"
    rm -rf /tmp/ffmpeg.tar.xz /tmp/ffmpeg-*-amd64-static
fi

echo "ffmpeg 已下载到 $RESOURCES_DIR/ffmpeg"
echo "文件大小: $(du -h "$RESOURCES_DIR/ffmpeg" | cut -f1)"
