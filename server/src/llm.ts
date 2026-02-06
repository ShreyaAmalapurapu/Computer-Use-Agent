import dotenv from 'dotenv';

dotenv.config();

interface SituationReport {
  forgottenTabs: Array<{
    title: string;
    domain: string;
    openAgeHours: number;
    lastActiveHours: number;
    totalFocusSeconds: number;
    evidence: string;
  }>;
  topDomains: Array<{ domain: string; totalSeconds: number; tabCount: number }>;
  recentActivity: Array<{ ts: number; type: string; domain?: string }>;
}

interface AdviceResponse {
  nextSteps: string[];
  tabsToClose: Array<{ title: string; reason: string }>;
  clarifyingQuestion?: string;
  source: 'openai' | 'mock';
}

// Generate advice using OpenAI or fallback to mock
export async function generateAdvice(report: SituationReport): Promise<AdviceResponse> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return generateMockAdvice(report);
  }

  try {
    return await generateOpenAIAdvice(report, apiKey);
  } catch (error) {
    console.error('OpenAI API error, falling back to mock:', error);
    return generateMockAdvice(report);
  }
}

async function generateOpenAIAdvice(
  report: SituationReport,
  apiKey: string
): Promise<AdviceResponse> {
  const systemPrompt = `You are a productivity coach. Provide actionable advice with evidence. Do not mention private data. If uncertain, ask 1 question. Be concise and specific.`;

  const userPrompt = `Here's the situation report:

Forgotten Tabs (open >48h, inactive >24h, low focus):
${JSON.stringify(report.forgottenTabs, null, 2)}

Top Domains by Time:
${JSON.stringify(report.topDomains, null, 2)}

Recent Activity (last 15 min):
${JSON.stringify(report.recentActivity.slice(0, 10), null, 2)}

Please provide:
1. 3 next-step actions (specific, actionable)
2. 2 tabs to close/archive with reason (from forgotten tabs list)
3. 1 clarifying question if uncertain

Respond in JSON format:
{
  "nextSteps": ["action 1", "action 2", "action 3"],
  "tabsToClose": [{"title": "tab title", "reason": "why"}],
  "clarifyingQuestion": "optional question"
}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt }
      ],
      temperature: 0.7,
      max_tokens: 500
    })
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.statusText}`);
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;

  if (!content) {
    throw new Error('No content in OpenAI response');
  }

  // Parse JSON from response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const parsed = JSON.parse(jsonMatch[0]);
    return {
      ...parsed,
      source: 'openai' as const
    };
  }

  // Fallback if JSON parsing fails
  return generateMockAdvice(report);
}

function generateMockAdvice(report: SituationReport): AdviceResponse {
  const forgottenTabs = report.forgottenTabs.slice(0, 2);
  
  return {
    nextSteps: [
      `Close ${forgottenTabs.length} forgotten tabs that haven't been used in days`,
      'Review your top domains - consider grouping tabs by domain',
      'Set a reminder to review open tabs weekly'
    ],
    tabsToClose: forgottenTabs.map(tab => ({
      title: tab.title,
      reason: tab.evidence
    })),
    clarifyingQuestion: forgottenTabs.length > 5 
      ? 'Are you keeping these tabs open for a specific project or reference?'
      : undefined,
    source: 'mock'
  };
}


