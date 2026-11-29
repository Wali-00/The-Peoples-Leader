
# System Architecture — THE PEOPLE'S LEADER

## 1. Architecture Overview

The project follows a three-tier client-server architecture designed for a browser-based 3D political adventure and strategy game.

- Presentation Layer — Frontend
- Application Layer — Backend
- Data Layer — Database

## 2. System Architecture Diagram

```mermaid
flowchart TD
    A[Player Web Browser] --> B[React + TypeScript]
    B <--> C[Three.js + React Three Fiber]
    D[Blender + Mixamo] --> E[GLB Models and Animations]
    E --> C
    B <-->|REST API / JSON| F[Java Spring Boot]
    F --> G[Controller Layer]
    G --> H[Service Layer]
    H --> I[Repository Layer]
    I <-->|Spring Data JPA| J[(MySQL Database)]
```

## 3. Presentation Layer — Frontend

Technologies:
- React
- TypeScript
- Vite
- Three.js
- React Three Fiber
- React Three Drei
- CSS

Responsibilities:
- Main menu and player name input
- 3D environment rendering
- Character movement and camera control
- NPC interaction and dialogue
- Mission objectives and evidence collection
- Professor Hasan's mentor notes
- Political dashboard
- Character animation

## 4. Application Layer — Backend

Technologies:
- Java
- Spring Boot
- Spring Data JPA
- Hibernate
- Maven

The backend follows a layered architecture:

Controller → Service → Repository → Database

### Core Backend Modules

| Module | Responsibility |
|---|---|
| Player Management | Player profile and custom name |
| Mission Management | Mission objectives and completion |
| Decision Engine | Player choices and consequences |
| Reputation System | Trust, integrity and leadership |
| Progression System | Chapter and political stage unlocking |
| Election System | Fictional election simulation |
| Budget Management | Resource allocation |
| Save and Load | Persistent player progress |
| Ending System | Story epilogue selection |

## 5. Data Layer — Database

Database: MySQL

Proposed database tables:

- players
- chapters
- missions
- objectives
- choices
- player_stats
- player_progress
- player_decisions
- player_relationships

The database stores player information, completed missions, decision history, political progression and game statistics.

## 6. 3D Asset Pipeline

```mermaid
flowchart LR
    A[Blender Modeling] --> B[Rigging]
    B --> C[Blender / Mixamo Animation]
    C --> D[GLB Export]
    D --> E[Three.js Integration]
    E --> F[Browser Gameplay]
```

## 7. REST API Design

| Method | Endpoint | Purpose |
|---|---|---|
| POST | /api/players | Create player |
| GET | /api/players/{id} | Retrieve player profile |
| GET | /api/missions | Retrieve missions |
| GET | /api/missions/{id} | Retrieve mission details |
| POST | /api/missions/{id}/start | Start mission |
| POST | /api/decisions | Submit player decision |
| POST | /api/missions/{id}/complete | Complete mission |
| GET | /api/players/{id}/stats | Retrieve player statistics |
| GET | /api/players/{id}/progress | Retrieve saved progress |

## 8. Gameplay Workflow

```mermaid
flowchart TD
    A[Start Game] --> B[Enter Player Name]
    B --> C[Opening Cinematic]
    C --> D[3D Gameplay]
    D --> E[Mission Objectives]
    E --> F[NPC Interaction and Investigation]
    F --> G[Player Decision]
    G --> H[Backend Decision Processing]
    H --> I[Update Stats and Save Progress]
    I --> J{Final Mission?}
    J -->|No| K[Unlock Next Mission or Stage]
    K --> D
    J -->|Yes| L[Final Cinematic and Epilogue]
```

## 9. Reusable Gameplay Systems

The 26 planned missions will use five reusable gameplay systems:

1. Dialogue and Decision System
2. Investigation and Evidence System
3. Timed Challenge System
4. Budget and Resource Management
5. Political Strategy System

This approach reduces development complexity and avoids creating a separate gameplay engine for every mission.

## 10. Deployment Architecture

Proposed hosting platforms:

- Frontend: Vercel
- Backend: Render
- Database: Managed MySQL
- Source Code: GitHub

```mermaid
flowchart TD
    A[GitHub Repository] --> B[Vercel Frontend]
    A --> C[Render Spring Boot Backend]
    D[Player Browser] --> B
    B <-->|HTTPS REST API| C
    C <--> E[(Managed MySQL)]
```

## 11. Development Tools

- Visual Studio Code
- IntelliJ IDEA
- Blender
- Mixamo
- Postman
- Git and GitHub
- ChatGPT / Cursor

## 12. Architecture Status

This document describes the proposed target architecture.

The game design, mission planning and initial AI-generated prototype have been prepared. Full system implementation, backend integration, database integration and public deployment are pending.
