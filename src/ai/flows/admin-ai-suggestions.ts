'use server';

/**
 * @fileOverview An AI agent that provides response suggestions for admin users.
 *
 * - getAdminAISuggestions - A function that generates AI-powered response suggestions for user queries.
 * - AdminAISuggestionsInput - The input type for the getAdminAISuggestions function.
 * - AdminAISuggestionsOutput - The return type for the getAdminAISuggestions function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const AdminAISuggestionsInputSchema = z.object({
  query: z.string().describe('The user query to generate response suggestions for.'),
});
export type AdminAISuggestionsInput = z.infer<typeof AdminAISuggestionsInputSchema>;

const AdminAISuggestionsOutputSchema = z.object({
  suggestions: z.array(z.string()).describe('An array of AI-powered response suggestions.'),
});
export type AdminAISuggestionsOutput = z.infer<typeof AdminAISuggestionsOutputSchema>;

export async function getAdminAISuggestions(input: AdminAISuggestionsInput): Promise<AdminAISuggestionsOutput> {
  return adminAISuggestionsFlow(input);
}

const prompt = ai.definePrompt({
  name: 'adminAISuggestionsPrompt',
  input: {schema: AdminAISuggestionsInputSchema},
  output: {schema: AdminAISuggestionsOutputSchema},
  prompt: `You are an AI assistant that helps admins respond to user queries.

  Generate three response suggestions for the following user query:

  {{query}}

  The response suggestions should be concise and helpful.
  Return the suggestions as a JSON array of strings.`,
});

const adminAISuggestionsFlow = ai.defineFlow(
  {
    name: 'adminAISuggestionsFlow',
    inputSchema: AdminAISuggestionsInputSchema,
    outputSchema: AdminAISuggestionsOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
