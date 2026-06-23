/* COMPANION ENGLISH - 공용 로그인 / 순위표 / 기록 / 포인트 / 마을꾸미기 모듈
   verb_3forms_game.html, verb_minecraft_battle.html 에서 공통으로 사용합니다.
   사용법: 게임 종료 시 window.saveGameScore({mode, parts, total, correct, wrongList}) 호출 */
(function(){
  if(!window.SUPABASE_URL || window.SUPABASE_URL.includes('YOUR-PROJECT-ID')){
    console.warn('[auth.js] supabase-config.js에 SUPABASE_URL / SUPABASE_ANON_KEY를 설정해주세요.');
  }
  const sb = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
  window._sb = sb;

  let currentUser = null;
  let currentPoints = 0;

  // ===== 스타일 주입 =====
  const style = document.createElement('style');
  style.textContent = `
    #authBar{
      position:fixed; top:0; left:0; right:0; z-index:1000;
      display:flex; justify-content:flex-end; align-items:center; gap:8px; flex-wrap:wrap;
      padding:10px 16px; background:rgba(0,0,0,.55); backdrop-filter:blur(4px);
      font-family:"Segoe UI","Malgun Gothic",sans-serif; font-size:13px; color:#fff;
    }
    #authBar button, #authBar .nick, #authBar .pts{
      background:#fff; color:#1d4e89; border:none; border-radius:20px; padding:7px 14px;
      font-weight:700; font-size:12px; cursor:pointer;
    }
    #authBar .nick{background:#ffe34d; color:#5a4500; cursor:default;}
    #authBar .pts{background:#7fe0a8; color:#0f5c30; cursor:default;}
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
    .ce-modal.wide{max-width:640px;}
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

    .ce-tabs{display:flex; gap:8px; margin-bottom:14px;}
    .ce-tab{
      padding:8px 14px; border-radius:20px; background:#eee; color:#555; font-size:12px; font-weight:700;
      cursor:pointer; border:none;
    }
    .ce-tab.active{background:#1d4e89; color:#fff;}

    .village-wrap{display:flex; gap:14px; flex-wrap:wrap;}
    .village-shop{flex:0 0 150px; display:flex; flex-direction:column; gap:6px; max-height:420px; overflow-y:auto;}
    .shop-item{
      display:flex; align-items:center; gap:8px; padding:8px; border:2px solid #ddd; border-radius:8px; cursor:pointer; font-size:12px;
    }
    .shop-item.selected{border-color:#1d4e89; background:#eaf2fb;}
    .shop-item .ic{font-size:20px;}
    .shop-item .cost{margin-left:auto; color:#1d8a3a; font-weight:700;}
    .village-grid{
      flex:1; min-width:280px; display:grid; grid-template-columns:repeat(8, 1fr); gap:3px;
      background:#bfe6a0; border:4px solid #6e9c4a; border-radius:8px; padding:6px;
    }
    .v-cell{
      aspect-ratio:1; background:#d7f0c0; border-radius:4px; display:flex; align-items:center; justify-content:center;
      font-size:18px; cursor:pointer; border:1px solid #a8d188;
    }
    .v-cell:hover{background:#c6e8ac;}
    .village-hint{font-size:11px; color:#666; margin-top:8px;}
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
        <span class="pts">💎 ${currentPoints}P</span>
        <button class="ghost" id="myPageBtn">📜 내 기록</button>
        <button class="ghost" id="villageBtn">🏠 마을 꾸미기</button>
        <button class="ghost" id="lbOpenBtn">🏆 순위표</button>
        <button class="ghost" id="logoutBtn">로그아웃</button>
      `;
      document.getElementById('myPageBtn').onclick = openMyPage;
      document.getElementById('villageBtn').onclick = openVillage;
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
    errEl.style.color = '#c83b32';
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

  // ===== 마이페이지 모달 (내 기록 / 오답노트) =====
  const myOverlay = document.createElement('div');
  myOverlay.className = 'ce-modal-overlay';
  myOverlay.innerHTML = `
    <div class="ce-modal wide">
      <span class="close-x" id="myCloseX">✕</span>
      <h3>📜 마이페이지</h3>
      <div class="ce-tabs">
        <button class="ce-tab active" id="tabHistory">내 기록</button>
        <button class="ce-tab" id="tabWrong">오답노트</button>
      </div>
      <div id="myBody" style="font-size:13px; color:#666;">불러오는 중...</div>
    </div>
  `;
  document.body.appendChild(myOverlay);
  document.getElementById('myCloseX').onclick = ()=> myOverlay.classList.remove('open');
  myOverlay.onclick = (e)=>{ if(e.target===myOverlay) myOverlay.classList.remove('open'); };
  document.getElementById('tabHistory').onclick = ()=> loadMyPage('history');
  document.getElementById('tabWrong').onclick = ()=> loadMyPage('wrong');

  function openMyPage(){
    myOverlay.classList.add('open');
    loadMyPage('history');
  }

  const MODE_LABEL = { quiz:'객관식 퀴즈', typing:'타이핑', match:'짝맞추기', timeattack:'타임어택' };

  async function loadMyPage(tab){
    document.getElementById('tabHistory').classList.toggle('active', tab==='history');
    document.getElementById('tabWrong').classList.toggle('active', tab==='wrong');
    const body = document.getElementById('myBody');
    body.textContent = '불러오는 중...';

    if(tab === 'history'){
      const { data, error } = await sb.from('scores')
        .select('mode, parts, total, correct, accuracy, created_at')
        .eq('user_id', currentUser.id)
        .order('created_at', { ascending:false })
        .limit(30);
      if(error){ body.textContent = '불러오지 못했습니다: ' + error.message; return; }
      if(!data || data.length===0){ body.innerHTML = '<p>아직 플레이 기록이 없습니다. 게임을 한 판 해보세요!</p>'; return; }
      const rows = data.map(r=>{
        const d = new Date(r.created_at);
        const dateStr = `${d.getMonth()+1}/${d.getDate()} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
        return `<tr>
          <td>${dateStr}</td>
          <td>${escapeHtml(MODE_LABEL[r.mode] || r.mode || '-')}</td>
          <td>${r.correct}/${r.total}</td>
          <td>${Number(r.accuracy).toFixed(1)}%</td>
        </tr>`;
      }).join('');
      body.innerHTML = `
        <table class="lb">
          <tr><th>일시</th><th>모드</th><th>점수</th><th>정답률</th></tr>
          ${rows}
        </table>
      `;
    } else {
      const { data, error } = await sb.from('wrong_words')
        .select('base, meaning, past, pp, miss_count, last_missed_at')
        .eq('user_id', currentUser.id)
        .order('miss_count', { ascending:false })
        .limit(50);
      if(error){ body.textContent = '불러오지 못했습니다: ' + error.message; return; }
      if(!data || data.length===0){ body.innerHTML = '<p>아직 틀린 단어가 없습니다. 완벽해요! 🎉</p>'; return; }
      const rows = data.map(r=>`
        <tr>
          <td>${escapeHtml(r.meaning)}</td>
          <td><b>${escapeHtml(r.base)}</b></td>
          <td>${escapeHtml(r.past)}</td>
          <td>${escapeHtml(r.pp)}</td>
          <td>${r.miss_count}회</td>
        </tr>
      `).join('');
      body.innerHTML = `
        <table class="lb">
          <tr><th>뜻</th><th>원형</th><th>과거형</th><th>과거분사</th><th>틀린 횟수</th></tr>
          ${rows}
        </table>
      `;
    }
  }

  // ===== 마을 꾸미기 모달 =====
  const SHOP_ITEMS = [
    { key:'path',    icon:'🟫', name:'길',        cost:3 },
    { key:'flower',  icon:'🌻', name:'꽃',        cost:5 },
    { key:'tree',    icon:'🌳', name:'나무',      cost:10 },
    { key:'well',    icon:'⛲', name:'우물',      cost:15 },
    { key:'animal',  icon:'🐑', name:'동물',      cost:15 },
    { key:'farm',    icon:'🌾', name:'농장',      cost:20 },
    { key:'house',   icon:'🏠', name:'집',        cost:50 },
    { key:'tower',   icon:'🗼', name:'탑',        cost:80 },
    { key:'diamond', icon:'💎', name:'다이아 블록', cost:100 },
    { key:'castle',  icon:'🏰', name:'성',        cost:150 },
  ];
  const SHOP_MAP = Object.fromEntries(SHOP_ITEMS.map(i=>[i.key,i]));
  const VILLAGE_W = 8, VILLAGE_H = 5;

  const villageOverlay = document.createElement('div');
  villageOverlay.className = 'ce-modal-overlay';
  villageOverlay.innerHTML = `
    <div class="ce-modal wide">
      <span class="close-x" id="vCloseX">✕</span>
      <h3>🏠 나의 마인크래프트 마을</h3>
      <div class="village-wrap">
        <div class="village-shop" id="villageShop"></div>
        <div>
          <div class="village-grid" id="villageGrid"></div>
          <div class="village-hint">상점에서 아이템을 고른 뒤 빈 칸을 클릭해 배치하세요. 배치된 칸을 클릭하면 철거됩니다 (환불 없음).</div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(villageOverlay);
  document.getElementById('vCloseX').onclick = ()=> villageOverlay.classList.remove('open');
  villageOverlay.onclick = (e)=>{ if(e.target===villageOverlay) villageOverlay.classList.remove('open'); };

  let selectedShopKey = null;
  let villageData = {}; // "x,y" -> item key

  function renderShop(){
    const shop = document.getElementById('villageShop');
    shop.innerHTML = '';
    SHOP_ITEMS.forEach(item=>{
      const el = document.createElement('div');
      el.className = 'shop-item' + (selectedShopKey===item.key ? ' selected' : '');
      el.innerHTML = `<span class="ic">${item.icon}</span><span>${item.name}</span><span class="cost">${item.cost}P</span>`;
      el.onclick = ()=>{ selectedShopKey = item.key; renderShop(); };
      shop.appendChild(el);
    });
  }

  function renderGrid(){
    const grid = document.getElementById('villageGrid');
    grid.innerHTML = '';
    for(let y=0; y<VILLAGE_H; y++){
      for(let x=0; x<VILLAGE_W; x++){
        const cell = document.createElement('div');
        cell.className = 'v-cell';
        const key = `${x},${y}`;
        const itemKey = villageData[key];
        if(itemKey && SHOP_MAP[itemKey]) cell.textContent = SHOP_MAP[itemKey].icon;
        cell.onclick = ()=> onCellClick(x, y, key);
        grid.appendChild(cell);
      }
    }
  }

  async function onCellClick(x, y, key){
    const occupied = villageData[key];
    if(occupied){
      delete villageData[key];
      renderGrid();
      await sb.from('village_items').delete().eq('user_id', currentUser.id).eq('x', x).eq('y', y);
      return;
    }
    if(!selectedShopKey){ alert('먼저 상점에서 아이템을 골라주세요!'); return; }
    const item = SHOP_MAP[selectedShopKey];
    try{
      await spendPoints(item.cost);
    } catch(e){
      alert('포인트가 부족합니다! 게임을 더 플레이해서 포인트를 모아보세요 💎');
      return;
    }
    villageData[key] = selectedShopKey;
    renderGrid();
    await sb.from('village_items').upsert({
      user_id: currentUser.id, x, y, item: selectedShopKey
    }, { onConflict:'user_id,x,y' });
  }

  async function openVillage(){
    villageOverlay.classList.add('open');
    renderShop();
    const grid = document.getElementById('villageGrid');
    grid.innerHTML = '불러오는 중...';
    const { data, error } = await sb.from('village_items')
      .select('x, y, item')
      .eq('user_id', currentUser.id);
    villageData = {};
    if(!error && data){
      data.forEach(r=> villageData[`${r.x},${r.y}`] = r.item);
    }
    renderGrid();
  }

  function escapeHtml(s){
    return String(s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // ===== 포인트 =====
  async function spendPoints(cost){
    const { data, error } = await sb.rpc('add_points', { p_delta: -cost });
    if(error) throw error;
    currentPoints = data;
    renderBar();
    return data;
  }
  window.addPoints = async function(delta){
    if(!currentUser || !delta) return currentPoints;
    const { data, error } = await sb.rpc('add_points', { p_delta: delta });
    if(error){ console.error('[auth.js] 포인트 적립 실패:', error.message); return currentPoints; }
    currentPoints = data;
    renderBar();
    return currentPoints;
  };

  // ===== 오답노트 누적 =====
  window.recordWrongWords = async function(wrongList){
    if(!currentUser || !wrongList || wrongList.length===0) return;
    for(const w of wrongList){
      const [base, meaning, past, pp] = w;
      await sb.rpc('bump_wrong_word', { p_base:base, p_meaning:meaning, p_past:past, p_pp:pp });
    }
  };

  // ===== 프로필 보장 (없으면 생성) =====
  async function ensureProfile(user){
    const { data, error } = await sb.from('profiles').select('points').eq('id', user.id).maybeSingle();
    if(error){ console.error('[auth.js] 프로필 조회 실패:', error.message); return; }
    if(data){
      currentPoints = data.points;
    } else {
      const nickname = user.user_metadata?.nickname || user.email;
      const { data: inserted, error: insErr } = await sb.from('profiles')
        .insert({ id:user.id, nickname, points:0 })
        .select('points').single();
      if(insErr){ console.error('[auth.js] 프로필 생성 실패:', insErr.message); return; }
      currentPoints = inserted.points;
    }
    renderBar();
  }

  // ===== 점수 저장 (게임 파일에서 호출) =====
  window.saveGameScore = async function({ mode: gameMode, parts, total, correct, wrongList }){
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

    const pointsEarned = correct*5 + (correct===total ? 30 : 0);
    const newTotal = await window.addPoints(pointsEarned);

    if(wrongList && wrongList.length){
      window.recordWrongWords(wrongList).catch(e=>console.error('[auth.js] 오답노트 저장 실패:', e));
    }

    return { saved:true, accuracy, pointsEarned, totalPoints:newTotal };
  };

  window.isLoggedIn = ()=> !!currentUser;
  window.promptLogin = openAuthModal;

  // ===== 세션 초기화 =====
  sb.auth.onAuthStateChange((_event, session)=>{
    currentUser = session?.user || null;
    if(currentUser) ensureProfile(currentUser);
    renderBar();
  });
  sb.auth.getSession().then(({ data })=>{
    currentUser = data.session?.user || null;
    if(currentUser) ensureProfile(currentUser);
    renderBar();
  });
})();
