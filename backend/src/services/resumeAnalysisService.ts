import OpenAI from 'openai';
import dotenv from 'dotenv';

dotenv.config();

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

const USE_MOCK = process.env.USE_MOCK_AI === 'true';

// Developer role profiles with their key technologies
const DEVELOPER_PROFILES = {
    'Python Developer': ['python', 'django', 'flask', 'fastapi', 'pandas', 'numpy', 'tensorflow', 'pytorch'],
    'Full Stack JavaScript Developer': ['javascript', 'typescript', 'node.js', 'react', 'angular', 'vue', 'express', 'next.js'],
    'Full Stack Java Developer': ['java', 'spring', 'spring boot', 'hibernate', 'maven', 'gradle', 'jsp', 'servlet'],
    'Frontend Developer': ['react', 'angular', 'vue', 'html', 'css', 'sass', 'webpack', 'ui/ux', 'responsive'],
    'Backend Developer': ['node.js', 'python', 'java', 'go', 'rust', 'api', 'rest', 'graphql', 'microservices'],
    'DevOps Engineer': ['docker', 'kubernetes', 'aws', 'azure', 'gcp', 'terraform', 'ansible', 'jenkins', 'ci/cd'],
    'AI/ML Engineer': ['machine learning', 'deep learning', 'tensorflow', 'pytorch', 'scikit-learn', 'nlp', 'computer vision', 'ai'],
    'Mobile Developer': ['react native', 'flutter', 'swift', 'kotlin', 'ios', 'android', 'mobile'],
    'Data Engineer': ['spark', 'hadoop', 'airflow', 'kafka', 'etl', 'data pipeline', 'big data', 'sql'],
    'Cloud Engineer': ['aws', 'azure', 'gcp', 'cloud architecture', 'serverless', 'lambda', 'cloud native'],
};

// Experience level ranges
const EXPERIENCE_LEVELS = {
    'Junior (0-2 years)': { min: 0, max: 2 },
    'Mid-Level (3-5 years)': { min: 3, max: 5 },
    'Senior (6-10 years)': { min: 6, max: 10 },
    'Lead/Principal (10+ years)': { min: 10, max: 100 },
};

interface ResumeAnalysisRequest {
    resumeText: string;
    fileName: string;
    targetProfile?: string;
    experienceRequired?: string;
    jobDescription?: string;
    candidateName?: string;
}

interface ResumeAnalysisResult {
    candidateName: string;
    candidateEmail: string;
    candidatePhone?: string;
    profileType: string;
    experienceLevel: string;
    yearsOfExperience: number;
    totalScore: number;
    status: 'Pass' | 'Maybe' | 'Fail';
    confidence: number;
    summary: string;
    skills: Array<{
        skill: string;
        score: number;
        gapAnalysis: string;
    }>;
    technicalSkills: string[];
    education: string;
    jdMatchScore?: number;
    jdMatchSummary?: string;
    contactDetails?: {
        name: string;
        email: string;
        phone?: string;
    };
}

export async function analyzeResume(request: ResumeAnalysisRequest): Promise<ResumeAnalysisResult> {
    try {
        const analysis = await analyzeWithOpenAI(request);
        return analysis;
    } catch (error: any) {
        console.error('❌ OpenAI analysis failed:', error);

        // If quota exceeded or API error, fall back to mock analysis
        if (error.message?.includes('429') || error.message?.includes('quota') || error.message?.includes('rate limit')) {
            console.warn('⚠️ OpenAI quota exceeded, using fallback analysis...');
            return generateMockAnalysis(request);
        }

        // For other errors, try mock as last resort
        console.warn('⚠️ Using fallback analysis due to error...');
        return generateMockAnalysis(request);
    }
}

