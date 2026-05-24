'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import { Topbar } from '@/components/dashboard/Topbar'
import { Sidebar } from '@/components/dashboard/Sidebar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { HelpCircle, CheckCircle, XCircle, Brain, Loader2, Trophy, RotateCcw } from 'lucide-react'
import { createClient } from '@/utils/supabase/client'

interface Quiz {
  id: string
  module_id: string
  question: string
  options: string[]
  answer: string
  explanation: string
}

type Phase = 'select' | 'loading' | 'quiz' | 'result'

function QuizContent() {
  const searchParams = useSearchParams()
  const moduleParam = searchParams.get('module') ?? ''

  const [modules, setModules] = useState<{ id: string; title: string }[]>([])
  const [selectedModule, setSelectedModule] = useState(moduleParam)
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [phase, setPhase] = useState<Phase>(moduleParam ? 'loading' : 'select')
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [score, setScore] = useState(0)
  const [generating, setGenerating] = useState(false)

  useEffect(() => {
    const loadModules = async () => {
      const supabase = createClient()
      const { data } = await supabase.from('training_modules').select('id, title').order('order_index')
      setModules(data ?? [])
    }
    loadModules()
  }, [])

  useEffect(() => {
    if (moduleParam) loadOrGenerateQuiz(moduleParam)
  }, [moduleParam])

  const loadOrGenerateQuiz = async (moduleId: string) => {
    setPhase('loading')
    setGenerating(true)

    try {
      const supabase = createClient()
      const { data: existing } = await supabase
        .from('quizzes')
        .select('*')
        .eq('module_id', moduleId)
        .limit(10)

      if (existing && existing.length >= 3) {
        const parsedQuizzes = existing.map((q: any) => ({
          ...q,
          options: Array.isArray(q.options) ? q.options : JSON.parse(q.options || '[]'),
        }))
        setQuizzes(parsedQuizzes)
        setCurrent(0)
        setAnswers({})
        setSelected(null)
        setConfirmed(false)
        setPhase('quiz')
      } else {
        // Generate with AI
        const { data: mod } = await supabase
          .from('training_modules')
          .select('title, content')
          .eq('id', moduleId)
          .single()

        const res = await fetch('/api/generate-quiz', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ moduleId, moduleContent: mod?.content ?? '', moduleTitle: mod?.title ?? '' }),
        })

        const data = await res.json()
        if (data.quizzes?.length) {
          // Save generated quizzes
          await supabase.from('quizzes').upsert(
            data.quizzes.map((q: any) => ({
              module_id: moduleId,
              question: q.question,
              options: q.options,
              answer: q.answer,
              explanation: q.explanation,
            }))
          )
          setQuizzes(data.quizzes)
          setCurrent(0)
          setAnswers({})
          setSelected(null)
          setConfirmed(false)
          setPhase('quiz')
        } else {
          setPhase('select')
        }
      }
    } catch {
      setPhase('select')
    } finally {
      setGenerating(false)
    }
  }

  const handleSelect = (option: string) => {
    if (confirmed) return
    setSelected(option)
  }

  const handleConfirm = () => {
    if (!selected) return
    setConfirmed(true)
    const q = quizzes[current]
    setAnswers((a) => ({ ...a, [q.id]: selected }))
    if (selected === q.answer) setScore((s) => s + 1)
  }

  const handleNext = () => {
    if (current < quizzes.length - 1) {
      setCurrent((c) => c + 1)
      setSelected(null)
      setConfirmed(false)
    } else {
      finishQuiz()
    }
  }

  const finishQuiz = async () => {
    const supabase = createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (user) {
      await supabase.from('quiz_results').insert({
        user_id: user.id,
        module_id: selectedModule,
        score,
        total_questions: quizzes.length,
        completed_at: new Date().toISOString(),
      })
    }
    setPhase('result')
  }

  const restart = () => {
    setCurrent(0)
    setAnswers({})
    setSelected(null)
    setConfirmed(false)
    setScore(0)
    setPhase('quiz')
  }

  const currentQuiz = quizzes[current]
  const progress = quizzes.length > 0 ? Math.round((current / quizzes.length) * 100) : 0
  const finalScore = quizzes.length > 0 ? Math.round(score / quizzes.length * 100) : 0

  return (
    <div className="flex h-screen bg-slate-950">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <Topbar title="Quizzes" />
        <div className="flex-1 overflow-y-auto p-6">

          {/* Select module */}
          {phase === 'select' && (
            <div className="max-w-xl mx-auto space-y-6 mt-12">
              <div className="text-center">
                <HelpCircle className="w-12 h-12 text-blue-400 mx-auto mb-4" />
                <h2 className="text-white text-xl font-bold">Select a Module to Quiz</h2>
                <p className="text-slate-400 text-sm mt-1">AI will generate questions from the module content</p>
              </div>
              <Card>
                <CardContent className="p-6 space-y-4">
                  <Select value={selectedModule} onValueChange={setSelectedModule}>
                    <SelectTrigger>
                      <SelectValue placeholder="Choose a training module…" />
                    </SelectTrigger>
                    <SelectContent>
                      {modules.map((m) => <SelectItem key={m.id} value={m.id}>{m.title}</SelectItem>)}
                    </SelectContent>
                  </Select>
                  <Button
                    className="w-full"
                    disabled={!selectedModule || generating}
                    onClick={() => loadOrGenerateQuiz(selectedModule)}
                  >
                    {generating ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating quiz…</> : <><Brain className="w-4 h-4" /> Start Quiz</>}
                  </Button>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Loading */}
          {phase === 'loading' && (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <Loader2 className="w-8 h-8 text-blue-400 animate-spin" />
              <p className="text-slate-300">Generating quiz questions with AI…</p>
              <p className="text-slate-500 text-sm">This may take a few seconds</p>
            </div>
          )}

          {/* Active quiz */}
          {phase === 'quiz' && currentQuiz && (
            <div className="max-w-2xl mx-auto space-y-6 mt-4">
              {/* Progress */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm text-slate-400">
                  <span>Question {current + 1} of {quizzes.length}</span>
                  <span>{score} correct so far</span>
                </div>
                <Progress value={progress} />
              </div>

              {/* Question card */}
              <Card className="border-blue-500/20">
                <CardHeader>
                  <CardTitle className="text-base leading-relaxed text-white">
                    {currentQuiz.question}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {currentQuiz.options.map((option) => {
                    const isSelected = selected === option
                    const isCorrect = option === currentQuiz.answer
                    const showResult = confirmed

                    let style = 'border-slate-600 bg-slate-700/30 text-slate-200 hover:bg-slate-700/60 hover:border-slate-500'
                    if (showResult) {
                      if (isCorrect) style = 'border-green-500/50 bg-green-500/10 text-green-300'
                      else if (isSelected && !isCorrect) style = 'border-red-500/50 bg-red-500/10 text-red-300'
                    } else if (isSelected) {
                      style = 'border-blue-500/50 bg-blue-500/10 text-blue-300'
                    }

                    return (
                      <button
                        key={option}
                        onClick={() => handleSelect(option)}
                        className={`w-full text-left p-4 rounded-xl border text-sm transition-all ${style} ${confirmed ? 'cursor-default' : 'cursor-pointer'}`}
                      >
                        <div className="flex items-center gap-3">
                          {showResult && isCorrect && <CheckCircle className="w-4 h-4 text-green-400 flex-shrink-0" />}
                          {showResult && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-400 flex-shrink-0" />}
                          <span>{option}</span>
                        </div>
                      </button>
                    )
                  })}

                  {confirmed && currentQuiz.explanation && (
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3 text-sm text-slate-300">
                      <span className="text-blue-400 font-medium">Explanation: </span>
                      {currentQuiz.explanation}
                    </div>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    {!confirmed ? (
                      <Button onClick={handleConfirm} disabled={!selected}>Confirm Answer</Button>
                    ) : (
                      <Button onClick={handleNext}>
                        {current < quizzes.length - 1 ? 'Next Question →' : 'Finish Quiz'}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Results */}
          {phase === 'result' && (
            <div className="max-w-lg mx-auto space-y-6 mt-12">
              <div className="text-center">
                <Trophy className={`w-16 h-16 mx-auto mb-4 ${finalScore >= 80 ? 'text-yellow-400' : finalScore >= 60 ? 'text-blue-400' : 'text-slate-500'}`} />
                <h2 className="text-white text-2xl font-bold">Quiz Complete!</h2>
                <p className="text-slate-400 mt-1">You scored {score} out of {quizzes.length}</p>
              </div>

              <Card className={finalScore >= 80 ? 'border-green-500/30' : finalScore >= 60 ? 'border-yellow-500/30' : 'border-red-500/30'}>
                <CardContent className="p-8 text-center">
                  <p className={`text-6xl font-black ${finalScore >= 80 ? 'text-green-400' : finalScore >= 60 ? 'text-yellow-400' : 'text-red-400'}`}>
                    {finalScore}%
                  </p>
                  <p className="text-slate-400 mt-2 text-sm">
                    {finalScore >= 80 ? 'Excellent work! You have mastered this module.' :
                     finalScore >= 60 ? 'Good effort. Review the topics you missed.' :
                     'Keep studying. Review the module content and try again.'}
                  </p>
                </CardContent>
              </Card>

              <div className="flex gap-3">
                <Button variant="outline" className="flex-1" onClick={restart}>
                  <RotateCcw className="w-4 h-4 mr-1" /> Try Again
                </Button>
                <Button className="flex-1" onClick={() => { setPhase('select'); setScore(0) }}>
                  New Module
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function QuizzesPage() {
  return (
    <Suspense fallback={<div className="flex h-screen bg-slate-950 items-center justify-center"><Loader2 className="w-6 h-6 text-slate-400 animate-spin" /></div>}>
      <QuizContent />
    </Suspense>
  )
}
