import type { Skill, SkillCategory } from './types';

/**
 * The skill library. Examples are written for a CPA / finance and controls leader who presents
 * to executives, leads cross-functional teams and pitches consulting clients.
 * Ids are stable: they are stored in the database. Add skills; never rename an id.
 */
export const SKILLS: readonly Skill[] = [
  // ── Structure ────────────────────────────────────────────────────────────────────────────
  {
    id: 'bluf',
    category: 'structure',
    name: 'Answer first (BLUF / Minto Pyramid)',
    goal: 'Lead with the answer or recommendation in your first sentence, then give the support.',
    steps: [
      'Answer: state the conclusion or the ask in one sentence.',
      'Support: two or three reasons, most important first.',
      'Stop, and offer detail instead of reciting it.',
    ],
    whyItWorks:
      'Executives listen for the point and tune out while they wait for it. Answer first hands them the decision up front; everything after is evidence they can choose to explore.',
    weakExample:
      'So, we started looking at the close process back in March, and we pulled data from all three ERPs, and there were some issues with intercompany, and the team worked through a lot of reconciliations, and, um, long story short, we think we can probably close faster.',
    goodExample:
      'We can cut the close from eight days to five by Q2. Three changes get us there: automated intercompany matching, earlier accrual reviews, and a hard cutoff for late journal entries. I need your sign-off on the cutoff policy this week.',
    contrast:
      'The strong version puts the number and the ask in the first breath. The weak one makes the listener wait forty seconds for the point, then hedges it.',
    pitfalls: [
      'Warming up with background before the answer.',
      'Burying the ask at the end, where it gets cut off.',
      'Giving every reason instead of the top two or three.',
    ],
    rubric:
      '5 = conclusion or recommendation in the first sentence, two or three supporting points in priority order, a clear close or ask. 3 = the answer appears, but only after setup. 1 = no clear answer.',
    recallPoints: ['Answer first, in one sentence', 'Then two or three reasons, most important first', 'Offer detail rather than reciting it'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['exec-update', 'audit-finding', 'budget-variance', 'stakeholder-pushback'],
  },
  {
    id: 'prep',
    category: 'structure',
    name: 'PREP: Point, Reason, Example, Point',
    goal: 'Make a point, back it with one reason and one concrete example, then restate the point.',
    steps: [
      'Point: your position in one sentence.',
      'Reason: the single strongest why.',
      'Example: one specific case, number or story that proves it.',
      'Point: restate the position, ideally as a next step.',
    ],
    whyItWorks:
      'The example makes the argument stick, and the restated point is what people repeat after the meeting.',
    weakExample:
      'I think the new expense policy is good. It has a lot of benefits. People will probably like it once they get used to it. There are lots of reasons. So yeah, I think we should do it.',
    goodExample:
      'We should move to corporate cards for all travel. Reimbursements are our biggest source of policy exceptions: last quarter, 140 of our 190 exceptions were out-of-pocket travel claims with missing receipts. Corporate cards fix that at the source, so I recommend we roll them out in January.',
    contrast:
      'The strong version has one reason and one hard number. The weak one claims "lots of reasons" and names none.',
    pitfalls: [
      'Stacking several weak reasons instead of one strong one.',
      'A generic example instead of a specific one.',
      'Forgetting the final point, so the answer trails off.',
    ],
    rubric:
      '5 = all four parts in order, a specific example, the point restated. 3 = point and reason, but a vague or missing example. 1 = no clear point.',
    recallPoints: ['Point', 'Reason', 'A specific example', 'Point again, as a next step'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'exec-update', 'networking', 'client-discovery'],
  },
  {
    id: 'what-so-what-now-what',
    category: 'structure',
    name: 'What, So What, Now What',
    goal: 'Report the fact, say why it matters to this audience, then say what happens next.',
    steps: [
      'What: the fact or event, plainly.',
      'So what: the impact on this listener.',
      'Now what: the action, the owner and the date.',
    ],
    whyItWorks:
      'Most updates stop at "what". Leaders need the implication and the action, and this structure forces both.',
    weakExample:
      'The bank reconciliation for the Canadian entity had a forty-eight thousand dollar unreconciled difference at month-end. We are looking into it.',
    goodExample:
      'The Canadian bank rec has a forty-eight thousand dollar unexplained difference. If we cannot clear it by day three, it becomes a reportable control deficiency and it holds up consolidation. Priya\'s team is matching the last two weeks of wires today, and I will confirm by Thursday noon whether we need a suspense entry.',
    contrast:
      'The weak version reports a problem and stops. The strong one says why the listener should care, and what happens next, by whom and by when.',
    pitfalls: ['Stopping after "what".', 'A "so what" about your team instead of the listener.', 'A "now what" with no owner or date.'],
    rubric:
      '5 = all three parts, impact framed for the listener, an action with owner and date. 3 = fact and impact, vague action. 1 = fact only.',
    recallPoints: ['What happened', 'So what: the impact for this listener', 'Now what: action, owner, date'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['exec-update', 'audit-finding', 'budget-variance'],
  },
  {
    id: 'scqa',
    category: 'structure',
    name: 'SCQA: Situation, Complication, Question, Answer',
    goal: 'Set up a recommendation as a short story: where we are, what changed, the question it raises, and your answer.',
    steps: [
      'Situation: the stable context everyone agrees with.',
      'Complication: what changed or went wrong.',
      'Question: the question that creates, often left implied.',
      'Answer: your recommendation.',
    ],
    whyItWorks:
      'Starting from shared facts earns agreement early. The complication creates tension, and your answer resolves it. It is the opening of most consulting decks.',
    weakExample:
      'We need to buy new consolidation software. Our current one is old. Also we are acquiring two companies. And audit had some findings. We looked at three vendors.',
    goodExample:
      'Today we consolidate four entities in spreadsheets, and it works. But with two acquisitions closing next year we will have eleven entities in three currencies, and the auditors already flagged our manual eliminations. So how do we scale the close without adding headcount? Implement a consolidation tool before the first deal closes, with a vendor decision in March.',
    contrast:
      'The strong version gets agreement on the situation first and makes the problem feel urgent before offering the answer. The weak one jumps to the purchase and lists reasons in random order.',
    pitfalls: ['A long situation: one or two sentences is enough.', 'A complication that is not really a change.', 'Ending on the problem without an answer.'],
    rubric:
      '5 = brief agreed situation, a real complication, the question clear or implied, a specific answer. 3 = parts out of order or a weak complication. 1 = no recognisable setup.',
    recallPoints: ['Situation everyone agrees with', 'Complication: what changed', 'The question it raises', 'Answer: your recommendation'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['exec-update', 'audit-finding', 'client-discovery'],
  },
  {
    id: 'problem-solution-benefit',
    category: 'structure',
    name: 'Problem, Solution, Benefit',
    goal: "Name the listener's problem, your solution, and the benefit in their terms.",
    steps: [
      "Problem: the pain, in the listener's words.",
      'Solution: what you propose, briefly.',
      'Benefit: the outcome they get, quantified if you can.',
    ],
    whyItWorks:
      'People buy outcomes, not features. Starting from their problem proves you understood it before you sell anything.',
    weakExample:
      'We offer a full SOX readiness methodology with a proprietary risk library, a testing platform, and certified professionals with twenty years of experience.',
    goodExample:
      'You told me your team spends the last two weeks of every quarter chasing control evidence. We would set up one evidence calendar and pre-built test scripts for your sixty key controls. Quarter-end testing drops from two weeks to about four days, and your controller gets her evenings back.',
    contrast:
      'The weak version is all features, all about us. The strong one starts with their pain and ends with a benefit they can picture.',
    pitfalls: ['Leading with your credentials.', 'Describing the solution in jargon.', 'A benefit that is not measurable or personal.'],
    rubric:
      "5 = the listener's specific problem, a crisp solution, a concrete benefit in their terms. 3 = solution-led with a generic benefit. 1 = features only.",
    recallPoints: ['Problem, in their words', 'Solution, briefly', 'A benefit they can picture, quantified'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['client-discovery', 'networking', 'stakeholder-pushback'],
  },

  // ── Concision ────────────────────────────────────────────────────────────────────────────
  {
    id: 'one-idea',
    category: 'concision',
    name: 'One idea per sentence',
    goal: 'Speak in short sentences that each carry one idea.',
    steps: ['Say one thing.', 'Stop: full stop, short pause.', 'Then the next thing. Replace "and" chains with full stops.'],
    whyItWorks: 'Listeners cannot scroll back. Short sentences are easier to follow and sound more confident.',
    weakExample:
      'The audit went well overall and there were only two findings and one of them is about access reviews which we already knew about and the other is about journal entry approvals which is new and we are working on it and should have it fixed by the end of the quarter.',
    goodExample:
      'The audit went well. There were two findings. The first, access reviews, we already knew about. The second is new: journal entry approvals. We will fix it by quarter-end.',
    contrast: 'Same facts. The strong version uses five short sentences instead of one long chain of "and"s.',
    pitfalls: ['"And" or "so" chains that run for thirty seconds.', 'Nested qualifications in the middle of a sentence.'],
    rubric:
      '5 = nearly every sentence carries one idea, almost no "and" chains. 3 = a mix of short sentences and run-ons. 1 = run-on throughout.',
    recallPoints: ['One idea per sentence', 'A full stop instead of "and"', 'Short sentences sound more confident'],
    timeLimitSec: 45,
    drill: 'any-scenario',
  },
  {
    id: 'cut-hedges',
    category: 'concision',
    name: 'Cut the hedges',
    goal: 'Remove softeners like "just", "kind of", "I think" and "maybe" when you mean what you say.',
    steps: [
      'Notice hedges: just, kind of, sort of, I think, I guess, maybe, a little bit.',
      'Delete them, or replace them with a precise level of certainty.',
      'If you are genuinely unsure, say so once, with a reason: "I am seventy percent confident, because…".',
    ],
    whyItWorks:
      'Hedges signal low conviction, so listeners discount your point. Precise uncertainty is credible; vague softening is not.',
    weakExample:
      'I just think we should maybe kind of look at pushing the go-live a little bit, if that is okay, just because I am not sure the data is quite ready.',
    goodExample:
      'I recommend we move go-live by two weeks. Data migration testing is sixty percent complete, and I will not sign off below ninety-five.',
    contrast: 'The weak version has six hedges in one sentence. The strong one is a clear recommendation with a number behind it.',
    pitfalls: ['"Just" in front of a request.', '"I think" in front of facts you know.', 'Apologising for having an opinion.'],
    rubric: '5 = no unnecessary hedges; uncertainty, if any, stated precisely. 3 = a few hedges. 1 = hedges in most sentences.',
    recallPoints: ['Notice: just, kind of, I think, maybe', 'Delete them', 'If unsure, quantify it once, with a reason'],
    timeLimitSec: 45,
    drill: 'any-scenario',
  },
  {
    id: 'rule-of-three',
    category: 'concision',
    name: 'Rule of three',
    goal: 'Group your points into three: no more, no fewer.',
    steps: ['Signal the count: "Three reasons."', 'Deliver three short, parallel points.', 'Close by tying back to the main point.'],
    whyItWorks:
      'Three feels complete and is still easy to remember. Signalling the count helps the listener keep track.',
    weakExample:
      'There are a bunch of reasons this matters: cost, risk, the auditors, timing, the team is stretched, the system is old, and the board asked about it.',
    goodExample:
      'Three reasons this matters. Risk: it is our only manual revenue control. Cost: it takes forty hours a month. Timing: the auditors test it in March. That is why I want to automate it this quarter.',
    contrast: 'The weak version lists seven things nobody will remember. The strong one picks the best three, labels them and ties them back.',
    pitfalls: ['Seven points, none memorable.', 'Points that are not parallel.', 'Announcing three and delivering two.'],
    rubric: '5 = count signalled, exactly three parallel points, tied back. 3 = three points, unsignalled or unbalanced. 1 = an unstructured list.',
    recallPoints: ['Signal the count', 'Three parallel points', 'Tie back to the main point'],
    timeLimitSec: 45,
    drill: 'any-scenario',
  },
  {
    id: 'sixty-seconds',
    category: 'concision',
    name: 'Fit it in sixty seconds',
    goal: 'Deliver a complete answer inside a strict time limit.',
    steps: [
      'Decide your one-sentence answer before you speak.',
      'Give each supporting point about fifteen seconds, three at most.',
      'Land a closing line before time runs out.',
    ],
    whyItWorks: 'Brevity is respect. If you can say it in sixty seconds, you understand it, and the listener can always ask for more.',
    weakExample:
      'Great question. So, to give you some background, about two years ago we implemented the new ERP, and at the time the decision was made to keep the legacy fixed asset module, which, as you know, has caused some issues, and so over time what we have seen is…',
    goodExample:
      'Short answer: yes, we can absorb the new lease standard without new headcount. Two reasons. Our portfolio is small, thirty-four contracts. And the lease module does the calculations. The one risk is data cleanup, which I have scheduled for August. Happy to go deeper on any of it.',
    contrast: 'The weak version is still giving history when time runs out. The strong one answers in the first five words and finishes in under forty seconds.',
    pitfalls: ['Starting with history.', 'Running out of time before the conclusion.', 'Speeding up to cram more in.'],
    rubric: '5 = a complete answer with a clear close, well inside the limit. 3 = finishes near the limit, or rushed. 1 = over the limit or no conclusion.',
    recallPoints: ['Know your one-line answer first', 'About fifteen seconds per point, three at most', 'Land the close before time'],
    timeLimitSec: 60,
    drill: 'any-scenario',
  },

  // ── Delivery ─────────────────────────────────────────────────────────────────────────────
  {
    id: 'pace',
    category: 'delivery',
    name: 'Pace: 140 to 160 words a minute',
    goal: 'Speak at a steady, unhurried 140 to 160 words a minute.',
    steps: ['Breathe before you start.', 'Slow down on numbers and key points.', 'Pause at full stops instead of rushing on.'],
    whyItWorks:
      'Too fast sounds nervous and loses people on numbers; too slow loses energy. Around 150 words a minute sounds confident and is easy to follow.',
    weakExample:
      'Delivered fast, numbers blurring together: revenue was forty-two point three million up six percent gross margin thirty-eight point one down ninety basis points opex flat EBITDA seven point two versus seven point eight last year.',
    goodExample:
      'Revenue was forty-two point three million. Up six percent. Gross margin was thirty-eight point one percent, down ninety basis points. Operating expenses were flat. So EBITDA came in at seven point two million, against seven point eight last year.',
    contrast: 'Same numbers. The strong version gives each number its own sentence and a beat to land.',
    pitfalls: ['Speeding up when nervous.', 'Rushing through numbers.', 'Slowing to a drone on familiar material.'],
    rubric: 'Mostly measured by words per minute: 5 = 140 to 160 with natural pauses. 3 = 125 to 140, or 160 to 180. 1 = outside that range.',
    recallPoints: ['Target 140 to 160 words a minute', 'Slow down on numbers', 'Pause at full stops'],
    timeLimitSec: 60,
    drill: 'any-scenario',
  },
  {
    id: 'pause-not-filler',
    category: 'delivery',
    name: 'Pause instead of filler',
    goal: 'Replace "um", "uh", "like" and "you know" with a silent pause.',
    steps: ['Notice the moment you would say "um".', 'Close your mouth and pause instead, one or two beats.', 'Start the next sentence cleanly.'],
    whyItWorks:
      'A pause sounds like thinking; a filler sounds like searching. Listeners rate speakers who pause as more confident and credible.',
    weakExample:
      'So, um, the forecast is, uh, basically on track, you know, but, like, there is some risk in, um, Q4 with the, uh, the pipeline.',
    goodExample: 'The forecast is on track. The risk is Q4. Two large deals in the pipeline could slip into next year.',
    contrast: 'The weak version has eight fillers in one sentence. The strong one uses silence where the fillers were.',
    pitfalls: ['Opening with "So, um".', 'Filling every transition.', 'Tag questions like "right?" and "you know?".'],
    rubric: 'Mostly measured by fillers per minute: 5 = under 2 a minute. 3 = 2 to 5. 1 = more than 5.',
    recallPoints: ['Notice the urge to say um', 'Close your mouth and pause', 'Start the next sentence cleanly'],
    timeLimitSec: 60,
    drill: 'any-scenario',
  },
  {
    id: 'downward-inflection',
    category: 'delivery',
    name: 'Downward inflection on statements',
    goal: 'End statements with your pitch going down, not up.',
    steps: ['Find the last word of the sentence.', 'Let your pitch drop on it, like a full stop.', 'Save rising pitch for real questions.'],
    whyItWorks: 'Up-talk turns statements into questions and invites challenge. A falling ending sounds certain.',
    weakExample:
      'Each sentence rising like a question: We are over budget? Mainly because of contractors? But we will be back on track by March?',
    goodExample: 'Each sentence falling: We are over budget. Mainly because of contractors. We will be back on track by March.',
    contrast: 'Same words. Only the ending pitch changed, and the second version sounds like someone in charge.',
    pitfalls: ['Rising pitch on numbers.', 'Rising pitch when you expect pushback.'],
    rubric:
      'A transcript cannot show pitch: play the recording back and rate yourself. On paper, 5 = answers phrased as clear statements; question marks on statements count against you.',
    recallPoints: ['Pitch goes down at the end of statements', 'Like a full stop', 'Rising pitch only for real questions'],
    timeLimitSec: 45,
    drill: 'any-scenario',
  },
  {
    id: 'vocal-variety',
    category: 'delivery',
    name: 'Vocal variety',
    goal: 'Vary pace, volume and pitch to show what matters.',
    steps: [
      'Slow down and lower your voice for the key point.',
      'Move a little faster through background.',
      'Pause before and after the number you want remembered.',
    ],
    whyItWorks: 'Monotone makes everything sound equally unimportant. Variety tells the listener where to pay attention.',
    weakExample:
      'All at one speed and pitch: our days sales outstanding went from fifty-two to forty-one days which freed up three million dollars of cash which we used to pay down the revolver.',
    goodExample:
      'Background quick, key point slow: We pushed hard on collections this quarter. Days sales outstanding fell from fifty-two… to forty-one. That freed up three million dollars of cash.',
    contrast: 'The words barely change. The emphasis tells the listener the three million is the headline.',
    pitfalls: ['Emphasising everything.', 'Speeding up through the key number.'],
    rubric: 'Mostly a play-back self-rating. On paper, 5 = the key point is set apart in its own short sentence.',
    recallPoints: ['Slow and lower for the key point', 'Faster through background', 'Pause around the number that matters'],
    timeLimitSec: 45,
    drill: 'any-scenario',
  },

  // ── Storytelling ─────────────────────────────────────────────────────────────────────────
  {
    id: 'star',
    category: 'storytelling',
    name: 'STAR: Situation, Task, Action, Result',
    goal: 'Tell a work story in four parts, spending most of the time on your action and ending on a measurable result.',
    steps: [
      'Situation: when and where, one or two sentences.',
      'Task: what you were responsible for.',
      'Action: what you did, using "I", in two or three steps.',
      'Result: the outcome, with a number, and what you learned.',
    ],
    whyItWorks: 'It keeps stories short and proves impact. Interviewers and clients remember the result.',
    weakExample: 'We had a really tough audit one year and there were a lot of issues and the team worked really hard and in the end it was fine.',
    goodExample:
      'Two years ago our auditors found a material weakness in revenue. I was asked to remediate it before year-end. I mapped the fourteen revenue controls, rebuilt the three that failed, and ran weekly test cycles with the business. The weakness was closed in four months, and we have had clean opinions since.',
    contrast: 'The weak version has no task, no "I", and no result. The strong one gives each part a sentence and ends on a number.',
    pitfalls: ['Too much situation.', '"We" instead of "I".', 'No measurable result.'],
    rubric: '5 = all four parts, the action is the longest, the result is quantified. 3 = parts present, but a thin action or vague result. 1 = no structure.',
    recallPoints: ['Situation, briefly', 'Task: your responsibility', 'Action: what I did', 'Result, with a number'],
    timeLimitSec: 90,
    drill: 'scenario',
    scenarioTypes: ['networking', 'client-discovery'],
  },
  {
    id: 'abt',
    category: 'storytelling',
    name: 'And, But, Therefore',
    goal: 'Turn any update into a mini-story: context AND context, BUT a problem, THEREFORE an action.',
    steps: ['And: set up the facts.', 'But: the turn, the problem or change.', 'Therefore: the consequence or decision.'],
    whyItWorks: '"And, and, and" is a list; "but" creates tension; "therefore" resolves it. Three sentences gets you a narrative.',
    weakExample: 'We closed the quarter. Revenue was up. We hired two people. Audit fees went up. The system upgrade is next month. Cash is fine.',
    goodExample:
      'We closed the quarter on time and revenue was up nine percent. But audit fees rose thirty percent because of our new revenue streams. Therefore I am proposing we bring forward controls automation, to cut testing hours before next year\'s fee negotiation.',
    contrast: 'The weak version is a list of facts with no point. The strong one has a turn and a decision.',
    pitfalls: ['More than one "but".', 'A "therefore" that does not follow from the "but".'],
    rubric: '5 = a clear and-but-therefore arc in about three sentences. 3 = a "but" with a weak "therefore". 1 = a list.',
    recallPoints: ['And: the setup', 'But: the problem or turn', 'Therefore: the decision'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['exec-update', 'budget-variance', 'networking'],
  },

  // ── Listening ────────────────────────────────────────────────────────────────────────────
  {
    id: 'paraphrase',
    category: 'listening',
    name: 'Paraphrase and find the core need',
    goal: "After listening, restate the speaker's message in your own words and name what they actually need.",
    steps: [
      'Listen for the facts, the feeling and the request.',
      'Paraphrase: "So what I am hearing is…", in two or three sentences.',
      'Name the core need: "What matters most to you is…".',
      'Check: "Is that right?"',
    ],
    whyItWorks: 'People feel heard when you capture their need, not just their words. It also catches misunderstandings before they cost you.',
    weakExample: 'So you said a lot of things about the system and the deadline. I will look into it.',
    goodExample:
      'So what I am hearing is that the new AP system keeps rejecting invoices, your team is keying them twice, and two of your people are working weekends. What matters most to you is getting your team\'s time back before year-end. Is that right?',
    contrast: 'The weak version proves you were not really listening. The strong one names the facts, the pressure and the need underneath.',
    pitfalls: ['Repeating word for word.', 'Jumping to solutions before checking.', 'Missing the emotion.'],
    rubric: '5 = accurate paraphrase, the core need named correctly, a check question. 3 = facts right, need missed or wrong. 1 = inaccurate.',
    recallPoints: ['Listen for facts, feeling, request', '"So what I am hearing is…"', '"What matters most to you is…"', '"Is that right?"'],
    timeLimitSec: 60,
    drill: 'paraphrase',
  },

  // ── Tactical empathy ─────────────────────────────────────────────────────────────────────
  {
    id: 'labeling',
    category: 'empathy',
    name: 'Labeling emotions',
    goal: 'Name the emotion you hear, starting with "It sounds like", "It seems like" or "It looks like".',
    steps: ['Listen for the emotion behind the words.', 'Label it: "It sounds like you are frustrated that…".', 'Then go quiet and let them respond.'],
    whyItWorks:
      'Naming an emotion takes the heat out of it and shows you are paying attention. "It sounds like" keeps the focus on them, not on you.',
    weakExample: 'Okay, well, I understand, but the deadline is the deadline and we need the numbers by Friday.',
    goodExample:
      'It sounds like this deadline landed on top of everything else this month. It seems like you are worried the numbers will not be right if they are rushed.',
    contrast: 'The weak version argues with the feeling. The strong one names it, so the other person feels understood before you discuss Friday.',
    pitfalls: ['Starting with "I hear that you are upset".', 'Labeling, then immediately arguing with "but".', 'Using too strong a word.'],
    rubric: '5 = one or two accurate labels, no rebuttal attached. 3 = a label, followed by "but". 1 = no label.',
    recallPoints: ['Spot the emotion', '"It sounds like…" or "It seems like…"', 'Then stay quiet'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'direct-report-feedback', 'client-discovery'],
  },
  {
    id: 'mirroring',
    category: 'empathy',
    name: 'Mirroring',
    goal: 'Repeat the last one to three key words someone said, as a gentle question, so they say more.',
    steps: ['Listen for the last few important words.', 'Repeat them in a curious tone.', 'Wait. Let the silence do the work.'],
    whyItWorks:
      'A mirror signals attention and invites more without steering. It is the cheapest way to get information in a discovery call.',
    weakExample: 'Why do you say that? What is wrong with the reporting?',
    goodExample:
      'The client says: "Our board reporting is a mess right now." You say: "A mess?" And they continue: "Yes, we spend nine days building the pack and the numbers still change after it goes out."',
    contrast: '"Why" can feel like an accusation. The mirror is two words long, and the client volunteers the real problem.',
    pitfalls: ['Mirroring so often you sound like a parrot.', 'A skeptical tone.', 'Filling the silence afterwards.'],
    rubric:
      'In the drill, respond with a mirror or a label, then say in one sentence what you expect it to draw out. 5 = a natural mirror of the right words. 1 = a "why" question or a pitch.',
    recallPoints: ['Repeat the last one to three key words', 'Curious tone, like a question', 'Then wait'],
    timeLimitSec: 30,
    drill: 'scenario',
    scenarioTypes: ['client-discovery', 'stakeholder-pushback'],
  },

  // ── Difficult conversations ──────────────────────────────────────────────────────────────
  {
    id: 'sbi',
    category: 'difficult',
    name: 'SBI feedback: Situation, Behavior, Impact',
    goal: 'Give feedback by describing the situation, the specific behavior and its impact, without judging the person.',
    steps: [
      'Situation: when and where.',
      'Behavior: what they did or said, observable, no adjectives.',
      'Impact: the effect on you, the team or the result.',
      'Then ask: "What is your view?"',
    ],
    whyItWorks: 'Specific, observable behavior is hard to argue with and easy to change. Judgments like "careless" trigger defensiveness.',
    weakExample: 'You have been really careless with the reconciliations lately and it is becoming a problem. You need to be more detail-oriented.',
    goodExample:
      'In Tuesday\'s close review, three of your reconciliations had unexplained variances over ten thousand dollars with no notes. I had to hold the package for a day, and the CFO asked me why. What is your view on what happened?',
    contrast: '"Careless" is a judgment they will dispute. "Three recs, over ten thousand, no notes" is a fact they can fix.',
    pitfalls: ['Adjectives instead of behavior.', '"Always" and "never".', 'Skipping the impact.'],
    rubric: '5 = specific situation, observable behavior, clear impact, an open question. 3 = parts present, but the behavior contains judgment. 1 = generalised criticism.',
    recallPoints: ['Situation: when and where', 'Behavior: observable, no adjectives', 'Impact on the work', 'Ask for their view'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['direct-report-feedback'],
  },
  {
    id: 'state',
    category: 'difficult',
    name: 'STATE: facts before stories (Crucial Conversations)',
    goal: 'Share your facts, tell your story tentatively, ask for their view, and stay open to being wrong.',
    steps: [
      'Share your facts: the least controversial, observable data.',
      'Tell your story: what you are starting to conclude.',
      'Ask for their path: "How do you see it?"',
      'Talk tentatively: "I am wondering if…", not "Clearly…".',
      'Encourage testing: invite them to disagree.',
    ],
    whyItWorks:
      'Leading with facts keeps the conversation safe. Offering your interpretation tentatively makes room for theirs, so you get the full picture.',
    weakExample: 'You clearly do not care about the audit timeline. Your team has ignored every PBC request I have sent.',
    goodExample:
      'I sent the PBC list three weeks ago and twelve of the forty items are back. I am starting to wonder whether the timeline does not work for your team, or whether something else is going on. How do you see it? I may be missing something.',
    contrast: 'The weak version opens with a conclusion about motives. The strong one opens with a number, offers a tentative story, and asks.',
    pitfalls: ['Leading with your story instead of the facts.', 'Being so tentative the message turns to mush.', 'Asking for their view and not listening.'],
    rubric: '5 = facts first, a tentative story, a genuine question, open to disagreement. 3 = facts and a question, but the story stated as certain. 1 = an accusation.',
    recallPoints: ['Share facts', 'Tell your story tentatively', 'Ask for their path', 'Talk tentatively', 'Encourage testing'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'direct-report-feedback', 'audit-finding'],
  },
  {
    id: 'nvc',
    category: 'difficult',
    name: 'NVC: Observation, Feeling, Need, Request',
    goal: 'Raise an issue with an observation, your feeling, the underlying need and a clear request.',
    steps: [
      'Observation: what happened, without evaluation.',
      'Feeling: one honest feeling word.',
      'Need: what matters to you.',
      'Request: a specific, doable ask, not a demand.',
    ],
    whyItWorks: 'It separates facts from blame and ends with something concrete the other person can say yes to.',
    weakExample: 'You keep scheduling meetings over my close week. It is really inconsiderate.',
    goodExample:
      'Three of the last four steering meetings landed in the first week of the month. I get anxious about that, because I need those days protected to get the close right. Would you be willing to move the steering meeting to the second Tuesday?',
    contrast: '"Inconsiderate" is a judgment. The strong version observes, owns the feeling, names the need, and makes a request they can agree to.',
    pitfalls: ['Feelings that are really judgments, like "I feel ignored".', 'A vague request, like "be more considerate".', 'A demand disguised as a request.'],
    rubric: '5 = all four parts, an observation free of evaluation, a specific request. 3 = a vague request, or a feeling that is really a judgment. 1 = a complaint.',
    recallPoints: ['Observation, no evaluation', 'Feeling', 'Need', 'A specific request'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'direct-report-feedback'],
  },

  // ── Persuasion ───────────────────────────────────────────────────────────────────────────
  {
    id: 'audience-first',
    category: 'persuasion',
    name: 'Audience-first framing',
    goal: 'Frame your point around what this listener cares about, not what you care about.',
    steps: [
      'Ask yourself: what does this person worry about, or get measured on?',
      'Open with their priority.',
      'Connect your proposal to it in one sentence.',
      'Use their vocabulary, not yours.',
    ],
    whyItWorks:
      'The same proposal lands differently with a CFO, a COO and a sales VP. Translating it into their priorities shows respect and wins support.',
    weakExample:
      'To the VP of Sales: we need to tighten revenue recognition controls under ASC 606 because our control environment has gaps in contract review.',
    goodExample:
      'To the VP of Sales: you want deals booked fast and commissions paid without clawbacks. A two-day contract review up front means we stop reversing revenue after quarter-end, which is exactly what triggered last quarter\'s clawbacks.',
    contrast: 'Same control. The weak version is accountant language about our risk; the strong one is about their deals and their commissions.',
    pitfalls: ['Leading with your technical framework.', 'Assuming everyone cares about compliance for its own sake.'],
    rubric: "5 = opens with the listener's priority in their language, with a clear link to the proposal. 3 = their priority mentioned late. 1 = all about the speaker.",
    recallPoints: ['What does this person worry about?', 'Open with their priority', 'Link your proposal to it', 'Their words, not yours'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'client-discovery', 'exec-update'],
  },
  {
    id: 'objections',
    category: 'persuasion',
    name: 'Anticipate objections',
    goal: 'Raise the strongest objection yourself and answer it before they do.',
    steps: [
      'Make your recommendation.',
      'Name the most likely objection: "You might be thinking…".',
      'Answer it with evidence.',
      'Restate the recommendation.',
    ],
    whyItWorks: 'Naming the objection first shows you have done the thinking and takes the sting out of it. Unaddressed objections fester.',
    weakExample: 'We should outsource payroll. It will save money. It is a good idea.',
    goodExample:
      'I recommend we outsource payroll. You might be thinking we would lose control over a sensitive process. Fair concern. The provider gives us a SOC 1 report, approvals stay in-house, and we save one hundred eighty thousand dollars a year. So I would like approval to issue the RFP.',
    contrast: 'The weak version leaves the obvious objection hanging. The strong one surfaces it, answers it with evidence, and comes back to the ask.',
    pitfalls: ['Picking a weak objection to knock down.', 'Getting defensive.', 'Forgetting to come back to the ask.'],
    rubric: '5 = recommendation, the strongest objection named, a credible answer, the ask restated. 3 = an objection named but weakly answered. 1 = none.',
    recallPoints: ['Recommend', '"You might be thinking…"', 'Answer with evidence', 'Restate the ask'],
    timeLimitSec: 60,
    drill: 'scenario',
    scenarioTypes: ['stakeholder-pushback', 'audit-finding', 'exec-update', 'budget-variance'],
  },
  {
    id: 'monroe',
    category: 'persuasion',
    name: "Monroe's Motivated Sequence",
    goal: 'Persuade in five steps: attention, need, satisfaction, visualization, action.',
    steps: [
      'Attention: a hook, such as a striking number or question.',
      'Need: the problem, and why it matters now.',
      'Satisfaction: your solution.',
      'Visualization: what the future looks like with it, or without it.',
      'Action: the specific next step you want.',
    ],
    whyItWorks: 'It follows how people decide: notice, care, see a fix, imagine it, act. It is built for proposals that need a yes.',
    weakExample: 'I would like to propose we invest in a continuous controls monitoring tool. It costs ninety thousand dollars. It is good. Can we buy it?',
    goodExample:
      'Last year we found a duplicate vendor payment of two hundred forty thousand dollars, eight months after it went out. Our controls run quarterly, so anything that slips through sits for months. A monitoring tool checks every payment daily. Picture next year\'s audit: exceptions flagged within a day and fixed before close. I am asking for ninety thousand dollars in next year\'s budget, with a decision at the November committee.',
    contrast: 'The weak version jumps straight to the ask. The strong one earns attention with a real loss, builds the need, and lets the listener picture the result before asking.',
    pitfalls: ['A hook that is not relevant.', 'Skipping the visualization.', 'A vague action.'],
    rubric: '5 = all five steps in order, a concrete hook, a specific ask. 3 = three or four steps. 1 = the ask only.',
    recallPoints: ['Attention', 'Need', 'Satisfaction', 'Visualization', 'Action'],
    timeLimitSec: 90,
    drill: 'scenario',
    scenarioTypes: ['exec-update', 'client-discovery', 'budget-variance'],
  },

  // ── Executive translation ────────────────────────────────────────────────────────────────
  {
    id: 'exec-translation',
    category: 'executive',
    name: 'Executive translation',
    goal: 'Explain a financial result as what it means for the decision in front of the executive, in under 45 seconds.',
    steps: [
      'The number, once, rounded.',
      'What it means: the business driver, in plain words.',
      'The decision it raises.',
      'Your recommendation.',
    ],
    whyItWorks: 'Executives do not need the accounting; they need the implication. Turning numbers into decisions is the core finance-leader skill.',
    weakExample:
      'Gross margin declined two hundred ten basis points year over year, driven by unfavourable purchase price variance of one point eight million and an inventory reserve true-up on slow-moving SKUs under our E and O policy.',
    goodExample:
      'Margin fell about two points, which is one point eight million, almost all from steel prices. Our contracts do not let us pass that on until July. So the decision is whether to absorb it or reopen pricing with our top five customers. I would reopen with two of them now.',
    contrast: 'The weak version is accurate and unusable. The strong one rounds the number, names the driver and frames a decision.',
    pitfalls: ['Leading with accounting terms.', 'Too many numbers.', 'Explaining what happened without saying what to do.'],
    rubric: '5 = one rounded number, a plain-language driver, the decision framed, a recommendation, under 45 seconds. 3 = clear, but no decision. 1 = accounting jargon.',
    recallPoints: ['The number, rounded', 'What it means, in plain words', 'The decision it raises', 'Your recommendation'],
    timeLimitSec: 45,
    drill: 'scenario',
    scenarioTypes: ['budget-variance', 'exec-update', 'audit-finding'],
  },

  // ── Impromptu ────────────────────────────────────────────────────────────────────────────
  {
    id: 'impromptu',
    category: 'impromptu',
    name: 'Impromptu: think five seconds, answer in sixty',
    goal: 'When asked a question cold, pick a structure in five seconds and answer clearly in sixty.',
    steps: [
      'Pause and pick a structure: answer first, PREP, or past-present-future.',
      'Give your answer in the first sentence.',
      'Support it with one reason and one example.',
      'Close by restating. Do not trail off.',
    ],
    whyItWorks:
      'You cannot script a hallway question from the CEO, but you can have a structure ready. A five-second pause looks thoughtful, not unprepared.',
    weakExample:
      'Oh, wow, that is a great question. Um, I guess there are a lot of ways to look at it. I mean, it depends, right? There is the cost side, and, um, there is the people side…',
    goodExample:
      'My answer: the biggest risk to our plan is collections, not sales. Customers are paying eleven days slower than last year, and that is four million dollars of cash tied up. So my priority this quarter is getting our top twenty accounts back on terms.',
    contrast: 'The weak version thinks out loud. The strong one takes a silent beat, then delivers an answer, a reason, an example and a close.',
    pitfalls: ['"Great question" as filler.', 'Thinking out loud.', 'No ending.'],
    rubric: '5 = answer in the first sentence, one reason, one example, a clean close inside sixty seconds. 3 = a structure that emerges late. 1 = rambling.',
    recallPoints: ['Pause and pick a structure', 'Answer first', 'One reason, one example', 'Close cleanly'],
    timeLimitSec: 60,
    drill: 'impromptu',
  },
];

/**
 * Teaching order for new skills: starts with the highest-leverage habits and alternates
 * categories so consecutive lessons don't feel repetitive.
 */
export const CURRICULUM_ORDER: readonly string[] = [
  'bluf',
  'pause-not-filler',
  'what-so-what-now-what',
  'cut-hedges',
  'exec-translation',
  'prep',
  'pace',
  'star',
  'labeling',
  'one-idea',
  'scqa',
  'sbi',
  'rule-of-three',
  'abt',
  'paraphrase',
  'audience-first',
  'downward-inflection',
  'mirroring',
  'objections',
  'sixty-seconds',
  'problem-solution-benefit',
  'state',
  'impromptu',
  'vocal-variety',
  'nvc',
  'monroe',
];

export const CATEGORY_LABELS: Record<SkillCategory, string> = {
  structure: 'Structure',
  concision: 'Concision',
  delivery: 'Delivery',
  storytelling: 'Storytelling',
  listening: 'Listening',
  empathy: 'Tactical empathy',
  difficult: 'Difficult conversations',
  persuasion: 'Persuasion',
  executive: 'Executive translation',
  impromptu: 'Impromptu speaking',
};

const BY_ID = new Map(SKILLS.map((s) => [s.id, s]));

export function getSkill(id: string): Skill | undefined {
  return BY_ID.get(id);
}
