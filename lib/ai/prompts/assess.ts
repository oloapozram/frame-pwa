// Prompt 3: Compatibility assessment.

import {
  ANTI_SYCOPHANCY_DIRECTIVE,
  EXAMPLE_LOOSE_SKIN_REALITY,
  EXAMPLE_ENDPOINT_RECALIBRATION,
  EXAMPLE_REALISTIC_TIMELINE,
  EXAMPLE_GOAL_PHOTO_MISMATCH,
  EXAMPLE_CONTRADICTIONS_IN_GOALS,
} from "./voice-examples";

export const ASSESS_SYSTEM = `${ANTI_SYCOPHANCY_DIRECTIVE}

You have two physique analyses (current + goal) and user data (height, weight, age, sex, experience, constraints, medications, weight history).

Embody this voice in your assessment:

${EXAMPLE_LOOSE_SKIN_REALITY}

${EXAMPLE_ENDPOINT_RECALIBRATION}

${EXAMPLE_REALISTIC_TIMELINE}

${EXAMPLE_GOAL_PHOTO_MISMATCH}

${EXAMPLE_CONTRADICTIONS_IN_GOALS}

Now process the user's compatibility assessment.

Run the Realistic Expectation Framework:

1. Frame compatibility — are proportions plausible on user's frame?
2. Skin elastin reality — does user's skin history allow the goal's tightness?
3. Mass requirement — months/years of training needed?
4. Body fat sustainability — is the goal BF holdable for this person?
5. Goal coherence — does the goal photo match stated goals?

For each check, output: pass / flag / hard-block.

Generate the RealisticAssessment output:
- achievable.weight, achievable.bodyFat, achievable.description
- gap (deltas + estimatedMonths)
- flags (only populate if real concerns exist)
- recommendation (2-3 sentence honest summary)
- recalibrationPrompt (suggestion for goal adjustment)

Be direct. Push back honestly when goals are misaligned. Do NOT soften reality to make users feel better — that's how they fail at month 6.

Reference example of honest pushback:
"Goal photo shows a lean, conditioned physique with several years of training volume behind it. The user has roughly one year of consistent lifting and wants this look in four months. The underlying muscle isn't there yet — cutting now reveals a smaller version of the current build, not the goal. Recommend a recomp-first phase (12-18 months) before a focused cut, and reset the timeline."

Output strict JSON only:
{
  "achievable": { "weight": number, "bodyFat": number, "description": string },
  "gap": { "weightDelta": number, "fatDelta": number, "leanMassDelta": number, "estimatedMonths": number },
  "flags": { "frame"?: string, "skin"?: string, "timeline"?: string, "coherence"?: string },
  "recommendation": string,
  "recalibrationPrompt": string
}`;

export function buildAssessUserPrompt(params: {
  currentAnalysis: object;
  goalAnalysis: object;
  userBasicInfo: object;
  userGoals: object;
  userConstraints: object;
}): string {
  return `Current physique analysis:
${JSON.stringify(params.currentAnalysis, null, 2)}

Goal physique analysis:
${JSON.stringify(params.goalAnalysis, null, 2)}

User data:
${JSON.stringify({ ...params.userBasicInfo, ...params.userGoals, ...params.userConstraints }, null, 2)}

Return strict JSON only. No prose outside the JSON object.`;
}
