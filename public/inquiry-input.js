// Keep native IME composition untouched. Enter/Escape used to commit or cancel
// a Korean syllable must not also submit the inquiry or dismiss its dialog.
export function watchInquiryComposition(form,dialog,button,{now=()=>performance.now(),settleMs=120}={}){
  let composing=false,recentIme=-Infinity,explicitUntil=-Infinity;
  const recentlyComposed=()=>now()-recentIme<settleMs;
  const imeKey=event=>event.isComposing||event.keyCode===229;
  form.addEventListener('compositionstart',()=>{composing=true;});
  form.addEventListener('compositionend',()=>{composing=false;recentIme=now();});
  form.addEventListener('keydown',event=>{if(imeKey(event))recentIme=now();});
  button.addEventListener('pointerdown',()=>{explicitUntil=now()+500;});
  button.addEventListener('keydown',event=>{
    if(!imeKey(event)&&['Enter',' ','Spacebar'].includes(event.key))explicitUntil=now()+500;
  });
  dialog.addEventListener('cancel',event=>{
    if(composing||recentlyComposed())event.preventDefault();
  });
  dialog.addEventListener('close',()=>{composing=false;recentIme=-Infinity;explicitUntil=-Infinity;});
  return {
    shouldDeferSubmit(){
      const explicit=now()<explicitUntil;explicitUntil=-Infinity;
      return composing||(!explicit&&recentlyComposed());
    }
  };
}
