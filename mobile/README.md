# Play&Park Mobile Apps (Customer & Owner)

React Native (Expo + TypeScript) monorepo for **Android & iOS**, sharing a common API & types package (`@localbooking/shared`) with the .NET 8 backend.

## Workspace Structure

- `mobile/shared` (`@localbooking/shared`): Shared TypeScript models, theme tokens, and Axios API client with JWT injection & automatic 401 session cleanup.
- `mobile/customer-app`: Customer mobile app (Search & filter Kerala Parking/Sports/2W & 4W Rentals, Book Parking/Turfs, Rent 2W/4W Vehicles, QR Passes, UPI Deep-Link Pay & UTR Confirm, WhatsApp Pass Share, Customer Reviews).
- `mobile/owner-app`: Owner mobile app (Owner JWT Login, Multi-Facility Switcher, Rental Today Board with Handover/Return/Settle & Quick Walk-In, 2W/4W Fleet Manager, Native `expo-camera` QR Check-In Scanner, Register New Parking/Sports/2W-4W Rental Facility).

## Quick Start

```powershell
cd mobile
npm install
```

### Configure API URL
Copy `.env.example` to `.env` inside `mobile/customer-app` and `mobile/owner-app`:
```env
# Use your Render URL in production, or your PC's LAN IP when running the .NET API locally
EXPO_PUBLIC_API_URL=https://localbooking-api.onrender.com/api
```

### Run the Apps (Expo Go / Emulator / Simulator)

```powershell
# Start Customer App
npm run customer

# Start Owner App
npm run owner

# Typecheck all 3 packages (shared, customer-app, owner-app)
npm run typecheck
```

## Production Builds (Android APK/AAB & iOS IPA)

Install Expo EAS CLI once and build from either app directory:
```powershell
npm install -g eas-cli
cd mobile/customer-app   # or mobile/owner-app
eas build --platform android --profile preview
eas build --platform ios --profile preview
```

