@echo off
echo Starting Vibe Fitness...
echo.

:: Start Backend
start "Vibe Fitness Backend" cmd /k "cd server && npm start"

:: Start Frontend
start "Vibe Fitness Client" cmd /k "cd client && npm run dev"

:: Wait a moment for servers to spin up then open browser
timeout /t 5
start http://localhost:5173

echo App started! You can close this window if you want, but keep the other two terminal windows open.
