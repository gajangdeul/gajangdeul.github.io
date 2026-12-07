import {INQUIRY_DELIVERY,buildInquiry,sendInquiry} from './inquiry-delivery.js';
import {watchInquiryComposition} from './inquiry-input.js';

const dialog=document.querySelector('#inquiry-dialog');
const form=document.querySelector('#inquiry-form');
const message=form.elements.message,email=form.elements.email;
const status=document.querySelector('#inquiry-status');
const error=document.querySelector('#inquiry-message-error'),emailError=document.querySelector('#inquiry-email-error');
const context=document.querySelector('#inquiry-context');
const fallback=document.querySelector('#inquiry-copy-fallback'),fallbackText=document.querySelector('#inquiry-copy-text');
const sendButton=document.querySelector('#inquiry-send'),sendLabel=sendButton.querySelector('[data-send-label]');
const copyButton=document.querySelector('#inquiry-copy-button'),copyLabel=copyButton.querySelector('[data-copy-label]');
const emailFallback=document.querySelector('#inquiry-email-fallback');
const composition=watchInquiryComposition(form,dialog,sendButton);
let previousFocus=null,projectContext='',sending=false,sentText='';

for(const link of document.querySelectorAll('[data-inquiry-recipient]')){
  link.textContent=INQUIRY_DELIVERY.recipient;link.href=`mailto:${INQUIRY_DELIVERY.recipient}`;
}
function clearFeedback(){
  if(sending)return;
  status.textContent='';fallback.hidden=true;sendLabel.textContent='보내기';copyLabel.textContent='내용 복사하기';
  sendButton.disabled=false;sentText='';
}
function open(project=''){
  if(dialog.open)return;
  previousFocus=document.activeElement;
  if(!sending){
    const next=typeof project==='string'?project.trim():'';
    if(next!==projectContext){projectContext=next;clearFeedback();}
    context.textContent=projectContext?`참고한 프로젝트 · ${projectContext}`:'';context.hidden=!projectContext;
    if(!sentText)clearFeedback();
  }
  error.hidden=true;emailError.hidden=true;message.removeAttribute('aria-invalid');email.removeAttribute('aria-invalid');
  dialog.showModal();window.dispatchEvent(new CustomEvent('yours012:overlay',{detail:{open:true}}));
  dialog.scrollTop=0;dialog.querySelector('.inquiry-scroll').scrollTop=0;
  const touchMode=matchMedia('(pointer: coarse)').matches||new URLSearchParams(location.search).get('touch')==='1'||document.querySelector('#stage')?.dataset.touchControls==='true';
  (touchMode||sending?document.querySelector('#inquiry-title'):message).focus({preventScroll:true});
}
for(const button of document.querySelectorAll('[data-inquiry-open]'))button.addEventListener('click',event=>{event.preventDefault();open(button.dataset.inquiryOpen);});
document.querySelector('#inquiry-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const r=dialog.getBoundingClientRect();
  if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();
});
dialog.addEventListener('close',()=>{window.dispatchEvent(new CustomEvent('yours012:overlay',{detail:{open:false}}));previousFocus?.focus?.({preventScroll:true});});
function showFallback(inquiry){fallbackText.value=inquiry.text;emailFallback.href=inquiry.mailto;fallback.hidden=false;}

form.addEventListener('submit',async event=>{
  event.preventDefault();if(composition.shouldDeferSubmit()||sending||sentText)return;clearFeedback();
  if(!message.value.trim()||message.value.trim().length>10000){error.hidden=false;message.setAttribute('aria-invalid','true');message.focus();return;}
  error.hidden=true;message.removeAttribute('aria-invalid');
  if(email.value.trim()&&!email.validity.valid){emailError.hidden=false;email.setAttribute('aria-invalid','true');email.focus();return;}
  emailError.hidden=true;email.removeAttribute('aria-invalid');
  const values=new FormData(form);if(String(values.get('website')||''))return;
  let inquiry;
  try{inquiry=buildInquiry(values,projectContext,location.origin+location.pathname);}
  catch{emailError.hidden=false;email.setAttribute('aria-invalid','true');email.focus();return;}
  sending=true;sendButton.disabled=true;sendButton.setAttribute('aria-busy','true');sendLabel.textContent='보내는 중…';status.textContent='문의를 전송하고 있어요.';
  const controls=[...form.querySelectorAll('input,textarea,select')].filter(control=>!control.disabled);
  for(const control of controls)control.disabled=true;
  try{
    const result=await sendInquiry(inquiry.payload);
    if(result.state==='accepted'){
      sentText=inquiry.text;sendLabel.textContent='전송 완료';
      status.textContent=email.value.trim()?'문의가 접수됐어요. 남겨주신 이메일로 답변드릴게요.':'문의가 접수됐어요. 답변이 필요하시면 회신받을 이메일도 함께 남겨주세요.';
    }else{
      showFallback(inquiry);sendLabel.textContent='다시 보내기';
      status.textContent=result.state==='activation'?'문의 수신 설정이 확인 중이에요. 아래 이메일 앱으로 직접 보내실 수 있어요.':result.state==='rejected'?'문의를 보내지 못했어요. 내용은 그대로 남아 있습니다. 다시 시도하거나 이메일로 보내주세요.':'전송 결과를 확인하지 못했어요. 중복 전송을 피하려면 잠시 기다린 뒤 다시 시도하거나 이메일로 보내주세요.';
    }
  }finally{
    sending=false;for(const control of controls)control.disabled=false;
    sendButton.disabled=!!sentText;sendButton.removeAttribute('aria-busy');
  }
});
copyButton.addEventListener('click',async()=>{
  copyButton.disabled=true;
  try{if(!navigator.clipboard?.writeText)throw new Error('clipboard-unavailable');await navigator.clipboard.writeText(fallbackText.value);copyLabel.textContent='복사했어요';}
  catch{copyLabel.textContent='아래 내용을 직접 복사해 주세요';fallbackText.focus();fallbackText.select();}
  finally{copyButton.disabled=false;}
});
message.addEventListener('input',()=>{if(message.value.trim()){error.hidden=true;message.removeAttribute('aria-invalid');}});
email.addEventListener('input',()=>{if(!email.value.trim()||email.validity.valid){emailError.hidden=true;email.removeAttribute('aria-invalid');}});
form.addEventListener('input',clearFeedback);form.addEventListener('change',clearFeedback);
window.addEventListener('message',event=>{if(event.origin===location.origin&&event.data?.type==='yours012:inquiry')open(event.data.project);});
// Keep native modal controls and form keyboard input separate from scene keys.
dialog.addEventListener('keydown',event=>event.stopPropagation());
if(new URLSearchParams(location.search).get('inquiry')==='1')open();
