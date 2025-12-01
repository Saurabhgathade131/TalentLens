import * as fs from 'fs';
import * as path from 'path';

export interface StoredResume {
    id: string;
    candidateName: string;
    candidateEmail: string;
    fileName: string;
    fileSize: number;
    fileType: string;
    resumeContent: string;
    evaluation: any;
    uploadedAt: string;
    tags?: string[];
}

// For development: Store in JSON file
const STORAGE_FILE = path.join(__dirname, '../../data/resumes.json');

// Ensure data directory exists
function ensureDataDirectory() {
    const dataDir = path.dirname(STORAGE_FILE);
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir, { recursive: true });
    }
}

// Load all resumes from storage
export function loadResumes(): StoredResume[] {
    ensureDataDirectory();

    if (!fs.existsSync(STORAGE_FILE)) {
        return [];
    }

    try {
        const data = fs.readFileSync(STORAGE_FILE, 'utf-8');
        return JSON.parse(data);
    } catch (error) {
        console.error('Error loading resumes:', error);
        return [];
    }
}

// Save all resumes to storage
function saveResumes(resumes: StoredResume[]): void {
    ensureDataDirectory();

    try {
        fs.writeFileSync(STORAGE_FILE, JSON.stringify(resumes, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error saving resumes:', error);
        throw error;
    }
}

// Add a new resume
export function addResume(resume: StoredResume): StoredResume {
    const resumes = loadResumes();
    resumes.push(resume);
    saveResumes(resumes);
    return resume;
}

// Get resume by ID
export function getResumeById(id: string): StoredResume | null {
    const resumes = loadResumes();
    return resumes.find(r => r.id === id) || null;
}

// Get resumes by candidate email
export function getResumesByEmail(email: string): StoredResume[] {
    const resumes = loadResumes();
    return resumes.filter(r => r.candidateEmail.toLowerCase() === email.toLowerCase());
}

// Search resumes by name or email
export function searchResumes(query: string): StoredResume[] {
    const resumes = loadResumes();
    const lowerQuery = query.toLowerCase();

    return resumes.filter(r =>
        r.candidateName.toLowerCase().includes(lowerQuery) ||
        r.candidateEmail.toLowerCase().includes(lowerQuery) ||
        r.fileName.toLowerCase().includes(lowerQuery)
    );
}

// Get all resumes (with pagination)
export function getAllResumes(limit: number = 50, offset: number = 0): {
    resumes: StoredResume[];
    total: number;
} {
    const allResumes = loadResumes();

    // Sort by upload date (newest first)
    const sorted = allResumes.sort((a, b) =>
        new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    );

    return {
        resumes: sorted.slice(offset, offset + limit),
        total: allResumes.length
    };
}

// Delete resume by ID
export function deleteResume(id: string): boolean {
    const resumes = loadResumes();
    const index = resumes.findIndex(r => r.id === id);

    if (index === -1) {
        return false;
    }

    resumes.splice(index, 1);
    saveResumes(resumes);
    return true;
}

// Get statistics
export function getResumeStats(): {
    total: number;
    thisMonth: number;
    thisWeek: number;
    averageScore: number;
} {
    const resumes = loadResumes();
    const now = new Date();
    const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const thisMonth = resumes.filter(r => new Date(r.uploadedAt) >= monthAgo).length;
    const thisWeek = resumes.filter(r => new Date(r.uploadedAt) >= weekAgo).length;

    const scores = resumes
        .filter(r => r.evaluation && r.evaluation.totalScore)
        .map(r => r.evaluation.totalScore);

    const averageScore = scores.length > 0
        ? scores.reduce((a, b) => a + b, 0) / scores.length
        : 0;

    return {
        total: resumes.length,
        thisMonth,
        thisWeek,
        averageScore: Math.round(averageScore)
    };
}
