# PricePilot

Smart shopping price comparison and price tracking mobile application (Android-first, local-first, JavaScript).

## Structure
- `backend/` — Node.js + Express + MySQL (`localhost:3306`) REST API & scheduled price monitor (`.js`)
- `mobile/` — React Native + Expo + Expo Router + NativeWind mobile app (`.js` / `.jsx`)

## Quick Start

### 1. Start XAMPP MySQL (Port 3306)
Start **MySQL** in the **XAMPP Control Panel** (port `3306`). The backend automatically creates the `pricepilot` database and all tables on first startup. You can inspect tables anytime in phpMyAdmin (`http://localhost/phpmyadmin`).

### 2. Backend
```powershell
cd backend
Copy-Item .env.example .env
npm install
npm run dev
```
Verify in PowerShell:
```powershell
Invoke-RestMethod http://127.0.0.1:4000/api/health
```
Database commands:
```powershell
npm run db:migrate
npm run db:seed
npm run db:reset -- --confirm
```

### 3. Mobile
```powershell
cd mobile
Copy-Item .env.example .env
npm install
npx expo start -c
```

## Troubleshooting
- **Android Emulator** connects to `http://10.0.2.2:4000` by default.
- **Physical Android Phone (Wi-Fi / Hotspot)**: auto-detects your PC LAN IP from Expo Go, or set manually in **Profile / Configure Backend Server URL**. Allow TCP port `4000` in Windows Firewall.
- **Physical Android Phone (USB)**: run `adb reverse tcp:4000 tcp:4000` and use `http://127.0.0.1:4000`.
