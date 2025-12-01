import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import {
    addResume,
    getAllResumes,
    searchResumes,
    deleteResume,
    getResumeStats,
    StoredResume,
} from './services/resumeStorage';
import { analyzeResume, extractTextFromPDF } from './services/resumeAnalysisService';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(bodyParser.json({ limit: '10mb' }));

// ---------- File upload setup ----------
const uploadDir = path.join(__dirname, '../data/uploads');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const unique = Date.now() + '-' + Math.round(Math.random() * 1e9);
        cb(null, `${unique}-${file.originalname}`);
    },
});
const upload = multer({ storage });

console.log('🚀 TalentLens API Server');
console.log('📁 Upload directory:', uploadDir);
console.log('🤖 AI Mode:', process.env.USE_MOCK_AI === 'true' ? 'MOCK' : 'OPENAI');

// ---------- Routes ----------

// Comprehensive resume upload and analysis endpoint with JD matching
app.post('/api/uploadResume', upload.single('resume'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ error: 'No file uploaded' });
        }

        console.log(`📄 Processing resume: ${req.file.originalname}`);

        // Get job description parameters from request
        const targetProfile = req.body.targetProfile || 'Full Stack Developer';
        const experienceRequired = req.body.experienceRequired || '3-5';
        const jobDescription = req.body.jobDescription || '';
        const candidateName = req.body.candidateName || '';

        console.log(`🎯 Target Profile: ${targetProfile}`);
        if (candidateName) console.log(`👤 Candidate Name: ${candidateName}`);
        console.log(`📅 Experience Required: ${experienceRequired} years`);

        // Extract text from PDF
        let resumeText = '';
        try {
            if (req.file.mimetype === 'application/pdf') {
                resumeText = await extractTextFromPDF(req.file.path);
            } else {
                resumeText = fs.readFileSync(req.file.path, 'utf-8');
            }
        } catch (error: any) {
            console.error('❌ Text extraction error:', error);
            return res.status(400).json({ error: `Failed to extract text from resume: ${error.message}` });
        }

        if (!resumeText || resumeText.trim().length < 50) {
            return res.status(400).json({ error: 'Resume content is too short or empty. Please upload a valid resume.' });
        }

        console.log(`✅ Extracted ${resumeText.length} characters from resume`);

        // Analyze resume with AI including JD matching
        const analysis = await analyzeResume({
            resumeText,
            fileName: req.file.originalname,
            targetProfile,
            experienceRequired,
            jobDescription,
            candidateName,
        });

        console.log(`🎯 Analysis complete: ${analysis.profileType}, Score: ${analysis.totalScore}, Status: ${analysis.status}`);
        if (analysis.jdMatchScore) {
            console.log(`📋 JD Match Score: ${analysis.jdMatchScore}%`);
        }

        // Store in database
        const storedResume: StoredResume = {
            id: Date.now().toString(),
            candidateName: analysis.candidateName,
            candidateEmail: analysis.candidateEmail,
            fileName: req.file.originalname,
            fileSize: req.file.size,
            fileType: req.file.mimetype,
            resumeContent: resumeText,
            evaluation: {
                candidateId: Date.now().toString(),
                candidateName: analysis.candidateName,
                candidateEmail: analysis.candidateEmail,
                fileName: req.file.originalname,
                totalScore: analysis.totalScore,
                status: analysis.status,
                confidence: analysis.confidence,
                summary: analysis.summary,
                skills: analysis.skills,
                technicalSkills: analysis.technicalSkills,
                experience: `${analysis.yearsOfExperience} years - ${analysis.experienceLevel}`,
                education: analysis.education,
                evaluatedAt: new Date().toISOString(),
            },
            uploadedAt: new Date().toISOString(),
            tags: analysis.technicalSkills,
        };

        addResume(storedResume);

        // Prepare response
        const response: any = {
            message: 'Resume uploaded and analyzed successfully',
            evaluation: {
                ...storedResume.evaluation,
                profileType: analysis.profileType,
                experienceLevel: analysis.experienceLevel,
                yearsOfExperience: analysis.yearsOfExperience,
                jdMatchScore: analysis.jdMatchScore,
                jdMatchSummary: analysis.jdMatchSummary,
            },
            fileName: req.file.originalname,
            fileSize: req.file.size,
        };

        // Include contact details only if candidate passed
        if (analysis.status === 'Pass' && analysis.contactDetails) {
            response.contactDetails = analysis.contactDetails;
            console.log(`✅ Candidate PASSED - Contact details included`);
        } else {
            console.log(`❌ Candidate ${analysis.status} - Contact details withheld`);
        }

        res.json(response);
    } catch (error: any) {
        console.error('❌ Error in uploadResume:', error);
        res.status(500).json({ error: error.message || 'Internal server error' });
    }
});

