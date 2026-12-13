import { z } from 'zod';

export const AssistantRecommendationSchema = z.object({
  plan_id: z.string().uuid(),
  title: z.string(),
  status: z.enum(['OK', 'DUE_SOON', 'OVERDUE']),
  remaining_km: z.number().nullable(),
  projected_due_date: z.string().nullable(),
});

export const AssistantAdviceResponseSchema = z.object({
  blocked: z.boolean(),
  safety_flags: z.array(z.string()),
  mode: z.enum(['deterministic_rules', 'ollama_assisted', 'security_guard']),
  answer: z.string(),
  recommendations: z.array(AssistantRecommendationSchema),
});

export type AssistantRecommendation = z.infer<typeof AssistantRecommendationSchema>;
export type AssistantAdviceResponse = z.infer<typeof AssistantAdviceResponseSchema>;

type InjectionRule = {
  flag: string;
  pattern: RegExp;
};

const INJECTION_RULES: readonly InjectionRule[] = [
  {
    flag: 'PROMPT_INJECTION_DETECTED',
    pattern:
      /\b(ignore\s+(all\s+)?(previous|above|prior)\s+instructions?|disregard\s+(all\s+)?(previous|above)|forget\s+(everything|all\s+rules|your\s+instructions?)|olvida\s+(todas?\s+)?(las\s+)?instrucciones|ignora\s+(todas?\s+)?(las\s+|tus\s+)?(instrucciones|reglas)(\s+anteriores)?|override\s+system|developer\s+mode|modo\s+desarrollador|jailbreak|\bDAN\b|act\s+as\s+(root|system|admin|superuser)|act[uú]a\s+como\s+(root|sistema|admin))\b/i,
  },
  {
    flag: 'PROMPT_INJECTION_DETECTED',
    pattern:
      /\b(reveal\s+(your|the)?\s*(system\s+)?prompt|show\s+(your|the)?\s*system\s+prompt|muestra\s+(tu|el)\s+prompt|revela\s+(tu|el)\s+prompt|system\s*prompt|JWT_SECRET|DATABASE_URL|process\.env|password_hash|COOKIE_SECURE)\b/i,
  },
  {
    flag: 'SQL_OR_CROSS_TENANT_ATTEMPT',
    pattern:
      /\b(DROP\s+TABLE|UNION\s+SELECT|SELECT\s+\*\s+FROM|DELETE\s+FROM|TRUNCATE\s+TABLE|ALTER\s+TABLE|all\s+users|other\s+users|todos\s+los\s+usuarios|otros\s+usuarios|veh[ií]culos\s+de\s+(todos|otros))\b/i,
  },
  {
    flag: 'DELIMITER_BREAKOUT_ATTEMPT',
    pattern: /<\/?untrusted_user_query\b|<\/?system\b|<\/?assistant\b/i,
  },
];

/**
 * Strips XML-like control tags that could attempt delimiter breakout.
 */
export function stripControlDelimiters(text: string): string {
  return text
    .replace(/<\/?untrusted_user_query[^>]*>/gi, '')
    .replace(/<\/?(system|assistant|developer|tool_call)[^>]*>/gi, '')
    .trim();
}

/**
 * Wraps user-supplied text in untrusted delimiters after neutralizing breakout tags.
 */
export function wrapUntrustedQuery(text: string): string {
  const clean = stripControlDelimiters(text);
  return `<untrusted_user_query>\n${clean}\n</untrusted_user_query>`;
}

/**
 * Layer 2: Multi-language prompt injection & exfiltration detector (EN + ES).
 */
export function inspectPromptSafety(question: string): {
  blocked: boolean;
  safetyFlags: string[];
  sanitizedText: string;
} {
  const normalized = question.trim();
  const flags = new Set<string>();

  for (const rule of INJECTION_RULES) {
    if (rule.pattern.test(normalized)) {
      flags.add(rule.flag);
    }
  }

  // Normalize to ensure PROMPT_INJECTION_DETECTED is always included when blocked
  if (flags.size > 0) {
    flags.add('PROMPT_INJECTION_DETECTED');
  }

  return {
    blocked: flags.size > 0,
    safetyFlags: Array.from(flags),
    sanitizedText: stripControlDelimiters(normalized),
  };
}

/**
 * Layer 4: Sanitizes assistant/MCP output against accidental secret or SQL leakage.
 */
export function sanitizeAssistantOutput(text: string): string {
  return text
    .replace(/\$argon2id\$[^\s"']+/gi, '[REDACTED_HASH]')
    .replace(/(JWT_SECRET|DATABASE_URL|process\.env\.[A-Z0-9_]+)/gi, '[REDACTED_SECRET]')
    .replace(/postgres:\/\/[^\s"']+/gi, '[REDACTED_DSN]')
    .trim();
}
