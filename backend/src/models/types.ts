export interface Candidate {
    id: string;
    name: string;
    email: string;
    resumeText?: string;
    codeSubmission?: string;
}

export interface SkillScore {
    skill: string;
    score: number; // 0-100
    gapAnalysis: string;
}

export interface AssessmentResult {
    candidateId: string;
    totalScore: number;
    skills: SkillScore[];
    summary: string;
    status: 'Pass' | 'Fail' | 'Review';
}

export interface FeedbackRequest {
    code: string;
    language: string;
}

export interface FeedbackResponse {
    suggestions: string[];
    correctedCode?: string;
    qualityScore: number;
}