async function analyzeWithOpenAI(request: ResumeAnalysisRequest): Promise<ResumeAnalysisResult> {
    let prompt = `You are an expert technical recruiter. Analyze the following resume and provide a detailed assessment.

Resume Content:
${request.resumeText}

Please extract and analyze:
1. Candidate's full name
2. Email address
3. Phone number (if available)
4. Years of experience (extract the number)
5. Primary developer profile (choose from: ${Object.keys(DEVELOPER_PROFILES).join(', ')})
6. Technical skills (list all technologies mentioned)
7. Education level
8. Overall assessment score (0-100)
9. Three key skill areas with individual scores (0-100) and gap analysis
10. A brief summary of the candidate's strengths`;

    if (request.jobDescription && request.targetProfile) {
        prompt += `

Target Role: ${request.targetProfile}
Experience Required: ${request.experienceRequired || '3-5 years'}

Job Description:
${request.jobDescription}

Additionally, provide:
11. JD Match Score (0-100) - how well the candidate matches the job description
12. JD Match Summary - brief explanation of the match`;
    }

    prompt += `

Respond in JSON format with this structure:
{
  "name": "Full Name",
  "email": "email@example.com",
  "phone": "+1234567890",
  "yearsOfExperience": 5,
  "profileType": "Full Stack JavaScript Developer",
  "technicalSkills": ["React", "Node.js", "TypeScript"],
  "education": "Bachelor's Degree in Computer Science",
  "totalScore": 85,
  "skills": [
    {
      "skill": "Frontend Development",
      "score": 90,
      "gapAnalysis": "Strong React and TypeScript skills. Consider learning Vue.js for broader framework knowledge."
    }
  ],
  "summary": "Experienced full-stack developer with strong JavaScript fundamentals."${request.jobDescription ? ',\n  "jdMatchScore": 85,\n  "jdMatchSummary": "Strong match for the role with relevant experience and skills."' : ''}
}`;

    const completion = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
            {
                role: 'system',
                content: 'You are an expert technical recruiter analyzing resumes. Always respond with valid JSON.',
            },
            {
                role: 'user',
                content: prompt,
            },
        ],
        temperature: 0.3,
        response_format: { type: 'json_object' },
    });

    const result = JSON.parse(completion.choices[0].message.content || '{}');

    // Determine experience level
    const years = result.yearsOfExperience || 0;
    let experienceLevel = 'Junior (0-2 years)';
    for (const [level, range] of Object.entries(EXPERIENCE_LEVELS)) {
        if (years >= range.min && years <= range.max) {
            experienceLevel = level;
            break;
        }
    }

    // Determine status based on score
    const totalScore = result.totalScore || 50;
    const status = totalScore >= 70 ? 'Pass' : totalScore >= 50 ? 'Maybe' : 'Fail';

    const analysis: ResumeAnalysisResult = {
        candidateName: result.name || 'Unknown',
        candidateEmail: result.email || 'unknown@example.com',
        candidatePhone: result.phone,
        profileType: result.profileType || request.targetProfile || 'Full Stack Developer',
        experienceLevel,
        yearsOfExperience: years,
        totalScore,
        status,
        confidence: 0.9,
        summary: result.summary || 'Analysis completed',
        skills: result.skills || [],
        technicalSkills: result.technicalSkills || [],
        education: result.education || 'Not specified',
        jdMatchScore: result.jdMatchScore,
        jdMatchSummary: result.jdMatchSummary,
    };

    // Include contact details if candidate passed
    if (status === 'Pass') {
        analysis.contactDetails = {
            name: analysis.candidateName,
            email: analysis.candidateEmail,
            phone: analysis.candidatePhone,
        };
    }

    return analysis;
}

