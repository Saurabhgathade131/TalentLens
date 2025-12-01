import { AssessmentResult, FeedbackResponse, Candidate } from '../models/types';
import OpenAI from 'openai';

// Initialize OpenAI client (will be undefined in mock mode)
const openai = process.env.OPENAI_API_KEY
    ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
    : null;

const USE_MOCK = !process.env.OPENAI_API_KEY || process.env.USE_MOCK_AI === 'true';

export class AIService {

    /**
     * Evaluates a candidate using AI (or mock data)
     */
    static async evaluateCandidate(candidate: Candidate): Promise<AssessmentResult> {
        if (USE_MOCK) {
            return this.mockEvaluateCandidate(candidate);
        }

        return this.realEvaluateCandidate(candidate);
    }

    /**
     * Generates code feedback using AI (or mock data)
     */
    static async generateFeedback(code: string): Promise<FeedbackResponse> {
        if (USE_MOCK) {
            return this.mockGenerateFeedback(code);
        }

        return this.realGenerateFeedback(code);
    }

    // ============= PRODUCTION AI IMPLEMENTATION =============

    private static async realEvaluateCandidate(candidate: Candidate): Promise<AssessmentResult> {
        const prompt = `You are an expert technical recruiter. Evaluate this candidate and provide a structured assessment.

Candidate Information:
- Name: ${candidate.name}
- Email: ${candidate.email}
${candidate.resumeText ? `- Resume: ${candidate.resumeText}` : ''}
${candidate.codeSubmission ? `- Code Submission: ${candidate.codeSubmission}` : ''}

Provide your assessment in the following JSON format:
{
  "totalScore": <number 0-100>,
  "status": "Pass" | "Fail" | "Review",
  "summary": "<2-3 sentence summary>",
  "skills": [
    {
      "skill": "<skill name>",
      "score": <number 0-100>,
      "gapAnalysis": "<specific feedback>"
    }
  ]
}

Evaluate at least 3 technical skills. Be specific and actionable in gap analysis.`;

        try {
            const completion = await openai!.chat.completions.create({
                model: "gpt-4",
                messages: [
                    {
                        role: "system",
                        content: "You are an expert technical recruiter with 15 years of experience. Provide honest, constructive feedback."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.7,
                max_tokens: 1000,
                response_format: { type: "json_object" }
            });

            const result = JSON.parse(completion.choices[0].message.content || '{}');

            return {
                candidateId: candidate.id,
                totalScore: result.totalScore,
                status: result.status,
                summary: result.summary,
                skills: result.skills
            };
        } catch (error) {
            console.error('OpenAI API error:', error);
            // Fallback to mock on error
            return this.mockEvaluateCandidate(candidate);
        }
    }

    private static async realGenerateFeedback(code: string): Promise<FeedbackResponse> {
        const prompt = `Analyze this code and provide improvement suggestions:

\`\`\`
${code}
\`\`\`

Provide your feedback in the following JSON format:
{
  "qualityScore": <number 0-100>,
  "suggestions": ["<suggestion 1>", "<suggestion 2>", ...],
  "correctedCode": "<improved version of the code>"
}

Focus on: code quality, best practices, error handling, and performance.`;

        try {
            const completion = await openai!.chat.completions.create({
                model: "gpt-4",
                messages: [
                    {
                        role: "system",
                        content: "You are a senior software engineer specializing in code review and best practices."
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ],
                temperature: 0.5,
                max_tokens: 800,
                response_format: { type: "json_object" }
            });

            const result = JSON.parse(completion.choices[0].message.content || '{}');

            return {
                qualityScore: result.qualityScore,
                suggestions: result.suggestions,
                correctedCode: result.correctedCode
            };
        } catch (error) {
            console.error('OpenAI API error:', error);
            // Fallback to mock on error
            return this.mockGenerateFeedback(code);
        }
    }

    // ============= MOCK IMPLEMENTATION (for development) =============

    private static async mockEvaluateCandidate(candidate: Candidate): Promise<AssessmentResult> {
        // Simulate AI processing delay (100-300ms for p95 requirement)
        await new Promise(resolve => setTimeout(resolve, 150));

        // Mock Logic: Deterministic random based on name length for demo consistency
        const baseScore = (candidate.name.length * 7) % 30 + 70;

        return {
            candidateId: candidate.id,
            totalScore: baseScore,
            status: baseScore > 85 ? 'Pass' : baseScore > 70 ? 'Review' : 'Fail',
            summary: `Candidate ${candidate.name} demonstrates strong foundational knowledge with excellent problem-solving skills. Shows proficiency in modern development practices.`,
            skills: [
                {
                    skill: 'React',
                    score: baseScore - 5,
                    gapAnalysis: 'Needs more experience with React hooks and context API. Consider additional training on performance optimization techniques.'
                },
                {
                    skill: 'Node.js',
                    score: baseScore + 2,
                    gapAnalysis: 'Solid understanding of async patterns and middleware. Could improve knowledge of microservices architecture and event-driven design.'
                },
                {
                    skill: 'System Design',
                    score: baseScore - 10,
                    gapAnalysis: 'Missed caching strategies and load balancing concepts. Recommend studying distributed systems patterns and scalability principles.'
                }
            ]
        };
    }

    private static async mockGenerateFeedback(code: string): Promise<FeedbackResponse> {
        await new Promise(resolve => setTimeout(resolve, 100));

        const hasVar = code.includes('var ');
        const hasConsoleLog = code.includes('console.log');
        const hasErrorHandling = code.includes('try') || code.includes('catch');

        const suggestions: string[] = [];
        let correctedCode = code;

        if (hasVar) {
            suggestions.push('Consider using const or let instead of var for better scoping and immutability.');
            correctedCode = correctedCode.replace(/var /g, 'const ');
        }

        if (!hasErrorHandling) {
            suggestions.push('Add error handling using try-catch blocks or proper error propagation.');
        }

        if (hasConsoleLog) {
            suggestions.push('Replace console.log with a proper logging library for production code.');
        }

        suggestions.push('Extract complex logic into separate utility functions for better maintainability.');
        suggestions.push('Add JSDoc comments to document function parameters and return types.');

        return {
            qualityScore: 85 - (hasVar ? 5 : 0) - (hasConsoleLog ? 3 : 0) - (!hasErrorHandling ? 7 : 0),
            suggestions,
            correctedCode
        };
    }
}
