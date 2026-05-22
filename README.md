# Dhun 🎵

A full-stack music streaming web app inspired by Spotify, built with React, Node.js, PostgreSQL, and Redis/Valkey.

![Tech Stack](https://img.shields.io/badge/React-18-blue) ![Node.js](https://img.shields.io/badge/Node.js-22-green) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-blue) ![Redis](https://img.shields.io/badge/Valkey-Upstash-red)

---

## Features

- 🎵 **Music Streaming** — Search and stream songs via JioSaavn (320kbps)
- 📝 **Synced Lyrics** — Time-synced karaoke-style lyrics via LRClib, cached in Valkey
- 🔐 **Auth System** — JWT access + refresh tokens, Argon2id password hashing
- ❤️ **Liked Songs** — Save and manage liked songs (persisted to DB)
- 🕐 **Recently Played** — Auto-tracked listening history
- 📋 **Playlists** — Create and manage personal playlists
- 🎨 **Dynamic Theming** — Album art color extraction for player background
- 📱 **Full-Screen Player** — Immersive player with lyrics view

---

## Tech Stack

### Frontend
| Tech | Purpose |
|------|---------|
| React 18 + TypeScript | UI framework |
| Vite | Build tool |
| Tailwind CSS | Styling |
| Framer Motion | Animations |
| Lucide React | Icons |

### Backend
| Tech | Purpose |
|------|---------|
| Node.js + Express | API server |
| TypeScript | Type safety |
| Prisma ORM | Database access |
| PostgreSQL (Neon) | Primary database |
| Valkey/Redis (Upstash) | Lyrics cache |
| Argon2id | Password hashing |
| JWT | Authentication |
| Zod | Input validation |

### External APIs
| API | Purpose |
|-----|---------|
| JioSaavn API | Music search & streaming |
| LRClib.net | Synced lyrics |

---

## Project Structure

```
Dhun/
├── src/                    # Frontend (React)
│   ├── api/                # API clients (auth, saavn, lrclib, userdata)
│   ├── components/         # Reusable components (ProfileDropdown, AccountModal)
│   ├── context/            # React context (AuthContext)
│   ├── hooks/              # Custom hooks (useSaavn, useUserData)
│   ├── pages/              # Pages (LoginPage, SignupPage, AuthGate)
│   └── App.tsx             # Main app component
│
├── backend/                # Backend (Node.js + Express)
│   ├── prisma/
│   │   └── schema.prisma   # Database schema
│   └── src/
│       ├── controllers/    # Route handlers
│       ├── lib/            # Utilities (prisma, jwt, valkey, dbRetry)
│       ├── middleware/      # Auth middleware
│       ├── routes/         # Express routes
│       ├── app.ts          # Express app setup
│       └── server.ts       # Server entry point
│
├── .env.example            # Frontend env template
└── backend/.env.example    # Backend env template
```

---

## Getting Started

### Prerequisites
- Node.js 18+
- PostgreSQL database ([Neon.tech](https://neon.tech) free tier recommended)
- Redis/Valkey instance ([Upstash](https://upstash.com) free tier recommended)

### 1. Clone the repo

```bash
git clone https://github.com/Subhankar-Patra1/Dhun.git
cd Dhun
```

### 2. Set up the frontend

```bash
# Install dependencies
npm install

# Copy env file and fill in values
cp .env.example .env
```

`.env`:
```env
VITE_API_URL=http://localhost:5000
```

### 3. Set up the backend

```bash
cd backend

# Install dependencies
npm install

# Copy env file and fill in values
cp .env.example .env
```

Fill in `backend/.env` with your Neon PostgreSQL URL, Upstash Redis URL, and JWT secrets.

Generate secure JWT secrets:
```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

### 4. Set up the database

```bash
cd backend

# Push schema to database
npx prisma db push

# Generate Prisma client
npx prisma generate
```

### 5. Run the app

**Backend** (in `backend/` directory):
```bash
npm run dev
# Runs on http://localhost:5000
```

**Frontend** (in root directory):
```bash
npm run dev
# Runs on http://localhost:3000
```

---

## API Endpoints

### Auth
```
POST /api/auth/signup     Register new user
POST /api/auth/login      Login
POST /api/auth/refresh    Refresh access token
POST /api/auth/logout     Logout
```

### User
```
GET  /api/user/me         Get current user
PATCH /api/user/me        Update name/avatar
```

### Songs
```
GET    /api/songs/liked         Get liked songs
POST   /api/songs/liked         Like a song
DELETE /api/songs/liked/:id     Unlike a song
GET    /api/songs/recent        Get recently played
POST   /api/songs/recent        Add to recently played
```

### Playlists
```
GET    /api/playlists              Get all playlists
POST   /api/playlists              Create playlist
PATCH  /api/playlists/:id          Update playlist
DELETE /api/playlists/:id          Delete playlist
POST   /api/playlists/:id/songs    Add song to playlist
DELETE /api/playlists/:id/songs/:songId  Remove song
```

### Lyrics
```
GET /api/lyrics?title=...&artist=...&duration=...
```

---

## Environment Variables

See [`.env.example`](.env.example) and [`backend/.env.example`](backend/.env.example) for all required variables.

---

## License

MIT
