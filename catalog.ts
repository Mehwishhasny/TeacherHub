export const subjects=['English','Mathematics','Science','General Knowledge','Islamic Studies','Art & Crafts','Entertainment'] as const;
// Local age bands, not a formal equivalence between international school systems.
export const levels=['Nursery / Pre-KG','Reception / KG','Year 1 (5–6)','Year 2 (6–7)','Year 3 (7–8)','Year 4 (8–9)','Year 5 (9–10)','Year 6 (10–11)'] as const;
export const types=['All Resources','Worksheets','E-Books','Videos','Games','Online Activities','Flashcards','Lesson Plans','Activity Sheets','Quizzes','Stories & Rhymes'] as const;
export function ageMatch(label:string,band:string){ if(band==='All ages')return true;const nums=label.match(/\d+/g)?.map(Number);if(!nums?.length)return false;const range=band.match(/\d+/g)?.map(Number);return !!range?.length && nums[0]<=range[range.length-1] && nums[nums.length-1]>=range[0]; }