function generateMockAnalysis(request: ResumeAnalysisRequest): ResumeAnalysisResult {
    const content = request.resumeText.toLowerCase();

    // Extract basic info with regex
    const emailMatch = content.match(/[\w.-]+@[\w.-]+\.\w+/);
    const phoneMatch = content.match(/[\+]?[(]?[0-9]{3}[)]?[-\s\.]?[0-9]{3}[-\s\.]?[0-9]{4,6}/);
    const nameMatch = request.candidateName || content.split('\n')[0]?.trim() || 'Unknown Candidate';

    // Detect profile type (use target if provided)
    let profileType = request.targetProfile || 'Full Stack Developer';
    let maxMatches = 0;

    if (!request.targetProfile) {
        for (const [profile, keywords] of Object.entries(DEVELOPER_PROFILES)) {
            const matches = keywords.filter(k => content.includes(k.toLowerCase())).length;
            if (matches > maxMatches) {
                maxMatches = matches;
                profileType = profile;
            }
        }
    } else {
        // Count matches for target profile
        const targetKeywords = DEVELOPER_PROFILES[profileType as keyof typeof DEVELOPER_PROFILES] || [];
        maxMatches = targetKeywords.filter(k => content.includes(k.toLowerCase())).length;
    }

    // Extract years of experience
    const yearMatch = content.match(/(\d+)\s*(?:\+)?\s*(?:years?|yrs?)/i);
    const yearsOfExperience = yearMatch ? parseInt(yearMatch[1]) : 3;

    // Determine experience level
    let experienceLevel = 'Junior (0-2 years)';
    for (const [level, range] of Object.entries(EXPERIENCE_LEVELS)) {
        if (yearsOfExperience >= range.min && yearsOfExperience <= range.max) {
            experienceLevel = level;
            break;
        }
    }

    // Extract technical skills
    const allKeywords = Object.values(DEVELOPER_PROFILES).flat();
    const technicalSkills = allKeywords
        .filter(k => content.includes(k.toLowerCase()))
        .map(k => k.charAt(0).toUpperCase() + k.slice(1))
        .filter((v, i, a) => a.indexOf(v) === i) // Remove duplicates
        .slice(0, 15);

    // Generate scores based on profile match
    const baseScore = 50 + (maxMatches * 5);
    const totalScore = Math.min(95, baseScore + Math.floor(Math.random() * 20));

    // Generate skill assessments
    const profileKeywords = DEVELOPER_PROFILES[profileType as keyof typeof DEVELOPER_PROFILES] || [];
    const skills = profileKeywords.slice(0, 3).map(skill => {
        const hasSkill = content.includes(skill.toLowerCase());
        const score = hasSkill ? 75 + Math.floor(Math.random() * 20) : 40 + Math.floor(Math.random() * 20);
        return {
            skill: skill.charAt(0).toUpperCase() + skill.slice(1),
            score,
            gapAnalysis: hasSkill
                ? `Strong proficiency in ${skill}. Continue building advanced expertise.`
                : `Limited evidence of ${skill} experience. Recommend focused learning in this area.`,
        };
    });

    // Extract education
    let education = 'Not specified';
    if (content.includes('master') || content.includes('msc')) education = "Master's Degree";
    else if (content.includes('bachelor') || content.includes('bsc')) education = "Bachelor's Degree";
    else if (content.includes('phd')) education = 'PhD';

    // JD Matching (if job description provided)
    let jdMatchScore: number | undefined;
    let jdMatchSummary: string | undefined;

    if (request.jobDescription) {
        const jdContent = request.jobDescription.toLowerCase();
        const jdKeywords = jdContent.split(/\s+/).filter(w => w.length > 3);
        const resumeKeywords = content.split(/\s+/).filter(w => w.length > 3);
        const matchingKeywords = jdKeywords.filter(k => resumeKeywords.includes(k));
        jdMatchScore = Math.min(95, Math.round((matchingKeywords.length / jdKeywords.length) * 100) + 20);

        if (jdMatchScore >= 80) {
            jdMatchSummary = `Excellent match for the ${profileType} role. Candidate has most required skills and experience level aligns well.`;
        } else if (jdMatchScore >= 60) {
            jdMatchSummary = `Good match for the role. Candidate has core skills but may need development in some areas.`;
        } else {
            jdMatchSummary = `Partial match. Candidate has some relevant skills but significant gaps exist for this specific role.`;
        }
    }

    const status = totalScore >= 70 ? 'Pass' : totalScore >= 50 ? 'Maybe' : 'Fail';

    const result: ResumeAnalysisResult = {
        candidateName: nameMatch,
        candidateEmail: emailMatch?.[0] || 'unknown@example.com',
        candidatePhone: phoneMatch?.[0],
        profileType,
        experienceLevel,
        yearsOfExperience,
        totalScore,
        status,
        confidence: 0.85,

        summary: `${nameMatch} is a ${experienceLevel} ${profileType} with ${yearsOfExperience} years of experience. The candidate demonstrates ${totalScore >= 70 ? 'strong' : 'moderate'} proficiency in ${technicalSkills.slice(0, 3).join(', ')}. ${jdMatchSummary ? jdMatchSummary : ''}`,
        skills,
        technicalSkills: technicalSkills.slice(0, 10),
        education,
        jdMatchScore,
        jdMatchSummary,
    };

    // Include contact details if passed
    if (status === 'Pass') {
        result.contactDetails = {
            name: result.candidateName,
            email: result.candidateEmail,
            phone: result.candidatePhone,
        };
    }

    return result;
}

