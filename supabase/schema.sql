-- ═══════════════════════════════════════════════════════════════
-- RSOS — Renaissance Smart Operations Suite
-- Complete Database Schema
-- Run this in: Supabase Dashboard → SQL Editor
-- ═══════════════════════════════════════════════════════════════

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ─── USERS ──────────────────────────────────────────────────────
create table if not exists public.users (
  id           uuid primary key references auth.users(id) on delete cascade,
  name         text not null default '',
  email        text not null unique,
  role         text not null default 'engineer' check (role in ('admin','engineer','analyst','trainee')),
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- Auto-create user profile on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer as $$
begin
  insert into public.users (id, email, name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    coalesce(new.raw_user_meta_data->>'role', 'engineer')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── PROJECTS ───────────────────────────────────────────────────
create table if not exists public.projects (
  id                   uuid primary key default uuid_generate_v4(),
  name                 text not null,
  description          text default '',
  status               text not null default 'planning'
                       check (status in ('planning','drilling','production','completed','suspended')),
  created_by           uuid references public.users(id) on delete set null,
  field_name           text,
  start_date           date,
  end_date             date,
  assigned_engineers   text[],
  created_at           timestamptz not null default now(),
  updated_at           timestamptz
);

-- ─── WELLS ──────────────────────────────────────────────────────
create table if not exists public.wells (
  id              uuid primary key default uuid_generate_v4(),
  name            text not null,
  field_id        text not null default 'default',
  project_id      uuid references public.projects(id) on delete set null,
  status          text not null default 'active'
                  check (status in ('active','inactive','drilling','completed','abandoned')),
  well_type       text default 'producer' check (well_type in ('producer','injector','observation')),
  production_rate numeric(12,2) default 0,
  depth           numeric(10,2),
  location        text,
  created_at      timestamptz not null default now()
);

-- ─── PRODUCTION DATA ────────────────────────────────────────────
create table if not exists public.production_data (
  id          uuid primary key default uuid_generate_v4(),
  well_id     uuid references public.wells(id) on delete cascade,
  date        date not null,
  oil_rate    numeric(12,2) not null default 0,
  gas_rate    numeric(12,2) not null default 0,
  water_cut   numeric(6,2)  not null default 0,
  bsw         numeric(6,2),
  gor         numeric(10,2),
  pressure    numeric(10,2),
  created_at  timestamptz not null default now(),
  unique(well_id, date)
);

create index if not exists idx_production_well_date on public.production_data(well_id, date);
create index if not exists idx_production_date on public.production_data(date desc);

-- ─── TASKS ──────────────────────────────────────────────────────
create table if not exists public.tasks (
  id          uuid primary key default uuid_generate_v4(),
  title       text not null,
  description text default '',
  assigned_to uuid references public.users(id) on delete set null,
  created_by  uuid references public.users(id) on delete set null,
  project_id  uuid references public.projects(id) on delete set null,
  status      text not null default 'todo'
              check (status in ('todo','in_progress','review','done')),
  priority    text not null default 'medium'
              check (priority in ('low','medium','high','critical')),
  due_date    date,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz
);

create index if not exists idx_tasks_assigned on public.tasks(assigned_to);
create index if not exists idx_tasks_project on public.tasks(project_id);
create index if not exists idx_tasks_status on public.tasks(status);

-- ─── WORKFLOW STEPS ─────────────────────────────────────────────
create table if not exists public.workflow_steps (
  id              uuid primary key default uuid_generate_v4(),
  project_id      uuid not null references public.projects(id) on delete cascade,
  step_name       text not null,
  step_order      integer not null,
  status          text not null default 'pending'
                  check (status in ('pending','in_review','approved','rejected')),
  assigned_role   text not null default 'engineer',
  assigned_user_id uuid references public.users(id) on delete set null,
  comments        text,
  updated_at      timestamptz default now()
);

-- ─── DOCUMENTS ──────────────────────────────────────────────────
create table if not exists public.documents (
  id              uuid primary key default uuid_generate_v4(),
  title           text not null,
  file_url        text not null default '',
  file_name       text,
  file_size       bigint,
  extracted_text  text,
  type            text not null default 'other'
                  check (type in ('fdp','report','manual','policy','technical','other')),
  uploaded_by     uuid references public.users(id) on delete set null,
  created_at      timestamptz not null default now()
);

create index if not exists idx_documents_type on public.documents(type);

-- ─── CHAT HISTORY ───────────────────────────────────────────────
create table if not exists public.chat_history (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid references public.users(id) on delete cascade,
  message     text not null,
  response    text not null,
  sources     text[],
  created_at  timestamptz not null default now()
);

create index if not exists idx_chat_user on public.chat_history(user_id, created_at desc);

-- ─── TRAINING MODULES ───────────────────────────────────────────
create table if not exists public.training_modules (
  id               uuid primary key default uuid_generate_v4(),
  title            text not null,
  role             text not null default 'all'
                   check (role in ('all','admin','engineer','analyst','trainee')),
  content          text not null default '',
  description      text default '',
  duration_minutes integer default 30,
  order_index      integer not null default 0,
  created_at       timestamptz not null default now()
);

-- ─── QUIZZES ────────────────────────────────────────────────────
create table if not exists public.quizzes (
  id          uuid primary key default uuid_generate_v4(),
  module_id   uuid not null references public.training_modules(id) on delete cascade,
  question    text not null,
  options     jsonb not null default '[]',
  answer      text not null,
  explanation text default '',
  difficulty  text default 'medium' check (difficulty in ('easy','medium','hard')),
  created_at  timestamptz not null default now()
);

-- ─── QUIZ RESULTS ───────────────────────────────────────────────
create table if not exists public.quiz_results (
  id              uuid primary key default uuid_generate_v4(),
  user_id         uuid not null references public.users(id) on delete cascade,
  module_id       uuid not null references public.training_modules(id) on delete cascade,
  score           integer not null default 0,
  total_questions integer not null default 0,
  answers         jsonb,
  completed_at    timestamptz not null default now()
);

create index if not exists idx_quiz_results_user on public.quiz_results(user_id, completed_at desc);

-- ═══════════════════════════════════════════════════════════════
-- ROW LEVEL SECURITY (RLS)
-- ═══════════════════════════════════════════════════════════════

alter table public.users enable row level security;
alter table public.projects enable row level security;
alter table public.wells enable row level security;
alter table public.production_data enable row level security;
alter table public.tasks enable row level security;
alter table public.workflow_steps enable row level security;
alter table public.documents enable row level security;
alter table public.chat_history enable row level security;
alter table public.training_modules enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_results enable row level security;

-- Users can read all users but only update their own profile
create policy "users_select" on public.users for select using (true);
create policy "users_insert" on public.users for insert with check (auth.uid() = id);
create policy "users_update" on public.users for update using (auth.uid() = id);

-- All authenticated users can read/write operational data
create policy "projects_all" on public.projects for all using (auth.uid() is not null);
create policy "wells_all" on public.wells for all using (auth.uid() is not null);
create policy "production_all" on public.production_data for all using (auth.uid() is not null);
create policy "tasks_all" on public.tasks for all using (auth.uid() is not null);
create policy "workflow_all" on public.workflow_steps for all using (auth.uid() is not null);
create policy "documents_all" on public.documents for all using (auth.uid() is not null);
create policy "modules_all" on public.training_modules for all using (auth.uid() is not null);
create policy "quizzes_all" on public.quizzes for all using (auth.uid() is not null);

-- Chat history and quiz results scoped to user
create policy "chat_own" on public.chat_history for all using (auth.uid() = user_id);
create policy "quiz_results_own" on public.quiz_results for all using (auth.uid() = user_id);

-- ═══════════════════════════════════════════════════════════════
-- SEED DATA — Training Modules
-- ═══════════════════════════════════════════════════════════════

insert into public.training_modules (title, role, description, content, duration_minutes, order_index) values
(
  'Introduction to Reservoir Engineering',
  'all',
  'Fundamentals of reservoir engineering for all technical staff',
  'INTRODUCTION TO RESERVOIR ENGINEERING

1. WHAT IS RESERVOIR ENGINEERING?
Reservoir engineering is the application of scientific principles to the drainage of hydrocarbon reservoirs. The primary goal is to maximize ultimate oil and gas recovery in the most economical manner.

2. KEY RESERVOIR PROPERTIES
- Porosity (φ): The fraction of void space in the rock. Typical values: 5-35%
- Permeability (k): The ability of rock to transmit fluid. Measured in millidarcies (mD)
- Saturation (S): Fraction of pore space occupied by a fluid
- Net Pay: Thickness of hydrocarbon-bearing rock meeting cut-off criteria

3. FLUID TYPES
- Black Oil: Dead oil + dissolved gas. API gravity 25-45°
- Volatile Oil: API gravity 45-55°, high GOR
- Gas Condensate: Retrograde condensate, rich gas
- Dry Gas: Methane-dominated

4. RESERVOIR DRIVE MECHANISMS
- Solution Gas Drive: Most common, gas comes out of solution
- Water Drive: Aquifer expansion maintains pressure
- Gas Cap Drive: Free gas expands as pressure declines
- Gravity Drainage: High vertical permeability
- Combination Drive: Multiple mechanisms

5. MATERIAL BALANCE
The fundamental equation of reservoir engineering:
We + Wp + Wp.Bw = Np(Bo + Rsi.Bg) + Wp.Bw

Where:
- We = Water influx
- Np = Cumulative oil production
- Bo = Oil formation volume factor
- Bg = Gas formation volume factor

6. DECLINE CURVE ANALYSIS
Three types of decline:
- Exponential: Constant fractional decline rate
- Hyperbolic: Variable decline rate (most common)
- Harmonic: Special case of hyperbolic (b=1)

7. RECOVERY FACTORS
- Primary: 5-30% OOIP (depletion only)
- Secondary: +10-20% with water/gas injection
- Tertiary/EOR: +5-15% additional',
  45,
  1
),
(
  'Production Optimization Techniques',
  'engineer',
  'Advanced methods for optimizing well and field production',
  'PRODUCTION OPTIMIZATION TECHNIQUES

1. INFLOW PERFORMANCE RELATIONSHIP (IPR)
IPR describes the relationship between bottomhole flowing pressure and production rate.

Vogel Equation (for solution gas drive reservoirs):
q/qmax = 1 - 0.2(Pwf/Pr) - 0.8(Pwf/Pr)²

2. NODAL ANALYSIS
System analysis integrating:
- Reservoir performance (inflow)
- Wellbore hydraulics (vertical lift)
- Surface facilities (outflow)

The intersection of inflow and outflow curves = operating point

3. ARTIFICIAL LIFT METHODS
a) ESP (Electric Submersible Pump): High volume, 500-30,000 bbl/d
b) Gas Lift: Continuous or intermittent, flexible
c) Rod Pump: Low rate stripper wells
d) PCP (Progressive Cavity Pump): Heavy oil, solids

