# TalentLens - AI Resume Analysis Platform

An intelligent resume screening platform that analyzes resumes using AI to match candidates against job descriptions and provide detailed skill assessments.

## Features

- 📄 Resume upload and analysis (PDF/TXT)
- 🎯 Job description matching
- 📊 Skill assessment with gap analysis
- 🔍 Search and filter candidates
- 📈 Analytics dashboard
- 🤖 AI-powered evaluation (OpenAI GPT-4 / Mock mode)

## Tech Stack

**Backend:** Node.js, TypeScript, Express.js, OpenAI API  
**Frontend:** Next.js 15, React 19, Tailwind CSS, Recharts  
**Deployment:** Docker, AWS

## Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn

### Installation

1. Clone the repository
```bash
git clone https://github.com/yourusername/TalentLens.git
cd TalentLens
```

2. Setup Backend
```bash
cd backend
cp env.template .env
# Edit .env and add your OPENAI_API_KEY (optional - defaults to mock mode)
npm install
npm run dev
```

3. Setup Frontend (in new terminal)
```bash
cd frontend
cp env.template .env.local
npm install
npm run dev
```

4. Access the application
- Frontend: http://localhost:3000
- Backend: http://localhost:8080

## Environment Variables

### Backend (.env)
```env
PORT=8080
OPENAI_API_KEY=your_openai_api_key_here  # Optional
USE_MOCK_AI=true  # Set to false to use OpenAI
```

### Frontend (.env.local)
```env
NEXT_PUBLIC_API_URL=http://localhost:8080/api
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/uploadResume` | Upload and analyze resume |
| GET | `/api/getResumes` | Get all resumes |
| GET | `/api/getResumes?action=stats` | Get statistics |
| GET | `/api/getResumes?action=search&q=keyword` | Search resumes |
| DELETE | `/api/deleteResume?id={id}` | Delete resume |
| GET | `/api/test` | Health check |

## Docker Deployment

```bash
# Build images
docker build -t talentlens-backend ./backend
docker build -t talentlens-frontend ./frontend

# Run with docker-compose
docker-compose up
```

## Production Build

```bash
# Backend
cd backend
npm run build
npm start

# Frontend
cd frontend
npm run build
npm start
```

## Project Structure

```
TalentLens/
├── backend/
│   ├── src/
│   │   ├── server.ts
│   │   ├── services/
│   │   └── models/
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   └── components/
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