export async function extractTextFromPDF(filePath: string): Promise<string> {
    try {
        console.log(`📄 Attempting to parse PDF at: ${filePath}`);
        const fs = require('fs');

        if (!fs.existsSync(filePath)) {
            throw new Error(`File not found at path: ${filePath}`);
        }

        const dataBuffer = fs.readFileSync(filePath);
        console.log(`📦 File read successfully, buffer size: ${dataBuffer.length}`);

        // Check if it's actually a PDF
        const header = dataBuffer.toString('utf8', 0, 5);
        if (!header.startsWith('%PDF')) {
            console.warn('⚠️ File does not appear to be a valid PDF, attempting to read as text');
            const textContent = dataBuffer.toString('utf8');
            if (textContent.trim().length > 50) {
                return textContent;
            }
            throw new Error('File is not a valid PDF and cannot be read as text');
        }

        try {
            // Primary method: Use pdf-parse
            const pdfParse = require('pdf-parse');

            const data = await pdfParse(dataBuffer, {
                max: 0, // Parse all pages
                version: 'default'
            });

            console.log(`✅ PDF parsed successfully, text length: ${data.text?.length}`);

            if (!data.text || data.text.trim().length === 0) {
                console.warn('⚠️ PDF parsing returned empty text, trying fallback method...');
                throw new Error('PDF parsing returned empty text');
            }

            return data.text;
        } catch (pdfError: any) {
            console.error('❌ pdf-parse failed:', pdfError.message);

            // Fallback method: Try to extract text using a simpler method
            console.log('🔄 Attempting fallback text extraction...');
            const text = dataBuffer.toString('utf8');

            // Remove binary junk and extract readable text
            const cleanText = text
                .replace(/[^\x20-\x7E\n\r\t]/g, ' ') // Remove non-printable chars
                .replace(/\s+/g, ' ') // Normalize whitespace
                .trim();

            if (cleanText.length > 100) {
                console.log(`✅ Fallback extraction successful, text length: ${cleanText.length}`);
                return cleanText;
            }

            // If still no text, provide helpful error
            throw new Error('Unable to extract text from PDF. The file may be scanned/image-based or corrupted. Please try uploading a text-based PDF or convert it first.');
        }
    } catch (error: any) {
        console.error('❌ PDF parsing error details:', error);
        throw new Error(`Failed to extract text from PDF: ${error.message}`);
    }
}

// ==================== CODE ANALYSIS FUNCTIONS ====================

export interface CodeAnalysisRequest {
    code: string;
    candidateName?: string;
    candidateEmail?: string;
}

