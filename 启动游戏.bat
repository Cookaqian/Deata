@echo off
chcp 65001 >nul
echo ========================================
echo     三角洲行动 - 擂台战
echo ========================================
echo.
echo 正在启动游戏服务器...
echo.
cd /d "%~dp0"
"C:\Program Files\nodejs\node.exe" server.js
pause
