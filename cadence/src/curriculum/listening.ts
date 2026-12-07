import type { ListeningPassage } from './types';

/**
 * Listening drill passages: the coach reads one aloud (60–90 seconds), then you paraphrase it and
 * name the speaker's core need. Each is written so the stated complaint and the real need differ.
 */
export const PASSAGES: readonly ListeningPassage[] = [
  {
    id: 'listen-commissions',
    speaker: 'Dana, Director of Sales Operations',
    text:
      "Look, I'll be honest, I'm at the end of my rope with the commission process. Since we moved to the new system in July, my team has spent the first week of every month reconciling commission statements by hand, because the numbers from finance don't match what's in the CRM. Last month we found errors on six statements. Six. And every time there's an error, the rep calls me, not you, and I'm the one who looks bad. I've got two people who were hired to analyze the pipeline, and instead they're doing reconciliations. I'm not saying finance isn't trying. I know your team is stretched too. But reps are starting to talk, and two of my top performers have already asked whether their pay is right. I need this fixed before the year-end statements go out, because if those are wrong, it's going to be a disaster for morale.",
    keyFacts: [
      'Commission statements have not matched the CRM since the July system change',
      'Her team spends the first week of every month reconciling by hand',
      'Six errors last month; top reps are questioning their pay',
      'The deadline is the year-end statements',
    ],
    coreNeed:
      'Accurate commission statements before year-end, so her reps trust their pay and her analysts can get back to pipeline work.',
  },
  {
    id: 'listen-cycle-counts',
    speaker: 'Luis, plant controller',
    text:
      "I wanted to flag something before it becomes a bigger issue. Corporate has asked us to move to monthly cycle counts starting in January, and, fine, I understand why. But I've got one inventory analyst, and she's already covering two plants since Mark retired. Monthly counts at both sites means she'd be counting basically every week. Meanwhile, scrap reporting still isn't automated, so half of our variances are just scrap that nobody recorded. I'm not trying to push back on the control. I actually want better counts. I'm the one who gets yelled at when the year-end number is off. What I'm worried about is that we'll do a lot of counting, find the same variances, and never fix the reason they happen. If we could get the scrap reporting fixed first, I think the counts would actually mean something.",
    keyFacts: [
      'Monthly cycle counts start in January',
      'One analyst covers two plants',
      'Half the variances come from unrecorded scrap',
      'He supports the control itself',
    ],
    coreNeed:
      'Fix the root cause, scrap reporting, and resource the counts realistically, so the extra counting improves accuracy instead of just adding work.',
  },
  {
    id: 'listen-ipo-founder',
    speaker: 'Rachel, founder and CEO of a software company',
    text:
      "Here's where I am. The board brought in two new directors last quarter, both from public companies, and suddenly every meeting is about being IPO-ready. I founded this company. I know the product and the customers inside out. Finance, honestly, I've always left to our controller, and she's great, but she's never been through an IPO either. Our auditors are a regional firm. The board is hinting we need a Big Four firm, a new CFO, new systems, all of it, and nobody can tell me what order to do it in or what it really costs. I don't want to spend two million dollars getting ready for an IPO that might not happen for three years. But I also don't want to be the founder who gets pushed aside because she didn't take it seriously.",
    keyFacts: [
      'New public-company directors are pushing IPO readiness',
      'Her controller and auditors have no IPO experience',
      'Nobody has given her a sequence or a cost',
      'She fears overspending, and fears losing the board\'s confidence',
    ],
    coreNeed:
      "A clear, staged and affordable readiness roadmap that she controls, so she keeps the board's confidence without overspending.",
  },
  {
    id: 'listen-career-growth',
    speaker: 'Jordan, senior accountant on your team',
    text:
      "Do you have a few minutes? I've been thinking about my career, and I'm not sure where I'm heading. I've done fixed assets and lease accounting for almost three years now. I'm good at it, I know that, and I don't mind it. But I watch the FP&A team presenting to the business and building models, and I think, that's what I want to be doing. I'm just not sure how to get there from here. I don't want to seem ungrateful, and I don't want to leave the company. I like the team. But I'm thirty-one, and I feel like if I don't make a move soon, I'll be the lease person forever. I guess I'm asking whether there's a path for me here, or whether I should be looking outside.",
    keyFacts: [
      'Three years in fixed assets and leases',
      'Wants FP&A-style work: modeling and presenting',
      'Does not want to leave the company',
      'Feels time pressure',
    ],
    coreNeed: 'A credible path into FP&A-type work inside the company, so they can grow without leaving.',
  },
  {
    id: 'listen-access-reviews',
    speaker: 'Kevin, IT director',
    text:
      "Every quarter, finance sends me the same spreadsheet of five hundred users and asks me to confirm their access. My team spends two full days on it. Half the time the business owners don't respond, so we chase them, and then the auditors still find exceptions. Then I get an email saying IT failed a control. I didn't design this control. I just get blamed for it. And now I hear you want to add the billing system to the review, which is another three hundred users. I'm not against controls. I've done SOX before. But this process is broken, and adding more systems to a broken process makes it worse. If we're going to do this, I want us to fix how the review works, with managers owning their own team's access, not my team chasing everyone.",
    keyFacts: [
      'Two days a quarter on a five-hundred-user review',
      'Business owners do not respond; auditors still find exceptions',
      'IT gets blamed for a control it did not design',
      'Billing adds three hundred more users',
    ],
    coreNeed:
      'A redesigned review where managers own their own team\'s access, so IT stops carrying, and being blamed for, a broken process before more systems are added.',
  },
  {
    id: 'listen-board-cash',
    speaker: 'Helen, independent board member',
    text:
      "I read the board pack last night, and the income statement looks fine. Revenue's up, margins are holding. What I'm struggling with is cash. We're profitable on paper, but cash went down four million last quarter, and the explanation in the pack is one line about working capital. At my last company we were profitable right up until we couldn't make payroll, because receivables ballooned and nobody flagged it until it was too late. I'm not saying that's happening here. But I want to understand what's driving it, whether it's temporary, and what management is doing about it. And frankly, I'd like the board pack to show cash more clearly going forward, so I'm not reverse-engineering it the night before the meeting.",
    keyFacts: [
      'Profit looks fine; cash fell four million last quarter',
      'The pack explains it in one line',
      'Her last company ran out of cash while profitable',
      'She wants clearer cash reporting',
    ],
    coreNeed: 'Confidence that the cash decline is understood and managed, plus clearer cash reporting in future board packs.',
  },
  {
    id: 'listen-fpa-actuals',
    speaker: 'Nina, FP&A director and your peer',
    text:
      "Can I be honest about something that's been building? My team can't start the forecast until your team closes, and the close keeps slipping. Last month actuals came on day eight, not day five. That gives my team three days instead of six to build the forecast, and then we present numbers to the CFO that we haven't really checked. Last month she caught an error in the forecast, and it was embarrassing for me. I know the close has its own pressures, and I'm not blaming anyone on your team personally. But I need to know when I'll get the actuals, and I need that date to be reliable. Even a preliminary cut on day five would help, if you can tell me which numbers might still move.",
    keyFacts: [
      'Actuals arrived on day eight instead of day five',
      'Her team had half the time to build the forecast',
      'The CFO caught an error in her forecast',
      'A preliminary day-five cut would help',
    ],
    coreNeed: 'A reliable date for actuals, even preliminary ones on day five, so her team has time to produce a forecast she can stand behind.',
  },
  {
    id: 'listen-pe-reporting',
    speaker: 'Marcus, private equity operating partner',
    text:
      "We bought this company eight months ago. The thesis was simple: fix pricing, consolidate two warehouses, grow EBITDA by a third in three years. Operationally, it's working. Customers are accepting the price increases, and the warehouse move is on track. But every month the reporting package arrives late, the numbers change between drafts, and last month EBITDA moved by six hundred thousand after we'd already shared it with our lenders. I can't run a value creation plan on numbers I don't trust. The CFO is a good person, but he came from a much smaller business and he's drowning. I don't necessarily want to replace him. I want someone who can stabilize the reporting quickly and get him some support, so I can focus on operations.",
    keyFacts: [
      'The operational plan is on track',
      'Reporting is late and changes between drafts',
      'EBITDA moved six hundred thousand after lenders saw it',
      'He would rather support the CFO than replace him',
    ],
    coreNeed: 'Reliable, on-time numbers quickly, ideally by supporting the existing CFO rather than replacing him.',
  },
];
