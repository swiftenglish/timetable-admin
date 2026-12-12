/* Pages-only authenticated RPC transport. A short-lived session survives reloads of this history entry. */
(()=>{
  const api=String(globalThis.SWIFT_PAGES_API||'');
  const redirect='https://swiftenglish.github.io/timetable-admin/auth.html';
  const sessionKey='swiftTimetableSessionV1';
  const validSession=s=>!!(s&&typeof s.token==='string'&&/^[a-f0-9]{64}$/.test(s.token)&&Number.isFinite(s.expires)&&s.expires>Date.now()+1000);
  // Limit persistence to this navigation entry rather than origin-wide localStorage
  // or sessionStorage: other Swift apps use the same GitHub Pages origin.
  // Restored tokens are still validated by the server before any RPC.
  function rememberSession(value){
    try{
      const current=history.state;
      const next=current&&typeof current==='object'&&!Array.isArray(current)?{...current}:{};
      if(value)next[sessionKey]={api,token:value.token,expires:value.expires};
      else delete next[sessionKey];
      history.replaceState(next,'');
    }catch(_){} // Storage restrictions must not prevent memory-only sign-in.
  }
  function restoreSession(){
    try{
      const saved=history.state?.[sessionKey];
      if(saved&&saved.api===api&&validSession(saved))return {token:saved.token,expires:saved.expires};
      if(saved)rememberSession(null);
    }catch(_){}
    return null;
  }
  let session=restoreSession(),waiting=null,everSignedIn=!!session;
  function forgetSession(token){
    if(session?.token!==token)return;
    session=null;rememberSession(null);
  }
  const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
  const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  function configured(){return /^https:\/\/script\.google\.com\/macros\/s\/AKfy[A-Za-z0-9_-]+\/exec$/.test(api);}
  async function send(action,fields={}){
    if(!configured())throw Error('The secure timetable API is not connected yet. Use the existing private manager.');
    let response,body;
    try{
      response=await fetch(api,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'follow',
        headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,...fields})});
      body=await response.json();
    }catch(_){throw Error('Unable to contact the timetable service. Check your connection. No automatic write retry was attempted.');}
    if(!response.ok||!body?.ok){const e=Error(body?.error||'Timetable service unavailable.');e.code=body?.code||'SERVICE_ERROR';throw e;}
    return body.result;
  }
  function ensureSession(){
    if(validSession(session))return Promise.resolve(session);
    if(session)forgetSession(session.token);
    if(waiting)return waiting;
    waiting=new Promise((resolve,reject)=>{
      const screen=document.createElement('div');screen.id='pagesLogin';screen.style.cssText='position:fixed;inset:0;z-index:10001;background:#f4f6f8;color:#203449;display:grid;place-items:center;padding:24px';
      screen.innerHTML='<section style="max-width:440px;width:100%;padding:32px;background:#fff;border:1px solid #dce2e7;border-radius:10px"><div style="font-size:12px;letter-spacing:.13em;font-weight:700;color:#657382">SWIFT ENGLISH · ACADEMIC ADMINISTRATION</div><h1 style="font-size:25px;margin:12px 0">Timetable Manager</h1><p>Sign in with an authorised school Google account.</p><button id="pagesGoogle" class="primary" style="width:100%;min-height:44px" disabled>Continue with Google</button><p id="pagesLoginStatus" role="status" aria-live="polite" style="min-height:38px;color:#657382">Connecting securely…</p><button id="pagesCancel" style="width:100%" hidden>Cancel sign-in</button><p style="font-size:12px;color:#657382;margin-bottom:0">Private administration. No timetable data is stored on GitHub Pages.</p><p><a href="https://script.google.com/macros/s/AKfycbyx_KmgZGnlTip30yha0_dodzu3O-2N0OYu_jPNLnSHzrieLCMo-c_L2SivfEsL7Cr4/exec">Open existing private manager</a></p></section>';
      document.body.append(screen);
      const button=screen.querySelector('#pagesGoogle'),status=screen.querySelector('#pagesLoginStatus'),cancel=screen.querySelector('#pagesCancel');
      let channel=null,popup=null,timer=null,attempt=0,finished=false;
      const cleanupAttempt=()=>{attempt++;clearTimeout(timer);if(channel){channel.close();channel=null;}try{popup?.close()}catch(_){}popup=null;};
      const fail=message=>{cleanupAttempt();status.textContent=message;button.disabled=false;button.textContent='Try Google sign-in again';};
      const finish=(error,value)=>{finished=true;cleanupAttempt();screen.remove();error?reject(error):resolve(value);};
      cancel.hidden=!everSignedIn;
      cancel.onclick=()=>finish(Error('Sign-in cancelled. Your draft edits remain in this tab.'));
      send('config').then(cfg=>{
        if(finished)return;
        if(!cfg||!(/^[A-Za-z0-9_-]+\.apps\.googleusercontent\.com$/.test(cfg.clientId))||cfg.redirect!==redirect)throw Error('Unexpected sign-in configuration.');
        if(typeof BroadcastChannel!=='function'||!crypto?.subtle)throw Error('Use a current browser with secure Google sign-in support.');
        status.textContent='Use your authorised Google account.';button.disabled=false;
        button.onclick=async()=>{
          cleanupAttempt();
          const myAttempt=attempt;
          popup=window.open('about:blank','_blank','popup,width=510,height=680');
          if(!popup){fail('Allow pop-ups for this site and try again.');return;}
          try{popup.opener=null;}catch(_){}
          button.disabled=true;cancel.hidden=false;status.textContent='Complete sign-in in the Google window.';
          try{
            const verifier=random(),state=random(),nonce=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
            if(finished||myAttempt!==attempt)return;
            channel=new BroadcastChannel('swift-timetable-admin-'+state);
            channel.onmessage=async event=>{
              if(finished||myAttempt!==attempt||event.data?.state!==state)return;
              const {code,error}=event.data;
              cleanupAttempt();const loginAttempt=attempt;
              if(error||typeof code!=='string'||!code){fail('Google sign-in was cancelled or declined.');return;}
              status.textContent='Verifying administrator access…';
              try{
                const result=await send('login',{code,verifier,nonce});
                if(finished||loginAttempt!==attempt)return;
                if(!validSession(result))throw Error('Invalid sign-in response.');
                session=result;rememberSession(result);everSignedIn=true;finish(null,result);
              }catch(e){if(!finished&&loginAttempt===attempt)fail(e.message);}
            };
            const query=new URLSearchParams({client_id:cfg.clientId,redirect_uri:redirect,response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',access_type:'online',prompt:'select_account'});
            popup.location.href='https://accounts.google.com/o/oauth2/v2/auth?'+query;
            timer=setTimeout(()=>{if(!finished&&myAttempt===attempt)fail('Sign-in timed out. Try again.');},180000);
          }catch(e){if(!finished&&myAttempt===attempt)fail('Unable to open Google sign-in. Try again.');}
        };
      }).catch(e=>{if(!finished){status.textContent=e.message;cancel.hidden=!everSignedIn;}});
    }).finally(()=>{waiting=null;});
    return waiting;
  }
  globalThis.SWIFT_RPC=async(method,...args)=>{
    const authenticated=await ensureSession();
    try{return await send('rpc',{token:authenticated.token,method,args});}
    catch(e){
      // A server-confirmed authentication failure occurs BEFORE any operation;
      // only that failure may be retried after reauthentication.
      if(e.code!=='AUTH_REQUIRED')throw e;
      forgetSession(authenticated.token);
      const renewed=await ensureSession();
      try{return await send('rpc',{token:renewed.token,method,args});}
      catch(retryError){if(retryError.code==='AUTH_REQUIRED')forgetSession(renewed.token);throw retryError;}
    }
  };
  globalThis.SWIFT_SIGNOUT=async()=>{
    const old=session;session=null;rememberSession(null);
    try{if(old)await send('logout',{token:old.token});}catch(_){}
    location.reload();
  };
})();
