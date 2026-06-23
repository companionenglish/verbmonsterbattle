/* COMPANION ENGLISH - 공용 로그인 / 순위표 모듈
   verb_3forms_game.html, verb_minecraft_battle.html 에서 공통으로 사용합니다.
   사용법: 게임 종료 시 window.saveGameScore({mode, parts, total, correct}) 호출 */
(function(){
  if(!window.SUPABASE_URL || window.SUPABASE_URL.includes('YOUR-PROJECT-ID')){
    console.warn('[auth.js] supabase-config.js에 SUPABASE_URL / SUPABASE_ANON_KEY를 설정해주세요.');
  }
  const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  window._sb = sb;

  let currentUser = null;

  // ===== 스타일 주입 =====
  const style = document.createElement('style');
  style.textContent = `
    #authBar{
      position:fixed; top:0; left:0; right:0; z-index:1000;
      display:flex; justify-content:flex-end; align-items:center; gap:10px;
      padding:10px 16px; background:rgba(0,0,0,.55); backdrop-filter:blur(4px);
      font-family:"Segoe UI","Malgun Gothic",sans-serif; font-size:13px; color:#fff;
    }
    #authBar button, #authBar .nick{
      background:#fff; color:#1d4e89; border:none; border-radius:20px; padding:7px 14px;
      font-weight:700; font-size:12px; cursor:pointer;
    }
    #authBar .nick{background:#ffe34d; color:#5a4500; cursor:default;}
    #authBar button.ghost{background:rgba(255,255,255,.15); color:#fff;}
    body{padding-top:46px;}
    .ce-modal-overlay{
      position:fixed; inset:0; background:rgba(0,0,0,.6); z-index:2000;
      display:none; align-items:center; justify-content:center; padding:16px;
    }
    .ce-modal-overlay.open{display:flex;}
    .ce-modal{
      background:#fff; color:#222; border-radius:14px; padding:24px; max-width:380px; width:100%;
      box-shadow:0 10px 30px rgba(0,0,0,.3); font-family:"Segoe UI","Malgun Gothic",sans-serif;
      max-height:85vh; overflow-y:auto;
    }
    .ce-modal h3{margin:0 0 14px; color:#1d4e89; font-size:18px;}
    .ce-modal input{
      width:100%; padding:10px 12px; margin-bottom:10px; border:1px solid #ccc; border-radius:8px; font-size:14px;
    }
    .ce-modal .row-btns{display:flex; gap:8px; margin-top:6px;}
    .ce-modal button.primary{
      flex:1; background:#1d4e89; color:#fff; border:none; padding:11px; border-radius:8px; font-weight:700; cursor:pointer;
    }
    .ce-modal button.secondary{
      flex:1; background:#eee; color:#444; border:none; padding:11px; border-radius:8px; font-weight:700; cursor:pointer;
    }
    .ce-modal .switch{text-align:center; font-size:12px; color:#666; margin-top:12px; cursor:pointer; text-decoration:underline;}
    .ce-modal .err{color:#c83b32; font-size:12px; margin:-4px 0 10px; min-height:14px;}
    .ce-modal .close-x{float:right; cursor:pointer; font-size:18px; color:#999; line-height:1;}
    table.lb{width:100%; border-collapse:collapse; font-size:13px; margin-top:8px;}
    table.lb th{background:#1d4e89; color:#fff; padding:8px 6px; text-align:left;}
    table.lb td{padding:7px 6px; border-bottom:1px solid #eee;}
    table.lb tr.me{background:#fff8e1;}
    .rank-1{color:#d4a300; font-weight:900;}
    .rank-2{color:#888; font-weight:900;}
    .rank-3{color:#b06b34; font-weight:900;}
  `;
  document.head.appendChild(style);

  // ===== 상단 바 =====
  const bar = document.createElement('div');
  bar.id = 'authBar';
  document.body.prepend(bar);

  function renderBar(){
    if(currentUser){
      const nick = escapeHtml(currentUser.user_metadata?.nickname || currentUser.email);
      bar.innerHTML = `
        <span class="nick">👤 ${nick}</span>
        <button class="ghost" id="lbOpenBtn">🏆 순위표</button>
        <button class="ghost" id="logoutBtn">로그아웃</button>
      `;
      document.getElementById('lbOpenBtn').onclick = openLeaderboard;
      document.getElementById('logoutBtn').onclick = async ()=>{
        await sb.auth.signOut();
      };
    } else {
      bar.innerHTML = `
        <button class="ghost" id="lbOpenBtn">🏆 순위표</button>
        <button id="loginOpenBtn">로그인 / 회원가입</button>
      `;
      document.getElementById('lbOpenBtn').onclick = openLeaderboard;
      document.getElementById('loginOpenBtn').onclick = openAuthModal;
    }
  }

  // ===== 로그인 모달 =====
  const authOverlay = document.createElement('div');
  authOverlay.className = 'ce-modal-overlay';
  authOverlay.innerHTML = `
    <div class="ce-modal">
      <span class="close-x" id="authCloseX">✕</span>
      <h3 id="authTitle">로그인</h3>
      <div id="nicknameField" style="display:none;">
        <input type="text" id="authNickname" placeholder="닉네임 (순위표에 표시됩니다)">
      </div>
      <input type="email" id="authEmail" placeholder="이메일">
      <input type="password" id="authPassword" placeholder="비밀번호 (6자 이상)">
      <div class="err" id="authErr"></div>
      <div class="row-btns">
        <button class="primary" id="authSubmitBtn">로그인</button>
      </div>
      <div class="switch" id="authSwitch">계정이 없으신가요? 회원가입</div>
    </div>
  `;
  document.body.appendChild(authOverlay);

  let mode = 'login'; // or 'signup'
  function setMode(m){
    mode = m;
    document.getElementById('authTitle').textContent = m==='login' ? '로그인' : '회원가입';
    document.getElementById('authSubmitBtn').textContent = m==='login' ? '로그인' : '가입하기';
    document.getElementById('authSwitch').textContent = m==='login' ? '계정이 없으신가요? 회원가입' : '이미 계정이 있으신가요? 로그인';
    document.getElementById('nicknameField').style.display = m==='signup' ? 'block' : 'none';
    document.getElementById('authErr').textContent = '';
  }
  document.getElementById('authSwitch').onclick = ()=> setMode(mode==='login' ? 'signup' : 'login');
  document.getElementById('authCloseX').onclick = closeAuthModal;
  authOverlay.onclick = (e)=>{ if(e.target===authOverlay) closeAuthModal(); };

  function openAuthModal(){ setMode('login'); authOverlay.classList.add('open'); }
  function closeAuthModal(){ authOverlay.classList.remove('open'); }

  document.getElementById('authSubmitBtn').onclick = async ()=>{
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const errEl = document.getElementById('authErr');
    errEl.textContent = '';
    if(!email || !password){ errEl.textContent = '이메일과 비밀번호를 입력해주세요.'; return; }

    if(mode === 'signup'){
      const nickname = document.getElementById('authNickname').value.trim();
      if(!nickname){ errEl.textContent = '닉네임을 입력해주세요.'; return; }
      const { data, error } = await sb.auth.signUp({
        email, password, options:{ data:{ nickname } }
      });
      if(error){ errEl.textContent = error.message; return; }
      if(data.session){
        closeAuthModal();
      } else {
        errEl.style.color = '#1d8a3a';
        errEl.textContent = '가입 완료! 이메일 인증이 필요할 수 있습니다. 로그인해주세요.';
        setMode('login');
      }
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if(error){ errEl.textContent = error.message; return; }
      closeAuthModal();
    }
  };

  // ===== 순위표 모달 =====
  const lbOverlay = document.createElement('div');
  lbOverlay.className = 'ce-modal-overlay';
  lbOverlay.innerHTML = `
    <div class="ce-modal" style="max-width:480px;">
      <span class="close-x" id="lbCloseX">✕</span>
      <h3>🏆 정답률 순위표</h3>
      <div id="lbBody" style="font-size:13px; color:#666;">불러오는 중...</div>
    </div>
  `;
  document.body.appendChild(lbOverlay);
  document.getElementById('lbCloseX').onclick = ()=> lbOverlay.classList.remove('open');
  lbOverlay.onclick = (e)=>{ if(e.target===lbOverlay) lbOverlay.classList.remove('open'); };

  async function openLeaderboard(){
    lbOverlay.classList.add('open');
    const lbBody = document.getElementById('lbBody');
    lbBody.textContent = '불러오는 중...';
    const { data, error } = await sb
      .from('scores')
      .select('user_id, nickname, accuracy, total, correct, created_at')
      .order('accuracy', { ascending:false })
      .limit(500);
    if(error){
      lbBody.textContent = '순위표를 불러오지 못했습니다: ' + error.message;
      return;
    }
    // 유저별 최고 정답률 1건만
    const best = {};
    (data||[]).forEach(row=>{
      if(!best[row.user_id] || row.accuracy > best[row.user_id].accuracy){
        best[row.user_id] = row;
      }
    });
    const ranked = Object.values(best).sort((a,b)=> b.accuracy - a.accuracy).slice(0,20);
    if(ranked.length===0){
      lbBody.innerHTML = '<p>아직 기록이 없습니다. 첫 번째 기록의 주인공이 되어보세요!</p>';
      return;
    }
    const rows = ranked.map((r,i)=>{
      const rankCls = i===0?'rank-1':i===1?'rank-2':i===2?'rank-3':'';
      const mine = currentUser && r.user_id===currentUser.id ? 'me' : '';
      return `<tr class="${mine}">
        <td class="${rankCls}">${i+1}</td>
        <td>${escapeHtml(r.nickname)}</td>
        <td>${r.accuracy.toFixed(1)}%</td>
        <td>${r.correct}/${r.total}</td>
      </tr>`;
    }).join('');
    lbBody.innerHTML = `
      <table class="lb">
        <tr><th>순위</th><th>닉네임</th><th>정답률</th><th>점수</th></tr>
        ${rows}
      </table>
    `;
  }

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // ===== 점수 저장 (게임 파일에서 호출) =====
  window.saveGameScore = async function({ mode: gameMode, parts, total, correct }){
    if(!currentUser){
      console.log('[auth.js] 로그인하지 않아 기록이 저장되지 않았습니다.');
      return { saved:false, reason:'not_logged_in' };
    }
    if(!total || total<=0) return { saved:false, reason:'no_data' };
    const accuracy = Math.round((correct/total)*1000)/10;
    const nickname = currentUser.user_metadata?.nickname || currentUser.email;
    const { error } = await sb.from('scores').insert({
      user_id: currentUser.id,
      nickname,
      mode: gameMode || '',
      parts: parts || '',
      total, correct, accuracy
    });
    if(error){ console.error('[auth.js] 점수 저장 실패:', error.message); return { saved:false, reason:error.message }; }
    return { saved:true, accuracy };
  };

  window.isLoggedIn = ()=> !!currentUser;
  window.promptLogin = openAuthModal;

  // ===== 세션 초기화 =====
  sb.auth.onAuthStateChange((_event, session)=>{
    currentUser = session?.user || null;
    renderBar();
  });
  sb.auth.getSession().then(({ data })=>{
    currentUser = data.session?.user || null;
    renderBar();
  });
})();
