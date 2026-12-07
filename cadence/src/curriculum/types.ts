/**
 * Curriculum content types. All content is static data with stable string ids; the database
 * stores only ids and results. Pure module: no React Native imports.
 */

export type SkillCategory =
  | 'structure'
  | 'concision'
  | 'delivery'
  | 'storytelling'
  | 'listening'
  | 'empathy'
  | 'difficult'
  | 'persuasion'
  | 'executive'
  | 'impromptu';

/**
 * How a skill is drilled:
 * - scenario: answer a prompt from the scenario bank (types listed in `scenarioTypes`)
 * - any-scenario: a concision/delivery habit, practised on any scenario
 * - paraphrase: listen to a passage, paraphrase it and name the speaker's core need
 * - impromptu: random question, 5-second think, 60-second answer
 */
export type DrillMode = 'scenario' | 'any-scenario' | 'paraphrase' | 'impromptu';

export interface Skill {
  id: string;
  category: SkillCategory;
  name: string;
  /** One sentence: what good looks like. */
  goal: string;
  /** The framework, in order. Used for the lesson, the recall check and the rubric. */
  steps: string[];
  whyItWorks: string;
  weakExample: string;
  goodExample: string;
  /** One or two sentences contrasting the two examples. */
  contrast: string;
  pitfalls: string[];
  /** What the 0–5 structure score means for this skill. */
  rubric: string;
  /** Key points a 30-second recall of this lesson should hit. */
  recallPoints: string[];
  timeLimitSec: number;
  drill: DrillMode;
  /** For drill === 'scenario': which scenario types suit this skill. */
  scenarioTypes?: ScenarioType[];
}

export type ScenarioType =
  | 'exec-update'
  | 'audit-finding'
  | 'budget-variance'
  | 'client-discovery'
  | 'stakeholder-pushback'
  | 'direct-report-feedback'
  | 'networking';

export interface Scenario {
  id: string;
  type: ScenarioType;
  title: string;
  /** Context with concrete facts, read aloud before the prompt. Keep under ~70 words. */
  setup: string;
  /** The ask, spoken to the user. */
  prompt: string;
  audience: string;
  /** 1 = straightforward, 2 = some tension, 3 = hostile or ambiguous. */
  difficulty: 1 | 2 | 3;
  /** Used by the "harder" command: a twist that raises the stakes. */
  harder: string;
}

export interface ListeningPassage {
  id: string;
  speaker: string;
  /** 60–90 seconds when read aloud (about 150–220 words). */
  text: string;
  keyFacts: string[];
  /** What the speaker actually needs: the answer the paraphrase should name. */
  coreNeed: string;
}

export interface Persona {
  id: string;
  name: string;
  role: string;
  temperament: string;
  /** What they care about and are measured on. */
  priorities: string[];
  /** Objections they raise, roughly in order. */
  objections: string[];
  /** What wins them over. */
  winsThem: string;
  /** The situation and the user's goal for the role-play. */
  brief: string;
  userGoal: string;
}

export interface Warmup {
  id: string;
  name: string;
  /** Spoken script, about 2 minutes. */
  script: string;
}
