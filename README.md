<div align="center">

<img src="docs/images/banner.jpg" alt="জনতার নেতা, The People's Leader: Shanto stands on the village road at night" width="100%">

### Change begins with one voice.

A story-driven 3D adventure about honest leadership, set in a Bangladeshi village.<br>
It runs in the browser, and every voice in it is Bangla.

![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=for-the-badge&logo=threedotjs&logoColor=white)
![Vite](https://img.shields.io/badge/Vite_8-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Java](https://img.shields.io/badge/Java_21-ED8B00?style=for-the-badge&logo=openjdk&logoColor=white)
![Spring Boot](https://img.shields.io/badge/Spring_Boot_4-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-4479A1?style=for-the-badge&logo=mysql&logoColor=white)

[Story](#-story) · [Screenshots](#-screenshots) · [Features](#-features) · [Missions](#-missions) · [Controls](#-controls) · [Run it](#-run-it) · [Architecture](#-architecture) · [Team](#-team)

</div>

---

## 📖 Story

**Shanto** is an ordinary young man who says no to injustice, and goes to jail for it. In his cell he meets a professor who teaches him what a leader owes his people. After 103 days he walks free and comes home to the village of **Valopur**, where the strongman **Moti Sardar** decides who eats and who stays silent.

From there the player leads him from the tea stall to parliament. Every promise, every taka and every friend counts.

<table>
<tr>
<td align="center" width="16%"><img src="docs/images/cast-shanto.jpg" alt="Shanto"><br><b>শান্ত</b><br>The hero</td>
<td align="center" width="16%"><img src="docs/images/cast-mitu.jpg" alt="Mitu"><br><b>মিতু</b><br>Photographer</td>
<td align="center" width="16%"><img src="docs/images/cast-raju.jpg" alt="Raju"><br><b>রাজু</b><br>Loyal friend</td>
<td align="center" width="16%"><img src="docs/images/cast-kalu.jpg" alt="Kalu"><br><b>কালু</b><br>Rival</td>
<td align="center" width="16%"><img src="docs/images/cast-teacher.jpg" alt="Master Moshai"><br><b>মাস্টারমশাই</b><br>The teacher</td>
<td align="center" width="16%"><img src="docs/images/cast-moti.jpg" alt="Moti Sardar"><br><b>মতি সর্দার</b><br>Strongman</td>
</tr>
</table>

## 📸 Screenshots

<img src="docs/images/village.jpg" alt="The village of Valopur from above" width="100%">

<table>
<tr>
<td width="50%"><img src="docs/images/bazaar.jpg" alt="Bazaar"><br><b>The bazaar.</b> Rickshaws, shops and people.</td>
<td width="50%"><img src="docs/images/river.jpg" alt="River"><br><b>The river ghat.</b> Row a boat in the evening light.</td>
</tr>
<tr>
<td><img src="docs/images/school.jpg" alt="School"><br><b>The school field.</b> Children play football here.</td>
<td><img src="docs/images/meeting.jpg" alt="Village meeting"><br><b>The village meeting.</b> Everybody listens.</td>
</tr>
<tr>
<td><img src="docs/images/fight.jpg" alt="Fight in the bazaar"><br><b>A fight.</b> Punches, kicks, combos, blocks.</td>
<td><img src="docs/images/den.jpg" alt="Moti Sardar's den"><br><b>The den.</b> At night Moti Sardar makes his plans.</td>
</tr>
</table>

## ✨ Features

| Feature | In the game |
|---|---|
| 🏡 **An open village** | Bazaar, school, mosque, temple, union parishad, clinic, river, pond and fields, with day, evening, night and storm |
| 🎬 **Cinematic story** | Films with voices, moving lips, changing faces and camera cuts |
| 🗣️ **Bangla voices** | More than 400 recorded lines |
| 👊 **Mouse combat** | Punch, kick, block and random combos on a double click |
| ⚖️ **Real decisions** | Road or bridge, forgive or punish, take the envelope or report it |
| 🗳️ **Two elections** | Campaign, debate, guard the ballot box and count the votes |
| 🚲 **Ways to travel** | Walk, run, swim, ride a bicycle, pedal a van or row a boat |
| 💈 **Village life** | Tea stall, clothes shop, shoe shop and a barber who changes Shanto's look |
| 🌅 **Film-like picture** | Sunbeams, mist, wet reflections, soft shadows, motion blur and eyes that get used to the light |
| 💾 **Save and continue** | In the browser, or in MySQL after a login |

## 🧭 Missions

**21 missions in 5 chapters**, from an ordinary man to a member of parliament.

```mermaid
flowchart LR
    A["সাধারণ মানুষ<br/>Ordinary man"] --> B["দলের সদস্য<br/>Party member"] --> C["দলের নেতা<br/>Party leader"] --> D["চেয়ারম্যান<br/>Chairman"] --> E["এমপি<br/>Member of parliament"]
```

<details>
<summary><b>See all missions</b></summary>
<br>

| Chapter | Missions |
|---|---|
| **1. সাধারণ মানুষ**<br>Ordinary man | অধ্যাপকের কাগজ · নতুন করে শুরু · রহিম চাচার জমি · নেশার আসর · বাজারে চাঁদাবাজি |
| **2. দলের সদস্য**<br>Party member | প্রথম সভা · ত্রাণের চাল · ঝড়ের রাত · স্কুলের ছাদ |
| **3. দলের নেতা**<br>Party leader | মিথ্যা পোস্টার · ঘরের শত্রু · শান্তির মিছিল · স্যারের ডাক |
| **4. চেয়ারম্যান**<br>Chairman | ভোটের প্রচার · ভোটের দিন · রাস্তা না সেতু · ঘুষের খাম |
| **5. এমপি**<br>Member of parliament | নদীর বাঁধ · হারানো ফাইল · বড় নির্বাচন · জনতার নেতা |

</details>

## 🎮 Controls

<table>
<tr><th align="left">Move</th><th align="left">Fight</th><th align="left">Bicycle and bed</th><th align="left">Menus</th></tr>
<tr valign="top">
<td>

<kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> walk<br>
<kbd>Shift</kbd> run<br>
<kbd>Space</kbd> jump<br>
<kbd>C</kbd> crouch or sit<br>
<kbd>Mouse</kbd> look around

</td>
<td>

<kbd>LMB</kbd> punch<br>
<kbd>LMB</kbd> <kbd>LMB</kbd> combo<br>
Hold <kbd>LMB</kbd> kick<br>
Hold <kbd>RMB</kbd> block

</td>
<td>

<kbd>Enter</kbd> get on or off the bicycle<br>
<kbd>F</kbd> take a passenger<br>
<kbd>Space</kbd> ring the bell<br>
<kbd>Q</kbd> sleep in a bed

</td>
<td>

<kbd>M</kbd> map<br>
<kbd>J</kbd> missions<br>
<kbd>Esc</kbd> pause

</td>
</tr>
</table>

Walk up to a red signal: that is where missions, shops and talks begin. New keys are explained on the screen the first time they are needed.

## 🚀 Run it

**You need** [Git LFS](https://git-lfs.com) and [Node.js](https://nodejs.org) 22.12 or newer. For the server also Java 21 and MySQL.

### 1. Play the game

```bash
git lfs install
git clone https://github.com/Wali-00/The-Peoples-Leader.git
cd The-Peoples-Leader/frontend
npm install
npm run dev
```

Open **http://localhost:5173**. The game also works without the server: saves then stay in the browser.

> [!NOTE]
> Models, voices and films are stored with Git LFS, more than 400 MB in all. If the village stays empty, run `git lfs pull`.

### 2. Start the server (optional)

It gives players an account and keeps their saves in MySQL. In PowerShell, from the project folder:

```powershell
cd backend
$env:DB_PASSWORD = "your MySQL password"
.\mvnw.cmd spring-boot:run
```

The tables are created by themselves. The API is at http://localhost:8080 and its documentation at http://localhost:8080/swagger-ui.html.

## 🧱 Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React + Zustand<br/>menus, map, dialogue"]
        Game["Game engine<br/>TypeScript + Three.js"]
        UI <--> Game
    end
    subgraph Server["Spring Boot"]
        C[Controller] --> S[Service] --> R[Repository]
    end
    Game <-->|REST + JSON| C
    R <-->|JPA| DB[(MySQL)]
    Game -.->|no server| L[(Browser storage)]
```

```text
The-Peoples-Leader
├── frontend            the game
│   ├── public          models, voices, sounds, films
│   └── src
│       ├── engine      renderer, camera, input, collisions, picture effects
│       ├── entities    Shanto, enemies, faces, clothes
│       ├── combat      attacks, health, mouse fighting
│       ├── world       the village and everything in it
│       ├── game        missions, shops, bicycle, boat, saves
│       ├── cinematic   films of the opening
│       ├── audio       music, voices, effects
│       └── ui          menus and screens
├── backend             REST API for players and saves
├── database            schema and sample data
└── docs                pictures of this page
```

### Object-oriented design

| Idea | Where |
|---|---|
| **Abstraction** | `SaveStorage`, `PlayerService` and `SaveGameService` say what can be done, not how |
| **Inheritance** | `Character` → `Fighter` → `Player` and `Enemy`; `BaseEntity` → `Player` and `SaveGame` |
| **Polymorphism** | Every shop is a `ShopVisit`, every fight a `Brawl`, and each of them behaves in its own way |
| **Encapsulation** | `Health` changes only through its methods; only the password hash is stored |
| **Strategy** | `LocalSaveStorage` and `ApiSaveStorage` can be exchanged while the game runs |
| **Observer** | `Health` and `SettingsManager` tell the screen when something changes |
| **Singleton** | `AssetLoader`, `AudioManager` |

<details>
<summary><b>REST API</b></summary>
<br>

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/status` | Is the server online? |
| `POST` | `/api/players/register` | New account |
| `POST` | `/api/players/login` | Login |
| `GET` | `/api/players/{id}` | One player |
| `GET` | `/api/players/{playerId}/saves` | All saves of a player |
| `GET` | `/api/players/{playerId}/saves/{saveId}` | One save |
| `POST` | `/api/players/{playerId}/saves` | Save the game |
| `DELETE` | `/api/players/{playerId}/saves/{saveId}` | Delete a save |

</details>

## 👥 Team

| Member | Work |
|---|---|
| **Wali** | 3D world, gameplay and frontend |
| **Tanvir** | Backend and database |
| **Israt** | Team member |
| **Onik** | Team member |

Advanced Object-Oriented Programming project, **United International University**.

## 🙏 Credits

- **People and clothes:** MakeHuman (CC0) · **Animations:** Mixamo · **Houses and carts:** Tripo AI · **Voices:** ElevenLabs
- **Music:** "Dark" by Paulyudin (Pixabay)
- **Song of the ending:** জন্ম আমার ধন্য হলো · Sabina Yasmin · words: Noyeem Gahar · music: Azad Rahman · Soundtek. All rights belong to their owners.

## 📌 Disclaimer

All people, parties and events in this game are fictional. It was made for learning and supports no real party or person.

<div align="center">
<br>
<sub>If you like the game, give it a ⭐</sub>
</div>
