# Smart Parking AI — Vercel Deployment Guide

## 1. Zero-Backend Architecture
This Single-Site, One-Time Sale Smart Parking AI demo runs 100% client-side with a deterministic state engine, 24-hour auto-refresh storage, and client-side Excel (`.xlsx`) / CSV export.

- **Environment Variables Required:** None (`0` env vars needed).
- **Database Required:** None.

## 2. Push to GitHub & Deploy on Vercel
1. Initialize/commit your project to GitHub:
   ```bash
   git add .
   git commit -m "Smart Parking AI demo ready for Vercel"
   git push origin main
   ```
2. Open [https://vercel.com/new](https://vercel.com/new) and import your GitHub repository.
3. Keep the default **Next.js** framework preset and click **Deploy**.

## 3. Adding Demo CCTV Videos Later
Place your 3 MP4 video files at these exact paths:
- `public/videos/gate_entry.mp4` (`Gate Entry & Exit (Day)`)
- `public/videos/parking_slots.mp4` (`Parking Slots & Bays`)
- `public/videos/evening_gate.mp4` (`Evening / Low-Light Gate`)

Then commit and push to trigger an automatic Vercel redeploy:
```bash
git add public/videos/*.mp4
git commit -m "Add CCTV demo videos"
git push origin main
```

### Video Compression Tip (Keep under 10 MB)
GitHub has a 100 MB file limit, and smaller videos load much faster on mobile:
```bash
ffmpeg -i input.mp4 -vf scale=1280:-2 -c:v libx264 -crf 28 -preset slow -an -movflags +faststart public/videos/gate_entry.mp4
```
