// FIX: Added missing imports
import { KRType, SuggestedKR, Objective, User, SuggestedPerspective, CompanyVision, KeyResult, SuggestedObjectiveWithKRs, MicroLearning, QuizQuestion, Task, FoundationSkill, Specialization, AISuggestedSkill, AITaskEstimation, AISuggestedRisk, AITalentSuggestion, RiskLevel, SuggestedApproach, SuggestedStrategy, FormFieldType } from '../types';

if (!process.env.OPENROUTER_API_KEY) {
  console.warn("OPENROUTER_API_KEY environment variable not set. AI features will be disabled.");
}

// OpenRouter API configuration
const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';
const DEFAULT_MODEL = 'openrouter/polaris-alpha';

// Helper function to call OpenRouter API
async function callOpenRouter(
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
  responseFormat?: { type: 'json_object' } | { type: 'json_schema'; json_schema: any },
  temperature: number = 0.7
): Promise<string> {
  if (!process.env.OPENROUTER_API_KEY) {
    throw new Error("OpenRouter API key is not configured.");
  }

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENROUTER_API_KEY}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': process.env.OPENROUTER_HTTP_REFERER || window.location.origin,
      'X-Title': process.env.OPENROUTER_APP_NAME || 'TickUp',
    },
    body: JSON.stringify({
      model: DEFAULT_MODEL,
      messages,
      response_format: responseFormat,
      temperature,
    }),
  });

  if (!response.ok) {
    const errorData = await response.text();
    throw new Error(`OpenRouter API error: ${response.status} - ${errorData}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content || '';
}

// FIX: Added missing interface
export interface SuggestedMission {
    missionTitle: string;
    iconName: string;
    reasoning: {
        passion: string;
        skill: string;
        market: string;
        business: string;
    }
}

// FIX: Add GeneratedFormField interface
export interface GeneratedFormField {
    label: string;
    type: FormFieldType;
    isRequired?: boolean;
    placeholder?: string;
    options?: string[];
    icon?: string;
    matrixRows?: string[];
    matrixColumns?: string[];
}


export interface AIPrompts {
  suggestKeyResults: string;
  analyzeOKRData: string;
  generateSmartObjectives: string;
  // FIX: Added missing prompts
  analyzeIndividualPerformance: string;
  generateMicroLearning: string;
  generateQuizForText: string;
  analyzeTaskScope: string;
  generateProgramHypotheses: string;
  generateStrategyQuestions: string;
  generateStrategySuggestions: string;
  generateSkillSuggestions: string,
  estimateTaskDurations: string;
  analyzeColumnRisks: string;
  suggestTalentForColumn: string;
  generateTaskInstructions: string;
  generateCoachingQuestions: string;
  // FIX: Added missing prompt for generateSubtasks
  generateSubtasks: string;
  // FIX: Added missing prompt for generateFormFromPrompt
  generateFormFromPrompt: string;
}

export const DEFAULT_AI_PROMPTS: AIPrompts = {
  suggestKeyResults: `Based on the following objective, suggest 3-4 specific, measurable, achievable, relevant, and time-bound (SMART) Key Results.
        Objective Title: "{{objectiveTitle}}"
        Objective Description: "{{objectiveDescription}}"
        
        For each Key Result, provide a title, a type ('NUMBER', 'PERCENTAGE', or 'CURRENCY'), a startValue, and a targetValue. The startValue for new goals is typically 0.`,
  
  analyzeOKRData: `
    Analyze the following OKR data for a company.

    Data:
    {{data}}

    Provide a concise but insightful analysis in Persian, covering these points:
    1.  **Overall Performance Summary:** Give a brief overview of the company's progress towards its goals. Calculate the average completion percentage.
    2.  **Key Strengths:** Identify which objectives or teams are performing well and why. Point out positive trends.
    3.  **Areas for Improvement:** Identify objectives that are lagging or at risk. What are the potential bottlenecks or challenges based on the data?
    4.  **Actionable Recommendations:** Suggest 2-3 specific actions the leadership could take to improve performance, address challenges, or better align teams.

    Format the response clearly using Markdown with Persian headings.
  `,

  generateSmartObjectives: `
    As an expert OKR and business strategy coach, your task is to generate insightful strategic perspectives and corresponding SMART objectives based on user input.

    **User's Input:**
    - **Goal Idea & Description:** "{{goalDescription}}"
    - **Motivations for this Goal:** "{{motivation}}"
    - **Team & Expertise:** "{{teamExpertise}}"
    
    **Your Task:**
    Generate 2-3 distinct "Strategic Perspectives". A perspective is a unique angle or theme for approaching the user's goal.
    For each perspective, provide:
    1.  A "perspectiveTitle": A concise, inspiring title for the strategic angle.
    2.  A "perspectiveDescription": A one-sentence explanation of this angle.
    3.  A list of 1-2 "objectives". For each objective:
        - An "objectiveTitle": A clear, ambitious title for the Objective.
        - An "objectiveDescription": A brief description of what success looks like.
        - A list of 2-3 "keyResults". For each Key Result:
            - A "title".
            - A "type" ('NUMBER', 'PERCENTAGE', 'CURRENCY').
            - A "startValue".
            - A "targetValue".
    
    Focus on creating diverse, actionable, and insightful perspectives that directly connect to the user's inputs.
`,
// FIX: Added missing default prompts
  analyzeIndividualPerformance: 'Analyze individual performance based on the provided data.',
  generateMicroLearning: 'Generate micro-learning content on the given topic.',
  generateQuizForText: 'Generate a quiz for the provided text.',
  analyzeTaskScope: 'Analyze if tasks are within the project scope.',
  generateProgramHypotheses: 'Generate hypotheses for the program.',
  generateStrategyQuestions: 'Generate questions for strategy planning.',
  generateStrategySuggestions: 'Generate strategy suggestions.',
  generateSkillSuggestions: 'Suggest required skills for the given tasks.',
  estimateTaskDurations: 'Estimate durations for the given tasks.',
  analyzeColumnRisks: 'Analyze risks for the given Kanban column.',
  suggestTalentForColumn: 'Suggest talent for the given Kanban column.',
  generateTaskInstructions: 'Generate instructions for a task.',
  generateCoachingQuestions: 'Generate coaching questions.',
  // FIX: Added default prompt for generateSubtasks
  generateSubtasks: 'Generate subtasks for the given task.',
  // FIX: Added default prompt for generateFormFromPrompt
  generateFormFromPrompt: 'Generate form fields based on the provided prompt.',
};

export const generateSmartObjectives = async (
    input: {
        goalDescription: string;
        motivation: string;
        teamExpertise: string;
        companyVision?: CompanyVision;
    },
    promptTemplate: string
): Promise<SuggestedPerspective[]> => {
    if (!process.env.OPENROUTER_API_KEY) {
        console.error("OpenRouter API key is not configured.");
        return Promise.reject("API key not available.");
    }
    try {
        const prompt = promptTemplate
            .replace('{{goalDescription}}', input.goalDescription)
            .replace('{{motivation}}', input.motivation)
            .replace('{{teamExpertise}}', input.teamExpertise);

        const systemPrompt = `You are an expert OKR and business strategy coach. Always respond with valid JSON only, no additional text.`;
        const userPrompt = `${prompt}\n\nRespond with a JSON object containing a "perspectives" array. Each perspective should have: perspectiveTitle, perspectiveDescription, and objectives array. Each objective should have: objectiveTitle, objectiveDescription, and keyResults array. Each keyResult should have: title, type (one of: NUMBER, PERCENTAGE, CURRENCY), startValue (number), and targetValue (number).`;

        const responseText = await callOpenRouter(
            [
                { role: 'system', content: systemPrompt },
                { role: 'user', content: userPrompt }
            ],
            { type: 'json_object' },
            0.7
        );

        const parsedResponse = JSON.parse(responseText);

        if (parsedResponse && parsedResponse.perspectives) {
            return parsedResponse.perspectives as SuggestedPerspective[];
        }
        return [];

    } catch (error) {
        console.error("Error generating smart objectives from OpenRouter API:", error);
        throw new Error("Failed to generate AI smart objectives.");
    }
};

export const suggestKeyResults = async (
  objectiveTitle: string,
  objectiveDescription: string,
  promptTemplate: string,
): Promise<SuggestedKR[]> => {
    if (!process.env.OPENROUTER_API_KEY) {
        console.error("OpenRouter API key is not configured.");
        return Promise.reject("API key not available.");
    }
  try {
    const prompt = promptTemplate
        .replace('{{objectiveTitle}}', objectiveTitle)
        .replace('{{objectiveDescription}}', objectiveDescription);

    const systemPrompt = `You are an expert at creating SMART Key Results. Always respond with valid JSON only, no additional text.`;
    const userPrompt = `${prompt}\n\nRespond with a JSON object containing a "suggestions" array. Each suggestion should have: title (string), type (one of: NUMBER, PERCENTAGE, CURRENCY), startValue (number, typically 0 for new goals), and targetValue (number).`;

    const responseText = await callOpenRouter(
      [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      { type: 'json_object' },
      0.7
    );

    const parsedResponse = JSON.parse(responseText);

    if (parsedResponse && parsedResponse.suggestions) {
      return parsedResponse.suggestions;
    }
    return [];

  } catch (error) {
    console.error("Error fetching suggestions from OpenRouter API:", error);
    throw new Error("Failed to generate AI suggestions.");
  }
};


export const analyzeOKRData = async (
  objectives: Objective[],
  users: User[],
  promptTemplate: string
): Promise<string> => {
  if (!process.env.OPENROUTER_API_KEY) {
      console.error("OpenRouter API key is not configured.");
      return Promise.reject("API key not available.");
  }

  // Remove password from users data before sending to API
  const sanitizedUsers = users.map(({ password, ...user }) => user);
  const prompt = promptTemplate.replace('{{data}}', JSON.stringify({ objectives, users: sanitizedUsers }, null, 2));

  try {
    const responseText = await callOpenRouter(
      [
        { role: 'system', content: 'You are an expert business analyst specializing in OKR analysis. Provide clear, insightful analysis in Persian using Markdown formatting.' },
        { role: 'user', content: prompt }
      ],
      undefined,
      0.7
    );
    return responseText;
  } catch (error) {
    console.error("Error fetching analysis from OpenRouter API:", error);
    throw new Error("Failed to generate AI analysis.");
  }
};

// FIX: Add missing function stubs
export const suggestMissions = async (passion: string, expertise: string, skills: { skill: string, rating: number }[], existingTitles: string[]): Promise<SuggestedMission[]> => {
    return Promise.resolve([
        { missionTitle: "ماموریت پیشنهادی ۱", iconName: "RocketIcon", reasoning: { passion: "...", skill: "...", market: "...", business: "..." } },
        { missionTitle: "ماموریت پیشنهادی ۲", iconName: "SparklesIcon", reasoning: { passion: "...", skill: "...", market: "...", business: "..." } },
    ]);
};

export const suggestSkillsFromProfile = async (passion: string, expertise: string, allSkills: { id: string, label: string }[]): Promise<string[]> => {
    return Promise.resolve(['leadership', 'product-management']);
};

export const generateMicroLearning = async (topic: string, prompt: string): Promise<string> => {
    return Promise.resolve(`این یک محتوای آموزشی در مورد ${topic} است.`);
};

export const generateQuizForText = async (text: string, prompt: string): Promise<QuizQuestion[]> => {
    return Promise.resolve([{ questionText: "سوال ۱؟", options: ["گزینه ۱", "گزینه ۲"], correctAnswerIndex: 0 }]);
};

// FIX: Update generateFormFields to return GeneratedFormField[]
export const generateFormFields = async (prompt: string, template: string, file?: { mimeType: string, data: string }): Promise<GeneratedFormField[]> => {
    return Promise.resolve([{ label: "فیلد پیشنهادی", type: 'TEXT' }]);
};

export const analyzeTaskScope = async (scope: string, tasks: {id: string, content: string}[], prompt: string): Promise<{taskId: string, score: number, reason: string}[]> => {
    return Promise.resolve(tasks.map(t => ({ taskId: t.id, score: Math.random() * 100, reason: "This is a reason." })));
};

export const generateProgramHypotheses = async (prompt: string, objective: Objective, kr: KeyResult, answers: any): Promise<any[]> => {
    return Promise.resolve([{ hypothesisText: "فرضیه ۱", impact: { score: 8, reasoning: "" }, effort: { score: 5, reasoning: "" }, confidence: { score: 7, reasoning: "" }, suggestedProject: "پروژه پیشنهادی ۱" }]);
};

export const generateStrategyQuestions = async (prompt: string, template: string): Promise<string[]> => {
    return Promise.resolve(["سوال ۱؟", "سوال ۲؟"]);
};

export const generateStrategySuggestions = async (chatHistory: string, template: string): Promise<SuggestedApproach[]> => {
    return Promise.resolve([{ title: "رویکرد ۱", strategies: [{ title: "استراتژی ۱", reasoning: "..." }] }]);
};

export const generateSkillSuggestions = async (prompt: string, column: string, tasks: Task[], allSkills: (FoundationSkill | Specialization)[]): Promise<AISuggestedSkill[]> => {
    return Promise.resolve([{ skillId: 'leadership', reasoning: 'Because it is important.' }]);
};

export const estimateTaskDurations = async (prompt: string, data: any): Promise<AITaskEstimation[]> => {
    return Promise.resolve(data.tasks.map((t: Task) => ({ taskId: t.id, estimatedDuration: 3, reasoning: 'Based on complexity' })));
};

export const analyzeColumnRisks = async (board: string, column: string, tasks: {content: string}[], prompt: string): Promise<AISuggestedRisk[]> => {
    return Promise.resolve([{ description: "ریسک نمونه", likelihood: 'MEDIUM', severity: 'HIGH', relatedTaskContent: tasks[0].content }]);
};

export const suggestTalentForColumn = async (board: string, column: string, tasks: Task[], users: User[], allTasks: Task[], allObjectives: Objective[], allSkills: (FoundationSkill | Specialization)[], prompt: string): Promise<AITalentSuggestion[]> => {
    return Promise.resolve([{ taskContent: tasks[0].content, suggestedUserId: users[0].id, reasoning: "Most skilled.", matchScore: 95 }]);
};

export const generateTaskInstructions = async (prompt: string, context: any): Promise<string> => {
    return Promise.resolve(`این دستورالعمل برای "${context.taskTitle}" است.`);
};

export const generateCoachingQuestions = async (prompt: string, context: any): Promise<string> => {
    return Promise.resolve("سوال اول؟\nسوال دوم؟");
};

// FIX: Added missing generateSubtasks function
export const generateSubtasks = async (context: any, promptTemplate: string): Promise<string[]> => {
    // This is a mock implementation
    return Promise.resolve([
        `Subtask for ${context.taskTitle} 1`,
        `Subtask for ${context.taskTitle} 2`,
        `Subtask for ${context.taskTitle} 3`,
    ]);
};
