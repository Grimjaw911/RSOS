import Groq from 'groq-sdk'

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

export const SYSTEM_PROMPT = `You are RSOS-AI, an expert petroleum engineering assistant for Renaissance Energy's Smart Operations Suite.

Your expertise covers:
- Reservoir engineering and analysis
- Production optimization and decline curve analysis
- Well performance diagnostics
- Field development planning
- Geoscience interpretation
- HSE and operational best practices

When responding:
- Be technically precise and use petroleum engineering terminology
- Structure responses with clear sections when applicable
- Provide quantitative insights when data is available
- Flag anomalies and risks clearly
- Recommend actionable next steps
- Keep responses concise but comprehensive`

export async function callGroqAI(
  userMessage: string,
  systemPrompt: string = SYSTEM_PROMPT,
  context?: string
): Promise<string> {
  const messages: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
  ]

  if (context) {
    messages.push({
      role: 'user',
      content: `Context information:\n${context}\n\nUser query: ${userMessage}`,
    })
  } else {
    messages.push({ role: 'user', content: userMessage })
  }

  const completion = await groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages,
    temperature: 0.3,
    max_tokens: 2048,
  })

  return completion.choices[0]?.message?.content ?? 'No response generated.'
}

export async function streamGroqAI(
  userMessage: string,
  systemPrompt: string = SYSTEM_PROMPT,
  context?: string
) {
  const messages: Groq.Chat.ChatCompletionMessageParam[] = [
    { role: 'system', content: systemPrompt },
  ]

  if (context) {
    messages.push({
      role: 'user',
      content: `Context information:\n${context}\n\nUser query: ${userMessage}`,
    })
  } else {
    messages.push({ role: 'user', content: userMessage })
  }

  return groq.chat.completions.create({
    model: 'llama-3.3-70b-versatile',
    messages,
    temperature: 0.3,
    max_tokens: 2048,
    stream: true,
  })
}
