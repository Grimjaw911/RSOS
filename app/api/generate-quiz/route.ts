import { NextRequest, NextResponse } from 'next/server'
import { callGroqAI } from '@/lib/ai'

export async function POST(req: NextRequest) {
  try {
    const { moduleId, moduleContent, moduleTitle } = await req.json()

    if (!moduleId) {
      return NextResponse.json({ error: 'Module ID required' }, { status: 400 })
    }

    const contentSample = moduleContent
      ? moduleContent.slice(0, 2000)
      : 'General petroleum engineering principles and best practices.'

    const prompt = `You are an expert petroleum engineering trainer. Generate 5 multiple-choice quiz questions based on this training module.

Module Title: "${moduleTitle}"
Module Content Sample:
${contentSample}

Return ONLY a JSON array with this exact structure (no markdown, no explanation):
[
  {
    "question": "Clear, specific question about the topic?",
    "options": ["Option A", "Option B", "Option C", "Option D"],
    "answer": "The exact correct option text",
    "explanation": "Brief explanation of why this is correct"
  }
]

Requirements:
- Questions must test understanding, not just recall
- Options must be plausible (no obviously wrong answers)
- Answer must be an exact copy of one of the options
- Mix difficulty levels (2 easy, 2 medium, 1 hard)
- Use proper petroleum engineering terminology
- Explanations should educate, not just repeat the answer
- Questions should cover different aspects of the module`

    const response = await callGroqAI(prompt)

    let quizzes = []
    try {
      const jsonMatch = response.match(/\[[\s\S]*\]/)
      quizzes = JSON.parse(jsonMatch?.[0] ?? response)

      // Validate structure
      quizzes = quizzes.filter((q: any) =>
        q.question && Array.isArray(q.options) && q.options.length >= 2 &&
        q.answer && q.options.includes(q.answer)
      ).map((q: any) => ({
        ...q,
        module_id: moduleId,
      }))
    } catch {
      // Return default quiz if parsing fails
      quizzes = [
        {
          module_id: moduleId,
          question: `What is the primary purpose of ${moduleTitle}?`,
          options: [
            'To optimize production performance',
            'To reduce operational costs',
            'To ensure safety compliance',
            'All of the above',
          ],
          answer: 'All of the above',
          explanation: 'Effective petroleum engineering practices serve multiple objectives simultaneously.',
        },
      ]
    }

    if (quizzes.length === 0) {
      return NextResponse.json({ error: 'Failed to generate valid quiz questions' }, { status: 500 })
    }

    return NextResponse.json({ quizzes })
  } catch (err: any) {
    console.error('[generate-quiz]', err)
    return NextResponse.json({ error: err.message }, { status: 500 })
  }
}
