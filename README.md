# Tune-in

Sync a song. Sync your moment.

Tune-in is a synced music app for two people. Upload your own MP3 playlist, share a room link, and listen together — either person can control playback in real time.

## Features

- Create or join a room (max 2 listeners)
- Upload MP3 files into a shared playlist
- Remove tracks from the playlist (hover a song → trash icon)
- Synced play, pause, seek, skip, and track selection
- Optional **Encrypt your room** with a password
- **Saved rooms** — encrypted rooms bookmarked from the header icon
- Real-time updates via WebSockets (Socket.io)
- Works on phone and desktop

## Quick start (local dev)

```bash
npm run install:all
npm run dev
```

- **Frontend:** http://localhost:5173
- **Backend:** http://localhost:3001

On Windows PowerShell, if `npm` is blocked, use:

```powershell
cmd /c "npm.cmd run dev"
```

## How to use

### Home

1. Enter your name (optional — defaults to Guest).
2. To create a private room, turn on **Encrypt your room** and set a **Room password** (at least 4 characters). Open rooms skip this step.
3. Click **Create room**, or join with a **Room code** (and password if the room is encrypted).
4. Encrypted rooms you create or join are saved under the **bookmark icon** in the top-right corner.

### In a room

1. Upload MP3 files (drag & drop or click the upload zone).
2. Tap **Touch to Tune-in with your partner** to open the share card — copy the **room code** or **share link** and send it to your friend. Share the password separately if the room is encrypted.
3. Either person can play, pause, seek, or skip — both stay in sync.
4. To remove a song, hover the track in the playlist and click the **trash** icon.

---

## Share with friends (not on your Wi‑Fi)

### Option A — Deploy on Render (recommended)

Deploy to [Render](https://render.com) (free tier) so anyone can open your public URL.

1. Push this project to a **GitHub** repo.
2. Go to [render.com](https://render.com) → **New** → **Blueprint** (or **Web Service**).
3. Connect your repo. Render will read `render.yaml` automatically.
4. Deploy. You'll get a URL like `https://tune-in-xxxx.onrender.com`.
5. Share room links from that URL — friends anywhere can join.

**Free tier notes:**

- The service may **spin down after ~15 minutes** of no traffic; the first visit after that can take up to a minute to wake up.
- Uploaded MP3s and room data may be **lost** when the server restarts or redeploys. Treat each session as fresh: create room → upload → listen.
- While you and your partner are actively in a room, WebSocket traffic keeps the service awake.

**Why not Vercel?** Tune-in needs a persistent Node server (Express + Socket.io) and disk for uploads. Vercel serverless is not a good fit for this app. Render, Railway, or Fly.io work better.

### Option B — Quick tunnel (no deploy)

Expose your PC temporarily with a tunnel:

```bash
npm run start:public
```

This builds the app and runs everything on **port 3001** (single server).

In another terminal, run [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/) or [ngrok](https://ngrok.com/):

```bash
# ngrok example
ngrok http 3001
```

Share the `https://xxxx.ngrok.io` link with your friend. Your PC must stay on and the tunnel running.

---

## Same Wi‑Fi (phone + laptop)

1. Run `npm run dev`
2. Find your PC's IP: `ipconfig` → IPv4 (e.g. `192.168.1.42`)
3. On your phone, open `http://192.168.1.42:5173`
4. Allow ports **5173** and **3001** in Windows Firewall if needed

---

## Project structure

```
tv/
├── client/       React + Vite frontend
├── server/       Express + Socket.io backend
├── render.yaml   One-click Render deploy config
└── package.json
```

## Scripts

| Command | What it does |
|---------|----------------|
| `npm run install:all` | Install root, server, and client dependencies |
| `npm run dev` | Dev mode (client :5173 + server :3001) |
| `npm run build` | Build React app to `client/dist` |
| `npm run start` | Production server (serves API + frontend) |
| `npm run start:public` | Build + start for tunneling |

## Notes

- **Local / self-hosted:** Rooms persist on disk. Rejoin anytime with the same room code; playback resumes paused after a server restart.
- **Encrypted rooms only** are saved to your browser (localStorage) via the bookmark menu. Open rooms are not saved.
- Room passwords are stored in **sessionStorage** for the current browser session.
- Data on disk: `server/uploads/` (MP3s) and `server/data/rooms/` (playlist JSON).
- Only MP3 files up to **25 MB** each are accepted.
- Keep the browser tab active for best sync (background tabs may throttle audio).