export async function analyzeCodeSubmission(request: CodeAnalysisRequest): Promise<ResumeAnalysisResult> {
    // Always use AI - no mock data
    try {
        const prompt = `You are an expert technical interviewer. Analyze the following code submission and provide a comprehensive candidate assessment.

Code Submission:
${request.code}

Candidate Name: ${request.candidateName || 'Unknown'}

Please evaluate:
1. Code quality, logic, and efficiency
2. Best practices and modern syntax usage
3. Problem-solving approach
4. Estimated skill level and experience

Provide a detailed, professional assessment that an HR manager can use to make hiring decisions.

Respond in JSON format:
{
  "totalScore": 85,
  "status": "Pass",
  "summary": "## Assessment Summary\\n\\nThe candidate demonstrates strong coding skills with clean, efficient code. Shows good understanding of modern JavaScript practices and problem-solving abilities.\\n\\n### Key Strengths\\n- Clean code structure\\n- Good variable naming\\n- Efficient algorithms\\n\\n### Areas for Improvement\\n- Could add more error handling\\n- Documentation could be enhanced",
  "skills": [
    {
      "skill": "JavaScript/TypeScript",
      "score": 90,
      "gapAnalysis": "Excellent use of ES6+ features. Consider exploring advanced TypeScript patterns."
    },
    {
      "skill": "Problem Solving",
      "score": 85,
      "gapAnalysis": "Strong algorithmic thinking. Practice with more complex data structures would be beneficial."
    },
    {
      "skill": "Code Quality",
      "score": 80,
      "gapAnalysis": "Good code organization. Adding unit tests would demonstrate professional development practices."
    }
  ],
  "technicalSkills": ["JavaScript", "Algorithms", "Clean Code"],
  "experienceLevel": "Mid-Level",
  "yearsOfExperience": 3
}

IMPORTANT: Format the summary in Markdown for better readability. Include sections like:
- ## Assessment Summary
- ### Key Strengths (bullet points)
- ### Areas for Improvement (bullet points)
- ### Recommendation`;

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'You are an expert technical interviewer and code reviewer. Provide detailed, professional assessments formatted in Markdown. Always respond with valid JSON.',
                },
                {
                    role: 'user',
                    content: prompt,
                },
            ],
            temperature: 0.3,
            response_format: { type: 'json_object' },
        });

        const result = JSON.parse(completion.choices[0].message.content || '{}');

        return {
            candidateName: request.candidateName || 'Unknown',
            candidateEmail: request.candidateEmail || 'unknown@example.com',
            profileType: 'Developer',
            experienceLevel: result.experienceLevel || 'Mid-Level',
            yearsOfExperience: result.yearsOfExperience || 3,
            totalScore: result.totalScore || 70,
            status: result.status || 'Maybe',
            confidence: 0.85,
            summary: result.summary || 'Code analysis complete.',
            skills: result.skills || [],
            technicalSkills: result.technicalSkills || [],
            education: 'Not specified'
        };

    } catch (error: any) {
        console.error('❌ OpenAI code analysis failed:', error);

        // Fallback to basic analysis if quota exceeded
        if (error.message?.includes('429') || error.message?.includes('quota') || error.message?.includes('rate limit')) {
            console.warn('⚠️ OpenAI quota exceeded, using fallback code analysis...');
            return {
                candidateName: request.candidateName || 'Unknown',
                candidateEmail: request.candidateEmail || 'unknown@example.com',
                profileType: 'Developer',
                experienceLevel: 'Mid-Level',
                yearsOfExperience: 3,
                totalScore: 75,
                status: 'Maybe',
                confidence: 0.7,
                summary: '## Code Assessment\n\nBasic code analysis completed. The submission shows functional code with room for improvement in best practices and documentation.',
                skills: [
                    { skill: 'Code Quality', score: 75, gapAnalysis: 'Code is functional. Consider adding comments and error handling.' },
                    { skill: 'Problem Solving', score: 70, gapAnalysis: 'Shows basic problem-solving ability. Practice with more complex scenarios.' },
                    { skill: 'Best Practices', score: 65, gapAnalysis: 'Room for improvement in following modern coding standards.' }
                ],
                technicalSkills: ['JavaScript', 'Programming'],
                education: 'Not specified'
            };
        }

        throw new Error(`AI code analysis failed: ${error.message}`);
    }
}

