# Hold My Hand in the Dark

A 2-player **online co-op 3D horror-romance web game** for **Shafiq & Afreen**, playable in any browser on **PC (keyboard + mouse)** and **Android phone (touch controls)**—no install required.

---

## How to Play Together (Shafiq & Afreen)

1. **Open the game URL** in your browser (PC or Android Chrome).
2. **Player 1 (Shafiq)**: Enter your name, pick Ghost Difficulty (`Normal`, `Hard`, or `Nightmare`), and click **Create Room** to get a **4-letter room code**.
3. **Send the 4-letter code** to **Afreen** (WhatsApp/Discord/text).
4. **Player 2 (Afreen)**: Enter your name, type the 4-letter code, and click **Join Room**.
5. Both players click **♡ Ready Up** → **TAP TO START AUDIO** (unlocks 3D spatial audio & WebRTC voice chat).
6. **Survive & Escape Together**:
   - Follow the glowing pink **Love Thread** to find each other.
   - Hold **`Space`** (or **Hold Hand** on Android) when close to calm your fear.
   - Solve both **Co-op Puzzles**:
     - **Greenhouse Plates**: Stand on both green plates at once.
     - **Library → Chapel**: One player shines a Lantern (`F`) on the Library wall to read the hidden code (`1402`); enter it on the Chapel Keypad (`E`).
   - Meet at the **Final Attic Altar** together (`E`) to free *The Waiting One* and trigger the **Dawn Love Letter Ending**.

---

## Controls

| Action | PC | Android Mobile |
| :--- | :--- | :--- |
| **Move** | `W A S D` / Arrows | Left Virtual Joystick |
| **Look** | Mouse (click screen) | Right Touch Area |
| **Interact / Hide / Read** | `E` | `Interact` button |
| **Lantern** | `F` | `Lantern` button |
| **Hold Hands / Hold Breath** | `Space` | `Hold Hand` button |
| **Sprint (Noisy!)** | `Shift` | `Sprint` toggle |
| **Crouch** | `C` or `Ctrl` | `Crouch` toggle |
| **Give Item to Partner** | `Q` | `Give Item` button |
| **Revive Downed Partner** | Hold `R` | Hold `Revive` button |
| **Push-to-Talk Voice** | Hold `V` (if PTT On) | HUD `Mic` / `PTT` buttons |
| **Pause & Settings** | `Esc` | `⚙ Settings` button |

---

## Customizing Story & Ending Love Letter

Edit [`config/story.json`](config/story.json) at any time to change:
- Default player names (`defaultPlayers`)
- Memory fragments (`memoryFragments`)
- Diary notes (`notes`) & ghost whispers (`whispers`)
- The **Dawn Ending Love Letter** (`endingLoveLetter.heading`, `paragraphs`, `signOff`)

---

## Local Development

```bash
npm install
cp .env.example .env
npm run dev:all
```
- Frontend: `http://localhost:5173`
- Authoritative Server: `http://localhost:3001` (`GET /healthz`)
- Run unit tests: `npm test`

---

## Free Online Deployment (Play Over the Internet)

### 1. Deploy the Authoritative Server (Render — Free Tier)
1. Push this repo to GitHub.
2. On [Render](https://render.com), click **New → Blueprint** (uses `render.yaml`) or **New → Web Service**:
   - **Build Command:** `npm install`
   - **Start Command:** `node server/index.js`
3. Copy your live server URL (e.g. `https://hold-my-hand-server.onrender.com`).

### 2. Deploy the Frontend (Vercel or Netlify — Free Tier)
1. On [Vercel](https://vercel.com) (or Netlify), import the same GitHub repo.
2. Add Environment Variable:
   - `VITE_SERVER_URL` = `https://hold-my-hand-server.onrender.com`
3. Deploy! (Vercel uses `vercel.json` automatically: `npm run build` → `dist/`).
4. *(Optional)* Set `CORS_ORIGIN` on Render to your Vercel URL for stricter security.
