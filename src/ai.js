import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { promptVersion } from './prompts.js';
const score=z.number().min(0).max(10);
const evaluation=z.object({technical:score,conceptual:score,clarity:score,completeness:score,strengths:z.array(z.string()),improvements:z.array(z.string()),missingConcepts:z.array(z.string()),sampleAnswer:z.string().min(1),feedback:z.string().min(1)});
const question=z.object({question:z.string().min(10)});
const report=z.object({strengths:z.array(z.string()),weaknesses:z.array(z.string()),topics:z.array(z.string()),recommendations:z.array(z.string()),summary:z.string().min(1)});
export class AIError extends Error { constructor(message,status=502){super(message);this.status=status;} }
export async function generateJSON(prompt,schema){
 if(!process.env.GEMINI_API_KEY || process.env.GEMINI_API_KEY==='your-gemini-api-key') throw new AIError('Gemini is not configured. Add GEMINI_API_KEY to the server environment.',503);
 try {
  const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
  const response=await ai.models.generateContent({model:process.env.GEMINI_MODEL||'gemini-2.5-flash',contents:prompt,config:{responseMimeType:'application/json',temperature:0.5}});
  let parsed; try { parsed=JSON.parse(response.text); } catch { throw new AIError('The AI returned an invalid response. Please try again.'); }
  const result=schema.safeParse(parsed); if(!result.success) throw new AIError('The AI response was incomplete or invalid. Please try again.'); return result.data;
 } catch(error){ if(error instanceof AIError) throw error; if(error.status===429 || error.code===429) throw new AIError('The AI service is busy or rate limited. Please try again shortly.',429); console.error('Gemini request failed:',error.message); throw new AIError('The AI service could not complete this request. Please try again.',502); }
}
export async function generateQuestion(interview,version=3){const history=interview.questions.map(q=>({question:q.question,answer:q.answer,evaluation:q.evaluation}));const result=await generateJSON(promptVersion(version,{role:interview.role,difficulty:interview.difficulty,history}),question);if(history.some(h=>h.question.trim().toLowerCase()===result.question.trim().toLowerCase())) throw new AIError('The AI repeated a question. Please try again.');return result.question;}
export async function evaluateAnswer(interview,q,answer){const result=await generateJSON(`Evaluate this student's interview answer fairly and rigorously. Role: ${interview.role}; difficulty: ${interview.difficulty}. Question: ${JSON.stringify(q)}. Answer: ${JSON.stringify(answer)}. Score each criterion from 0 to 10. Short, incorrect, or incomplete answers must not receive unearned high scores. Return JSON only: {"technical":number,"conceptual":number,"clarity":number,"completeness":number,"strengths":[string],"improvements":[string],"missingConcepts":[string],"sampleAnswer":string,"feedback":string}.`,evaluation);return {...result,overall:Math.round((result.technical+result.conceptual+result.clarity+result.completeness)*2.5)/10};}
export async function generateReport(interview){return generateJSON(`Write a concise personalized final interview report based only on this evidence: ${JSON.stringify({role:interview.role,difficulty:interview.difficulty,questions:interview.questions})}. Return JSON only: {"strengths":[string],"weaknesses":[string],"topics":[string],"recommendations":[string],"summary":string}.`,report);}
export async function testPrompt(version,config){const prompt=promptVersion(version,config);const response=await generateJSON(`${prompt}\nReturn JSON only with a question field.`,question);return {prompt,response};}
