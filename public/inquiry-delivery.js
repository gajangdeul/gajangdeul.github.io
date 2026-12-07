// Replace the recipient when the official inbox is ready. Each new inbox
// needs one FormSubmit activation; the public form contains no private key.
const recipient='gajangdeul@gmail.com';
export const INQUIRY_DELIVERY=Object.freeze({
  recipient,
  endpoint:`https://formsubmit.co/ajax/${recipient}`,
  timeoutMs:20000
});

export function buildInquiry(fields,project='',pageURL=''){
  const get=name=>String(fields.get(name)||'').trim();
  const message=get('message'),email=get('email');
  if(!message||message.length>10000)throw new Error('invalid-message');
  if(email&&(email.length>254||/[\r\n]/.test(email)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))throw new Error('invalid-email');
  const type=get('type'),budget=get('budget'),schedule=get('schedule').slice(0,200);
  const lines=['가장들 프로젝트 문의'];
  if(project)lines.push(`참고 프로젝트: ${project}`);
  if(type)lines.push(`가까운 작업: ${type}`);
  if(email)lines.push(`회신 이메일: ${email}`);
  lines.push('',message);
  if(budget)lines.push('',`예산: ${budget}`);
  if(schedule)lines.push(`희망 일정: ${schedule}`);
  const text=lines.join('\n');
  const subject=`[가장들] 프로젝트 문의${type?` · ${type}`:''}`;
  const payload={name:'가장들 홈페이지 프로젝트 문의',message:text,_subject:subject,_template:'table',_url:pageURL,_honey:get('website')};
  if(email){payload.email=email;payload._replyto=email;}
  return {payload,text,subject,mailto:`mailto:${INQUIRY_DELIVERY.recipient}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`};
}

export function classifyInquiryResponse(response,data){
  // HTTP 200 and the string "false" do not confirm delivery.
  if(/activat/i.test(String(data?.message||'')))return {state:'activation'};
  if(response.ok&&(data?.success===true||data?.success==='true'))return {state:'accepted'};
  return {state:'rejected'};
}

export async function sendInquiry(payload,{fetchImpl=fetch,timeoutMs=INQUIRY_DELIVERY.timeoutMs}={}){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
    const response=await fetchImpl(INQUIRY_DELIVERY.endpoint,{
      method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},
      body:JSON.stringify(payload),credentials:'omit',
      referrerPolicy:'strict-origin-when-cross-origin',signal:controller.signal
    });
    let data;
    try{data=await response.json();}catch{return {state:'unknown'};}
    return classifyInquiryResponse(response,data);
  }catch{return {state:'unknown'};}
  finally{clearTimeout(timer);}
}