// Generate assessment score for a candidate
app.post('/api/generate-score', async (req, res) => {
    try {
        const { id, name, email, codeSubmission } = req.body;

        console.log(`🎯 Generating assessment for: ${name}`);

        // Mock assessment data - in production, this would call AI service
        const mockAssessment = {
            candidateId: id || Date.now().toString(),
            candidateName: name,
            candidateEmail: email,
            totalScore: Math.floor(Math.random() * 30) + 70, // 70-100
            status: Math.random() > 0.3 ? 'Pass' : (Math.random() > 0.5 ? 'Review' : 'Fail'),
            summary: `${name} demonstrates strong technical capabilities with a well-rounded skill set. The candidate shows proficiency in modern development practices and has a solid foundation in core technologies. Recommended for next interview stage.`,
            skills: [
                {
                    skill: 'JavaScript/TypeScript',
                    score: Math.floor(Math.random() * 30) + 70,
                    gapAnalysis: 'Strong foundation in modern JavaScript. Consider deepening TypeScript expertise.'
                },
                {
                    skill: 'React/Frontend',
                    score: Math.floor(Math.random() * 30) + 65,
                    gapAnalysis: 'Good understanding of React patterns. Could benefit from advanced state management.'
                },
                {
                    skill: 'Backend/APIs',
                    score: Math.floor(Math.random() * 30) + 60,
                    gapAnalysis: 'Solid API development skills. Microservices architecture knowledge would be valuable.'
                },
                {
                    skill: 'Database Design',
                    score: Math.floor(Math.random() * 30) + 65,
                    gapAnalysis: 'Good SQL knowledge. NoSQL experience could be expanded.'
                },
                {
                    skill: 'DevOps/Cloud',
                    score: Math.floor(Math.random() * 30) + 55,
                    gapAnalysis: 'Basic cloud knowledge. More hands-on experience with CI/CD would strengthen profile.'
                }
            ]
        };

        res.json(mockAssessment);
    } catch (error: any) {
        console.error('❌ Error in generate-score:', error);
        res.status(500).json({ error: error.message || 'Internal server error' });
    }
});

// Generate code feedback
app.post('/api/generate-feedback', async (req, res) => {
    try {
        const { code, language } = req.body;

        console.log(`💻 Analyzing code (${language}): ${code.substring(0, 50)}...`);

        // Mock feedback - in production, this would call AI service
        const mockFeedback = {
            qualityScore: Math.floor(Math.random() * 30) + 65, // 65-95
            correctedCode: code.includes('var')
                ? code.replace(/var /g, 'const ').replace(/function add/g, 'const add = ')
                : `// Improved version\n${code}\n// Added error handling and type safety`,
            suggestions: [
                'Consider using const/let instead of var for better scoping',
                'Add input validation and error handling',
                'Include JSDoc comments for better documentation',
                'Consider adding unit tests for this function',
                'Use descriptive variable names for better readability'
            ]
        };

        res.json(mockFeedback);
    } catch (error: any) {
        console.error('❌ Error in generate-feedback:', error);
        res.status(500).json({ error: error.message || 'Internal server error' });
    }
});

app.get('/api/test', (req, res) => {
    res.json({
        message: 'API is working!',
        timestamp: new Date().toISOString(),
        aiMode: process.env.USE_MOCK_AI === 'true' ? 'MOCK' : 'OPENAI'
    });
});

app.get('/api/getResumes', async (req, res) => {
    try {
        const action = req.query.action as string;
        if (action === 'stats') {
            const stats = getResumeStats();
            const passRate = stats.total
                ? Math.round((getAllResumes().resumes.filter(r => r.evaluation.status === 'Pass').length / stats.total) * 100)
                : 0;
            return res.json({ ...stats, passRate });
        }
        if (action === 'search') {
            const q = (req.query.q as string) || '';
            return res.json(searchResumes(q));
        }
        const { resumes } = getAllResumes(100);
        res.json(resumes);
    } catch (e: any) {
        console.error(e);
        res.status(500).json({ error: e.message });
    }
});

app.delete('/api/deleteResume', async (req, res) => {
    try {
        const id = req.query.id as string;
        if (deleteResume(id)) {
            res.sendStatus(200);
        } else {
            res.status(404).json({ error: 'Resume not found' });
        }
    } catch (error: any) {
        res.status(500).json({ error: error.message });
    }
});

app.listen(PORT, () => {
    console.log(`\n✅ Server running on port ${PORT}`);
    console.log(`📡 API available at http://localhost:${PORT}`);
    console.log(`\nAvailable endpoints:`);
    console.log(`  POST   /api/uploadResume       - Upload and analyze resume with JD matching`);
    console.log(`  POST   /api/generate-score     - Generate candidate assessment`);
    console.log(`  POST   /api/generate-feedback  - Generate code quality feedback`);
    console.log(`  GET    /api/getResumes         - Get all resumes`);
    console.log(`  DELETE /api/deleteResume       - Delete a resume`);
    console.log(`  GET    /api/test               - Health check\n`);
});
