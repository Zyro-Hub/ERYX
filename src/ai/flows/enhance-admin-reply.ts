'use server';

/**
 * @fileOverview An AI agent that enhances admin replies for grammar and professionalism.
 *
 * - enhanceAdminReply - A function that takes a draft reply and returns an enhanced version.
 * - EnhanceAdminReplyInput - The input type for the enhanceAdminReply function.
 * - EnhanceAdminReplyOutput - The return type for the enhanceAdminReply function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const EnhanceAdminReplyInputSchema = z.object({
  draft: z.string().describe('The admin\'s draft reply to be enhanced.'),
});
export type EnhanceAdminReplyInput = z.infer<typeof EnhanceAdminReplyInputSchema>;

const EnhanceAdminReplyOutputSchema = z.object({
  enhancedReply: z.string().describe('The AI-enhanced, professional reply.'),
});
export type EnhanceAdminReplyOutput = z.infer<typeof EnhanceAdminReplyOutputSchema>;

export async function enhanceAdminReply(input: EnhanceAdminReplyInput): Promise<EnhanceAdminReplyOutput> {
  return enhanceAdminReplyFlow(input);
}

const prompt = ai.definePrompt({
  name: 'enhanceAdminReplyPrompt',
  input: {schema: EnhanceAdminReplyInputSchema},
  output: {schema: EnhanceAdminReplyOutputSchema},
  prompt: `You are an AI assistant for a support operator named "Eryx".
  
  Your task is to take a draft reply written by the operator and enhance it.
  
  The enhanced reply should be:
  - Grammatically correct.
  - Professional and clear in tone.
  - Concise and easy for a user to understand.
  - Aligned with the persona of an efficient and helpful operator.

  Do not add any greetings or sign-offs unless they are already in the draft. Focus only on improving the provided text.

  Draft to enhance:
  "{{draft}}"
  
  Return ONLY the enhanced text as a JSON object with the key "enhancedReply".`,
});

const enhanceAdminReplyFlow = ai.defineFlow(
  {
    name: 'enhanceAdminReplyFlow',
    inputSchema: EnhanceAdminReplyInputSchema,
    outputSchema: EnhanceAdminReplyOutputSchema,
  },
  async input => {
    if (!input.draft) {
      return { enhancedReply: '' };
    }
    const {output} = await prompt(input);
    return output!;
  }
);