Selection criteria: depth, rate, fluid properties, solids, power availability

4. WATER MANAGEMENT
- Water cut trends indicate reservoir behavior
- Early water breakthrough: channels, fractures
- Late water breakthrough: uniform flood
- WOR (Water-Oil Ratio) trending tools

5. PRODUCTION CHEMICALS
- Scale inhibitors: Prevent calcium carbonate/sulfate deposition
- Corrosion inhibitors: Film-forming amines
- Demulsifiers: Break oil-water emulsions
- Biocides: Control sulfate-reducing bacteria

6. WELL STIMULATION
- Matrix Acidizing: HCl/HF to dissolve formation damage
- Hydraulic Fracturing: Create high-conductivity flow paths
- Sand Control: Gravel pack, screens, consolidation

7. PRODUCTION DATA ANALYSIS
- Rate Transient Analysis (RTA)
- Flowing Material Balance
- Diagnostic plots (log-log, derivative)',
  60,
  2
),
(
  'Well Intervention and Workover Operations',
  'engineer',
  'Planning and execution of well intervention programs',
  'WELL INTERVENTION AND WORKOVER OPERATIONS

1. DEFINITIONS
- Intervention: Any operation requiring entry into the wellbore
- Workover: Major intervention requiring rig, kills well
- Light Intervention: Coiled tubing, wireline (no kill required)

2. INTERVENTION TYPES BY RISK
LOW RISK (Wireline):
- Memory gauges, surveys
- Perforation
- Plug setting/retrieval
- Sand cleanout (slickline)

MEDIUM RISK (Coiled Tubing):
- Nitrogen kickoff
- Scale milling
- Cement squeeze preparation
- Matrix stimulation

HIGH RISK (Workover Rig):
- Liner/tubing replacements
- Sand control installations
- Zone isolation
- Well abandonment

3. WELL KILL METHODS
- Bullheading: Pump kill fluid from surface
- Circulation: Use existing circulation path
- Lubricate and Bleed: Low-rate applications
- Dynamic Kill: High-rate bullhead for blowout control

4. COILED TUBING OPERATIONS
Applications: Nitrogen lift, acid stimulation, milling, logging
Limitations: Fatigue life, WH access, buckling in deviated wells
Maximum depth depends on: CT OD, string weight, applied load

5. INTERVENTION DECISION CRITERIA
Workover candidate selection:
- Production uplift > cost threshold
- P/O ratio > 1.5 recommended
- Reserve life index (RLI) assessment
- Safety and integrity risk assessment

6. HSE REQUIREMENTS
- Pressure test all barriers
- Dual barrier policy at all times
- Pre-job HAZID/HAZOP
- Emergency response plan
- PTW system compliance',
  50,
  3
),
(
  'HSE in Petroleum Operations',
  'all',
  'Health, Safety and Environment standards for field operations',
  'HSE IN PETROLEUM OPERATIONS

1. BARRIER MANAGEMENT
Two-barrier rule: Always maintain two independent barriers between hydrocarbon and environment.

Primary Barriers: Reservoir fluid containment
- Formation pressure held by kill fluid
- Cement in annulus
- Production packer
- SCSSV (Surface Controlled Subsurface Safety Valve)

Secondary Barriers:
- Production tubing
- Wellhead
- Christmas tree valves

2. PERMIT TO WORK (PTW)
Types:
- Cold Work: No ignition risk
- Hot Work: Open flame, welding, grinding
- Confined Space Entry
- Electrical Isolation

Process: Request → Risk Assessment → Approval → Toolbox Talk → Execution → Closeout

3. H2S SAFETY
Properties: Colorless, rotten egg smell, heavier than air
LEL: 4.3% | UEL: 46%
Immediately Dangerous: 100 ppm
Exposure limit (TWA): 1 ppm (ACGIH)

Response:
- Don SCBA
- Move upwind
- Emergency evacuation assembly
- Muster point accountability

4. FIRE TRIANGLE AND PREVENTION
Fuel + Oxygen + Ignition = Fire

Ignition source control:
- ATEX equipment in hazardous zones
- Hot work permits
- Static electricity bonding
- No-smoking policies

5. EMERGENCY RESPONSE
Levels:
1. Local emergency (team response)
2. Field emergency (facility response)
3. Major emergency (full mobilization)

Emergency contacts: Maintained on all control rooms
Muster drill frequency: Quarterly minimum

6. ENVIRONMENTAL MANAGEMENT
- Zero routine flaring commitment
- Oil spill response equipment
- Waste management hierarchy: Reduce → Reuse → Recycle → Dispose
- Emissions monitoring and reporting',
  40,
  4
),
(
  'Graduate Trainee Onboarding Program',
  'trainee',
  'Comprehensive onboarding for new graduate engineers',
  'GRADUATE TRAINEE ONBOARDING PROGRAM

WEEK 1: COMPANY ORIENTATION

Day 1-2: Administrative Setup
- Company ID and access cards
- IT systems and email setup
- Introduction to RSOS platform
- Company handbook review
- Benefits and payroll enrollment

Day 3-4: Company Overview
- Renaissance Energy history and portfolio
- Organizational structure
- Strategic objectives and KPIs
- Introduction to key stakeholders

Day 5: Field Safety Induction
- HSE policy overview
- Personal Protective Equipment (PPE)
- Emergency procedures
- Site rules and regulations

WEEK 2-4: TECHNICAL FOUNDATIONS

Reservoir Engineering Basics:
- Porosity, permeability, saturation
- Fluid properties and PVT
- Pressure-volume-temperature relationships
- Basic material balance

Production Operations:
- Wellhead equipment familiarization
- Separator operations
- Metering and allocation
- Production reporting

Data Systems:
- Production database access and queries
- RSOS platform full training
- SAP basics for material requests
- Petrel/Prosper introduction (if applicable)

MONTH 2-3: ROTATIONAL PROGRAM

Rotations include:
1. Production Engineering (3 weeks)
2. Reservoir Engineering (3 weeks)
3. Drilling & Completions (2 weeks)
4. Asset Management (2 weeks)

Each rotation includes:
- Daily log keeping
- Assignment completion
- Mentor meetings (weekly)
- Presentation at rotation end

MONTH 4-6: MENTORED PROJECTS

Assigned to a project team with:
- Senior engineer mentor
- Defined deliverables
- Monthly review meetings
- Mid-year assessment

KEY COMPETENCIES TO DEVELOP:
Technical:
□ Production data analysis
□ Decline curve analysis
□ Well test interpretation basics
□ Reservoir pressure analysis

Soft Skills:
□ Engineering report writing
□ Presentation skills
□ Cross-functional communication
□ Time management

RESOURCES:
- SPE textbooks (library access)
- Online training via Coursera/LinkedIn Learning
- Internal RSOS training modules
- PETRONAS/Shell technical standards (library)',
  30,
  5
)
on conflict do nothing;

-- ═══════════════════════════════════════════════════════════════
-- STORAGE BUCKET
-- Run separately in Supabase Dashboard → Storage
-- ═══════════════════════════════════════════════════════════════
-- insert into storage.buckets (id, name, public) values ('rsos-documents', 'rsos-documents', true);
-- insert into storage.buckets (id, name, public) values ('rsos-avatars', 'rsos-avatars', true);

-- Storage policies (uncomment and run if needed):
-- create policy "documents_storage_all" on storage.objects for all using (bucket_id = 'rsos-documents' and auth.uid() is not null);
