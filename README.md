# ChatCollab

**A real-time collaborative communication and productivity platform.**

ChatCollab is a full-stack collaboration platform inspired by Slack and Discord. It brings team communication and productivity tools together, allowing users to collaborate through workspaces, channels, direct messages, file sharing, and task management.

The project focuses on building a reliable, secure, and maintainable application while exploring practical backend engineering concepts such as authentication, authorization, real-time communication, database design, caching, and asynchronous processing.

---

## Features

- **Authentication:** User registration, login, email verification, and token-based authentication.
- **Workspaces:** Create and collaborate within workspaces with role-based access control.
- **Channels:** Organize conversations through public and private channels.
- **Messaging:** Communicate through real-time messaging and direct conversations.
- **File Attachments:** Upload and share files with server-side validation and cloud storage.
- **Reactions:** Interact with messages through reactions.
- **Real-time Updates:** Receive live updates through Socket.IO, including typing indicators and presence.
- **Notifications:** Stay informed about relevant application activity.
- **Task Management:** Organize and manage collaborative tasks.

---

## Tech Stack

| Category | Technology |
|---|---|
| Frontend | React, TypeScript, Vite |
| Backend | Node.js, Express.js |
| API Communication | REST APIs, Axios |
| Real-time Communication | Socket.IO |
| Relational Database | PostgreSQL |
| ORM | Prisma |
| Document Database | MongoDB, Mongoose |
| Caching and Ephemeral State | Redis |
| File Storage | Supabase Storage |
| Email Service | Resend |
| Background Jobs | BullMQ |
| Development Tools | Git, Docker, VS Code |

---

## Architecture

ChatCollab follows a **modular monolithic backend architecture**. The frontend communicates with the backend through REST APIs for application operations and Socket.IO for real-time updates.

```mermaid
flowchart TB
    U[User]
    FE[React + TypeScript Frontend]
    API[Express.js REST API]
    RT[Socket.IO]
    PG[(PostgreSQL + Prisma)]
    MG[(MongoDB + Mongoose)]
    RD[(Redis)]
    ST[Supabase Storage]
    EM[Resend]
    Q[BullMQ Background Jobs]

    U --> FE
    FE --> API
    FE <--> RT
    API --> PG
    API --> MG
    API --> RD
    API --> ST
    API --> EM
    API --> Q
    Q --> RD
    Q --> EM
    RT --> RD
```

### Data and service responsibilities

- **PostgreSQL:** Stores relational application data such as users, workspaces, memberships, and tasks.
- **MongoDB:** Stores chat-oriented documents such as channels and messages.
- **Redis:** Supports caching, rate limiting, and ephemeral application state.
- **Supabase Storage:** Stores uploaded attachment objects.
- **Resend:** Handles application email delivery.
- **BullMQ:** Supports asynchronous background job processing.

---

## Project Structure

```text
ChatCollab/
├── client/
│   ├── docs/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── README.md
│
├── server/
│   ├── prisma/
│   ├── src/
│   ├── package.json
│   ├── ARCHITECTURE.md
│   └── README.md
│
└── README.md
```

The frontend is organized around application features and shared services. The backend is organized into feature modules with separate responsibilities for routes, controllers, services, models, validation, and middleware.

---

## Getting Started

### Prerequisites

Make sure you have the following installed or configured:

- Node.js and npm
- PostgreSQL
- MongoDB
- Redis
- Supabase project with Storage configured
- Resend account and API key

### Installation

Clone the repository:

```bash
git clone https://github.com/Nileshkr19/chatCollab.git
cd chatCollab
```

Install and configure the frontend and backend independently.

**Backend setup:** Follow the [Server README](server/README.md) for backend dependencies, environment variables, database configuration, and development commands.

**Frontend setup:** Follow the [Client README](client/README.md) for frontend dependencies, environment variables, and development commands.

---

## Documentation

| Documentation | Description |
|---|---|
| [Server README](server/README.md) | Backend installation and setup |
| [Server Architecture](server/ARCHITECTURE.md) | Backend architecture and design |
| [Client README](client/README.md) | Frontend installation and setup |
| [Frontend Architecture](client/docs/FRONTEND_ARCHITECTURE.md) | Frontend structure and architecture |
| [Backend Integration Matrix](client/docs/BACKEND_INTEGRATION_MATRIX.md) | Frontend-backend API and realtime integration |

---

## Engineering Focus

Beyond implementing application features, ChatCollab explores practical software engineering challenges:

- Authentication and authorization across workspaces and channels.
- Resource ownership and access control.
- Relational and document-oriented data modeling.
- Real-time communication and Socket.IO room management.
- File upload validation and storage security.
- Redis caching and ephemeral state management.
- Background job processing.
- Database consistency and concurrent operations.
- Error handling, validation, and application reliability.
- Automated testing and production deployment practices.

---

## Roadmap

Areas for continued development and improvement include:

- Strengthening automated test coverage.
- Improving observability, logging, and error handling.
- Reviewing database consistency and concurrent operations.
- Improving real-time reconnection and room lifecycle reliability.
- Production deployment and CI/CD.
- Further collaboration capabilities such as voice/video communication and shared whiteboards.

---

## Project Status

ChatCollab is an actively developed full-stack project. Its existing functionality and architecture are being reviewed systematically, with a focus on security, reliability, maintainability, and production readiness.

---

## Author

**Nilesh Kumar**

B.Tech Computer Science and Engineering

[GitHub](https://github.com/Nileshkr19)