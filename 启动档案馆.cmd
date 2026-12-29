@echo off
setlocal EnableExtensions DisableDelayedExpansion
chcp 65001 >nul
title 聊天档案馆 - 127.0.0.1:5329
pushd "%~dp0" || (
  echo 无法打开工程目录，请检查本地目录或网络驱动器是否可用。
  pause
  exit /b 1
)
set "ARCHIVE_NODE=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe"
if not exist "%ARCHIVE_NODE%" (
  where.exe node.exe >nul 2>nul
  if errorlevel 1 (
    echo 未找到 Node.js，请安装 Node.js 18 或更新版本后重试。
    popd
    pause
    exit /b 1
  )
  set "ARCHIVE_NODE=node.exe"
)
"%ARCHIVE_NODE%" "server.cjs" --open
set "ARCHIVE_RESULT=%ERRORLEVEL%"
popd
if not "%ARCHIVE_RESULT%"=="0" pause
exit /b %ARCHIVE_RESULT%
