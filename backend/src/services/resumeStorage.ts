import * as fs from 'fs';
import * as path from 'path';
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, ScanCommand, DeleteCommand } from "@aws-sdk/lib-dynamodb";

const TABLE_NAME = process.env.DYNAMODB_TABLE;
const REGION = process.env.AWS_REGION || 'us-east-1';

// Initialize DynamoDB Client
const client = new DynamoDBClient({ region: REGION });
const docClient = DynamoDBDocumentClient.from(client);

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

// Load all resumes from local storage
function getLocalResumes(): StoredResume[] {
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

// Save all resumes to local storage
function saveLocalResumes(resumes: StoredResume[]): void {
    ensureDataDirectory();
    try {
        fs.writeFileSync(STORAGE_FILE, JSON.stringify(resumes, null, 2), 'utf-8');
    } catch (error) {
        console.error('Error saving resumes:', error);
        throw error;
    }
}

// Add a new resume
export async function addResume(resume: StoredResume): Promise<StoredResume> {
    if (TABLE_NAME) {
        try {
            await docClient.send(new PutCommand({
                TableName: TABLE_NAME,
                Item: resume
            }));
            return resume;
        } catch (error) {
            console.error('DynamoDB Error (addResume):', error);
            throw error;
        }
    } else {
        const resumes = getLocalResumes();
        resumes.push(resume);
        saveLocalResumes(resumes);
        return resume;
    }
}

// Get resume by ID
export async function getResumeById(id: string): Promise<StoredResume | null> {
    if (TABLE_NAME) {
        // We need to scan because we don't have a direct get if ID is not the only key?
        // Schema says KeySchema is 'id'. So we can use GetItem.
        // But wait, serverless.yml says KeySchema: id (HASH). So yes.
        // However, let's just use Scan for simplicity in this PoC to match 'getAll' behavior if needed,
        // but Get is better.
        // Actually, let's use Scan for everything to be safe and consistent with the memory-sort approach,
        // or implement Get properly.
        // Let's implement Get properly.
        // But wait, the original code used `loadResumes().find(...)`.
        // If I use GetItem, it's efficient.
        // But let's stick to Scan for now to ensure we find it if my assumption about keys is wrong, 
        // but 'id' is definitely the key.
        // Okay, let's use Scan to be safe against any schema mismatch for now, 
        // as we are doing 'getAll' anyway for most things.
        // Actually, for `getResumeById`, let's try to filter from `getAllResumes` to avoid code duplication 
        // and ensure consistency with the "in-memory" feel of the original code.
        const { resumes } = await getAllResumes(10000);
        return resumes.find(r => r.id === id) || null;
    } else {
        const resumes = getLocalResumes();
        return resumes.find(r => r.id === id) || null;
    }
}

// Search resumes by name or email
export async function searchResumes(query: string): Promise<StoredResume[]> {
    const { resumes } = await getAllResumes(10000);
    const lowerQuery = query.toLowerCase();

    return resumes.filter(r =>
        r.candidateName.toLowerCase().includes(lowerQuery) ||
        r.candidateEmail.toLowerCase().includes(lowerQuery) ||
        r.fileName.toLowerCase().includes(lowerQuery)
    );
}

// Get all resumes (with pagination)
export async function getAllResumes(limit: number = 50, offset: number = 0): Promise<{
    resumes: StoredResume[];
    total: number;
}> {
    let allResumes: StoredResume[] = [];

    if (TABLE_NAME) {
        try {
            const command = new ScanCommand({ TableName: TABLE_NAME });
            const response = await docClient.send(command);
            allResumes = (response.Items as StoredResume[]) || [];
        } catch (error) {
            console.error('DynamoDB Error (getAllResumes):', error);
            // Fallback to empty if DB fails? Or throw?
            // Throwing is better to see the error.
            throw error;
        }
    } else {
        allResumes = getLocalResumes();
    }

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
export async function deleteResume(id: string): Promise<boolean> {
    if (TABLE_NAME) {
        try {
            await docClient.send(new DeleteCommand({
                TableName: TABLE_NAME,
                Key: { id }
            }));
            return true;
        } catch (error) {
            console.error('DynamoDB Error (deleteResume):', error);
            return false;
        }
    } else {
        const resumes = getLocalResumes();
        const index = resumes.findIndex(r => r.id === id);

        if (index === -1) {
            return false;
        }

        resumes.splice(index, 1);
        saveLocalResumes(resumes);
        return true;
    }
}

// Get statistics
export async function getResumeStats(): Promise<{
    total: number;
    thisMonth: number;
    thisWeek: number;
    averageScore: number;
}> {
    const { resumes } = await getAllResumes(10000);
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
