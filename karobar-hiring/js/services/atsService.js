/**
 * AI ATS & Skill Extraction Service
 *
 * Uses Gemini 3.5 Flash Lite (15 RPM, 250K TPM, 500 RPD) to extract structured
 * skills, experience, strengths, and ATS score from CVs arriving via API.
 * Falls back to local skill & rubric extraction if no API key is configured.
 */
(function (global) {
  'use strict';

  class AtsScoringService {
    constructor(config) {
      this.config = config;
    }

    async scoreCv({ applicantName, roleApplied, cvText, rubric, apiKey }) {
      const activeKey = (apiKey || this.config.geminiApiKey || '').trim();
      const roleMap = this.config.roleRubrics || {};
      const matchedRoleKey = Object.keys(roleMap).find((k) =>
        (roleApplied || '').toLowerCase().includes(k.split(' ')[0].toLowerCase())
      );
      const effectiveRubric = matchedRoleKey
        ? { ...rubric, targetRole: matchedRoleKey, requiredSkills: roleMap[matchedRoleKey] }
        : rubric;

      const modelChain = [
        this.config.defaultGeminiModel || 'gemini-3.5-flash-lite',
        'gemini-3.1-flash-lite',
        'gemma-4-31b-it'
      ];

      if (activeKey) {
        for (const model of modelChain) {
          try {
            return await this._scoreWithGemini({
              applicantName,
              roleApplied,
              cvText,
              rubric: effectiveRubric,
              apiKey: activeKey,
              model
            });
          } catch (err) {
            console.warn(`[AtsScoringService] ${model} failed, trying next model:`, err);
          }
        }
      }

      return this._scoreLocally({ applicantName, roleApplied, cvText, rubric: effectiveRubric });
    }

    async _scoreWithGemini({ applicantName, roleApplied, cvText, rubric, apiKey, model }) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const prompt = [
        'You are an expert HR & ATS AI analyzing a candidate CV for a business.',
        `Target Role: ${rubric.targetRole}`,
        `Required Skills: ${rubric.requiredSkills.join(', ')}`,
        `Passing ATS Score: ${rubric.passingAtsScore}/100`,
        `Applicant Name: ${applicantName}`,
        `Applied Role: ${roleApplied}`,
        'CV Content:',
        cvText.slice(0, 7000),
        '',
        'Extract meaningful information and return ONLY valid JSON with these exact keys:',
        '{',
        '  "atsScore": number (0-100),',
        '  "experienceYears": number,',
        '  "extractedSkills": string[] (all relevant skills found in the CV),',
        '  "matchedSkills": string[] (skills matching required skills),',
        '  "missingSkills": string[] (required skills not found),',
        '  "strengths": string[] (2-3 concise strengths),',
        '  "recommendation": "STRONG_FIT" | "REVIEW" | "LOW_FIT",',
        '  "summary": string (2 concise sentences assessing fit)',
        '}'
      ].join('\n');

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json'
          }
        })
      });

      if (!res.ok) {
        throw new Error(`Gemini HTTP ${res.status}`);
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      const parsed = JSON.parse(rawText);

      const score = Math.max(0, Math.min(100, Math.round(Number(parsed.atsScore) || 0)));
      return {
        atsScore: score,
        experienceYears: Number(parsed.experienceYears) || 0,
        extractedSkills: Array.isArray(parsed.extractedSkills) ? parsed.extractedSkills : [],
        matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
        missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
        strengths: Array.isArray(parsed.strengths) ? parsed.strengths : [],
        recommendation:
          parsed.recommendation ||
          (score >= rubric.passingAtsScore ? 'STRONG_FIT' : score >= 50 ? 'REVIEW' : 'LOW_FIT'),
        summary: parsed.summary || 'Evaluated against company ATS rubric.',
        engine: `Gemini (${model})`
      };
    }

    _scoreLocally({ roleApplied, cvText, rubric }) {
      const normalized = (cvText || '').toLowerCase();
      const skills = rubric.requiredSkills || [];
      const matchedSkills = skills.filter((s) => normalized.includes(s.toLowerCase()));
      const missingSkills = skills.filter((s) => !normalized.includes(s.toLowerCase()));

      const skillRatio = skills.length > 0 ? matchedSkills.length / skills.length : 0.5;
      const expMatch = normalized.match(/(\d+)\s*\+?\s*(year|yr)/i);
      const years = expMatch ? parseInt(expMatch[1], 10) : 0;
      const expBonus = Math.min(20, years * 8);
      const roleBonus = roleApplied && normalized.includes(roleApplied.toLowerCase().split(' ')[0]) ? 10 : 5;

      const atsScore = Math.max(25, Math.min(98, Math.round(skillRatio * 70 + expBonus + roleBonus)));
      const recommendation =
        atsScore >= rubric.passingAtsScore ? 'STRONG_FIT' : atsScore >= 50 ? 'REVIEW' : 'LOW_FIT';

      return {
        atsScore,
        experienceYears: years,
        extractedSkills: matchedSkills,
        matchedSkills,
        missingSkills,
        strengths: matchedSkills.length ? [`Strong in ${matchedSkills.slice(0, 3).join(', ')}`] : ['General background'],
        recommendation,
        summary: `Matched ${matchedSkills.length}/${skills.length} required skills${years ? ` with ${years}+ yrs experience` : ''}. Pending Admin approval.`,
        engine: 'Local ATS Rubric Engine'
      };
    }
  }

  global.KarobarHiring = global.KarobarHiring || {};
  global.KarobarHiring.AtsScoringService = AtsScoringService;
  global.KarobarHiring.atsService = new AtsScoringService(global.KarobarHiring.Config);
})(window);
