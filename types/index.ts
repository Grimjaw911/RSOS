export type UserRole = 'admin' | 'engineer' | 'analyst' | 'trainee'

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  avatar_url?: string
  created_at: string
}

export interface Project {
  id: string
  name: string
  description: string
  status: 'planning' | 'drilling' | 'production' | 'completed' | 'suspended'
  created_by: string
  field_name?: string
  start_date?: string
  end_date?: string
  assigned_engineers?: string[]
  created_at: string
  updated_at?: string
}

export interface Well {
  id: string
  name: string
  field_id: string
  project_id?: string
  status: 'active' | 'inactive' | 'drilling' | 'completed' | 'abandoned'
  production_rate?: number
  well_type?: 'producer' | 'injector' | 'observation'
  depth?: number
  location?: string
  created_at: string
}

export interface ProductionData {
  id: string
  well_id: string
  well_name?: string
  date: string
  oil_rate: number
  gas_rate: number
  water_cut: number
  bsw?: number
  gor?: number
  pressure?: number
  created_at?: string
}

export interface Task {
  id: string
  title: string
  description?: string
  assigned_to: string
  assigned_user?: User
  project_id?: string
  status: 'todo' | 'in_progress' | 'review' | 'done'
  priority: 'low' | 'medium' | 'high' | 'critical'
  due_date?: string
  created_by?: string
  created_at: string
  updated_at?: string
}

export interface Document {
  id: string
  title: string
  file_url: string
  file_name?: string
  file_size?: number
  extracted_text?: string
  type: 'fdp' | 'report' | 'manual' | 'policy' | 'technical' | 'other'
  uploaded_by?: string
  created_at: string
}

export interface ChatMessage {
  id: string
  user_id: string
  message: string
  response: string
  sources?: string[]
  created_at: string
}

export interface TrainingModule {
  id: string
  title: string
  role: UserRole | 'all'
  content: string
  description?: string
  duration_minutes?: number
  order_index?: number
  created_at: string
}

export interface Quiz {
  id: string
  module_id: string
  question: string
  options?: string[]
  answer: string
  explanation?: string
  difficulty?: 'easy' | 'medium' | 'hard'
  created_at: string
}

export interface QuizResult {
  id: string
  user_id: string
  module_id: string
  score: number
  total_questions: number
  answers?: Record<string, string>
  completed_at: string
}

export interface WorkflowStep {
  id: string
  project_id: string
  step_name: string
  step_order: number
  status: 'pending' | 'approved' | 'rejected' | 'in_review'
  assigned_role: UserRole
  assigned_user_id?: string
  comments?: string
  updated_at?: string
}

export interface AIInsight {
  summary: string
  anomalies: string[]
  recommendations: string[]
  trend: 'increasing' | 'decreasing' | 'stable'
  risk_level: 'low' | 'medium' | 'high'
}

export interface DashboardStats {
  total_projects: number
  active_wells: number
  total_production: number
  pending_tasks: number
  documents_count: number
  active_users: number
}
