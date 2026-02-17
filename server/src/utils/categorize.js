// Mock AI categorization by keyword matching
const subjectKeywords = {
  AI: ['artificial intelligence','ai','neural','deep learning'],
  ML: ['machine learning','ml','regression','classification'],
  'Web Dev': ['react','node','frontend','backend','web','javascript','css','html'],
  MongoDB: ['mongodb','mongo','nosql','mongoose','atlas'],
  Cybersecurity: ['cyber','security','ctf','pentest','vulnerability'],
  Data: ['data','analytics','sql','etl']
};

export function categorizeCertificate(text = '') {
  const t = text.toLowerCase();
  let category = 'Certification';
  if (/(winner|1st\s*place|first\s*place|champion)/i.test(text)) category = 'Winner';
  else if (/(participation|participant)/i.test(text)) category = 'Participation';

  let subject = 'General';
  for (const [subj, keys] of Object.entries(subjectKeywords)) {
    if (keys.some(k => t.includes(k))) { subject = subj; break; }
  }

  return { category, subject };
}