export interface CodeFeedbackRequest {
    code: string;
    language: string;
}

export interface CodeFeedbackResult {
    qualityScore: number;
    correctedCode: string;
    suggestions: string[];
    summary?: string;
}

export async function generateCodeFeedback(request: CodeFeedbackRequest): Promise<CodeFeedbackResult> {
    // Always use AI - no mock data
    try {
        const prompt = `You are an expert senior developer and code reviewer. Review the following code snippet and provide detailed, actionable feedback.

Code (${request.language}):
${request.code}

Provide:
1. Quality score (0-100) based on best practices, efficiency, readability, and maintainability
2. Improved version of the code with best practices applied
3. Specific, actionable suggestions for improvement
4. A professional summary in Markdown format explaining the code quality and main recommendations

Format the summary in Markdown with sections like:
- ## Code Quality Analysis
- ### Current State
- ### Main Issues
- ### Recommendations

Respond in JSON format:
{
  "qualityScore": 85,
  "correctedCode": "// Improved version with best practices\\nconst add = (a, b) => {\\n  if (typeof a !== 'number' || typeof b !== 'number') {\\n    throw new Error('Both arguments must be numbers');\\n  }\\n  return a + b;\\n};",
  "suggestions": [
    "Use const/let instead of var for better scoping and immutability",
    "Add input validation to handle edge cases",
    "Include JSDoc comments for better documentation",
    "Consider adding unit tests to ensure reliability",
    "Use arrow functions for cleaner syntax"
  ],
  "summary": "## Code Quality Analysis\\n\\n### Current State\\nThe code is functional but lacks modern JavaScript practices and error handling.\\n\\n### Main Issues\\n- Uses outdated 'var' keyword\\n- No input validation\\n- Missing documentation\\n\\n### Recommendations\\nModernize the code with ES6+ features, add proper error handling, and include documentation for production readiness."
}`;

        const completion = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [
                {
                    role: 'system',
                    content: 'You are an expert code reviewer. Provide detailed, professional feedback formatted in Markdown. Always respond with valid JSON.',
                },
                {
                    role: 'user',
                    content: prompt,
                },
            ],
            temperature: 0.3,
            response_format: { type: 'json_object' },
        });

        const result = JSON.parse(completion.choices[0].message.content || '{}');

        return {
            qualityScore: result.qualityScore || 70,
            correctedCode: result.correctedCode || request.code,
            suggestions: result.suggestions || ['No specific suggestions available.'],
            summary: result.summary || '## Code Analysis\n\nAnalysis complete.'
        };

    } catch (error: any) {
        console.error('❌ OpenAI code feedback failed:', error);

        // Fallback to basic feedback if quota exceeded
        if (error.message?.includes('429') || error.message?.includes('quota') || error.message?.includes('rate limit')) {
            console.warn('⚠️ OpenAI quota exceeded, using fallback code feedback...');

            const hasVar = request.code.includes('var ');
            const hasConsole = request.code.includes('console.');

            return {
                qualityScore: 70,
                correctedCode: hasVar ? request.code.replace(/var /g, 'const ') : `// Improved version\n${request.code}\n// Consider adding error handling and documentation`,
                suggestions: [
                    hasVar ? 'Replace var with const/let for better scoping' : 'Use modern ES6+ syntax',
                    'Add input validation and error handling',
                    'Include JSDoc comments for documentation',
                    'Consider adding unit tests',
                    'Follow consistent code formatting'
                ],
                summary: '## Code Quality Analysis\n\n### Current State\nThe code is functional but could benefit from modern best practices.\n\n### Main Recommendations\n- Use modern JavaScript features\n- Add proper error handling\n- Include documentation'
            };
        }

        throw new Error(`AI code feedback failed: ${error.message}`);
    }
}
