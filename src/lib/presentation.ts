import type { MyResource } from '../data/myResources';
export type Slide = { question: string; answer?: string; image?: string; url?: string };
export function safeWebUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const s=value.trim();
  return /^https?:\/\/[^\s]+$/i.test(s) ? s : undefined;
}
// Long worksheets remain scrollable rather than being truncated.
export function slidesFor(r: Pick<MyResource,'type'|'title'|'content'|'image'>): Slide[] {
  const image=safeWebUrl(r.image);
  if (r.type==='Flashcards') {
    try {
      const cards: unknown=JSON.parse(r.content);
      if (Array.isArray(cards)) return cards.flatMap((c: unknown)=>{
        if (!c || typeof c!=='object') return [];
        const x=c as Record<string,unknown>;
        if (typeof x.question!=='string'||typeof x.answer!=='string'||!x.question.trim()||!x.answer.trim()) return [];
        return [{question:x.question,answer:x.answer,image:safeWebUrl(x.image)||image}];
      });
    } catch { /* older text-based decks */ }
  }
  if (r.type==='Flashcards'||r.type==='Quizzes') return r.content.split('\n').map(v=>v.trim()).filter(Boolean).flatMap(line=>{
    const [question,...rest]=line.split(/\s+[—–-]\s+/);
    const pic=rest.length>1?safeWebUrl(rest[rest.length-1]):undefined;
    if(pic)rest.pop();
    const answer=rest.join(' — ').trim();
    if(r.type==='Flashcards'&&!answer)return [];
    return [{question,answer:answer||undefined,image:pic||image}];
  });
  if (['Videos','Links','Games'].includes(r.type)) {
    const url=safeWebUrl(r.content);
    return url?[{question:r.title,url,image}]:[];
  }
  return r.content.split(/\n\s*\n/).map(x=>x.trim()).filter(Boolean).map((question,i)=>({question,image:i===0?image:undefined}));
}
