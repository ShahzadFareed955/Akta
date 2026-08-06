// ---------- Icons ----------
const ICONS = {
  heart: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.6z"/></svg>`,
  check: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`,
  x: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  map: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
  briefcase: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`,
  grad: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.5 2.5 3 6 3s6-1.5 6-3v-5"/></svg>`,
  shield: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>`,
  send: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`,
};

// ---------- API helper ----------
async function api(path, opts = {}) {
  const res = await fetch(path, {
    method: opts.method || "GET",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong.");
  return data;
}

// ---------- State ----------
const state = {
  route: "landing", // landing | signup | discover | profile | interests | matches | chat | myprofile
  user: null,
  authMode: "login",
  discoverList: [],
  activeProfile: null,
  interests: { sent: [], received: [] },
  matchesList: [],
  activeChatUser: null,
  chatMessages: [],
  error: "",
  loading: false,
};
let chatPoll = null;

function toast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  setTimeout(() => el.classList.remove("show"), 2200);
}

async function nav(route, opts = {}) {
  state.error = "";
  Object.assign(state, opts);
  state.route = route;
  if (chatPoll && route !== "chat") { clearInterval(chatPoll); chatPoll = null; }

  try {
    if (route === "discover") state.discoverList = await api("/api/discover");
    if (route === "profile" && opts.profileId) state.activeProfile = await api(`/api/profile/${opts.profileId}`);
    if (route === "interests") state.interests = await api("/api/interests");
    if (route === "matches") state.matchesList = await api("/api/matches");
    if (route === "myprofile") state.user = await api("/api/me");
    if (route === "chat" && opts.chatUserId) {
      state.activeChatUser = (await api(`/api/profile/${opts.chatUserId}`));
      await loadChat(opts.chatUserId);
      chatPoll = setInterval(() => loadChat(opts.chatUserId, true), 3000);
    }
  } catch (e) {
    if (e.message.includes("authenticated")) { state.route = "landing"; state.authMode = "login"; }
    else toast(e.message);
  }
  render();
}

async function loadChat(userId, silent) {
  try {
    state.chatMessages = await api(`/api/messages/${userId}`);
    if (silent) renderChatBodyOnly(); else render();
  } catch (e) { if (!silent) toast(e.message); }
}

// ---------- Auth actions ----------
async function doSignup(form) {
  state.error = "";
  try {
    await api("/api/signup", { method: "POST", body: form });
    state.user = await api("/api/me");
    await nav("discover");
    toast(`Welcome to Ekta, ${state.user.name}.`);
  } catch (e) { state.error = e.message; render(); }
}
async function doLogin(email, password) {
  state.error = "";
  try {
    await api("/api/login", { method: "POST", body: { email, password } });
    state.user = await api("/api/me");
    await nav("discover");
  } catch (e) { state.error = e.message; render(); }
}
async function doLogout() {
  await api("/api/logout", { method: "POST" });
  state.user = null;
  await nav("landing");
}

async function sendInterest(id) {
  try {
    const r = await api(`/api/interest/${id}`, { method: "POST" });
    toast(r.status === "matched" ? "It's a match! You can chat now." : "Interest sent.");
    if (state.route === "profile") state.activeProfile = await api(`/api/profile/${id}`);
    if (state.route === "discover") state.discoverList = await api("/api/discover");
    render();
  } catch (e) { toast(e.message); }
}
async function respondInterest(interestId, action) {
  try {
    await api(`/api/interest/${interestId}/respond`, { method: "POST", body: { action } });
    toast(action === "accept" ? "Matched! Head to Chats." : "Declined.");
    state.interests = await api("/api/interests");
    render();
  } catch (e) { toast(e.message); }
}
async function sendChat() {
  const el = document.getElementById("chatinput");
  if (!el || !el.value.trim() || !state.activeChatUser) return;
  const content = el.value.trim();
  el.value = "";
  try {
    state.chatMessages = await api(`/api/messages/${state.activeChatUser.id}`, { method: "POST", body: { content } });
    renderChatBodyOnly();
  } catch (e) { toast(e.message); }
}
async function saveProfile(form) {
  try {
    state.user = await api("/api/me", { method: "PUT", body: form });
    toast("Profile updated.");
    render();
  } catch (e) { toast(e.message); }
}

// ---------- UI helpers ----------
function avatarHTML(name, tone, size = 52, verified = false) {
  const initials = (name || "?").split(" ").map(n => n[0]).join("").slice(0, 2);
  return `<div class="avatar" style="width:${size}px;height:${size}px;background:linear-gradient(135deg, ${tone || "#7A2048"}, #2B1620); font-size:${size * 0.36}px;">
    ${initials}${verified ? `<span class="verified-badge">${ICONS.shield}</span>` : ""}
  </div>`;
}
function dividerHTML() { return `<div class="divider"><div class="l"></div><span class="d">◆</span><div class="r"></div></div>`; }

function topbar() {
  const el = document.getElementById("topbar");
  if (state.user) {
    el.innerHTML = `
      <div class="brand" onclick="nav('discover')" style="cursor:pointer;">Ekta<span>.</span></div>
      <nav>
        <a class="${state.route === 'discover' ? 'active' : ''}" onclick="nav('discover')">Discover</a>
        <a class="${state.route === 'interests' ? 'active' : ''}" onclick="nav('interests')">Interests</a>
        <a class="${state.route === 'matches' ? 'active' : ''}" onclick="nav('matches')">Chats</a>
        <a class="${state.route === 'myprofile' ? 'active' : ''}" onclick="nav('myprofile')">My Profile</a>
        <a onclick="doLogout()" style="color:#B8547A;">Sign out</a>
      </nav>`;
  } else {
    el.innerHTML = `
      <div class="brand" onclick="nav('landing')" style="cursor:pointer;">Ekta<span>.</span></div>
      <nav>
        <a onclick="nav('landing', {authMode:'login'})">Log in</a>
        <a class="btn-gold btn-sm" onclick="nav('landing', {authMode:'signup'})">Join free</a>
      </nav>`;
  }
}

// ---------- Screens ----------
function screenLanding() {
  const mode = state.authMode;
  return `
  <div class="hero">
    <div class="hero-copy">
      <div class="eyebrow">EST. FOR LIFELONG PARTNERSHIPS</div>
      <h1 class="font-serif">Where families<br/>begin.</h1>
      <p>Verified profiles, thoughtful matching, and real conversations — built for people who take marriage seriously.</p>
    </div>
    <div class="hero-form">
      <div class="panel">
        ${mode === "login" ? loginForm() : signupForm()}
      </div>
    </div>
  </div>
  <div class="feature-strip">
    <div class="feature"><div class="n">01</div><h3>ID Verified</h3><p>Every profile can be verified before it goes live, so you know who you're really talking to.</p></div>
    <div class="feature"><div class="n">02</div><h3>Real Matching</h3><p>Filter by community, education, and values — not just a swipe.</p></div>
    <div class="feature"><div class="n">03</div><h3>Private Chat</h3><p>Message only after a mutual interest — no unsolicited contact.</p></div>
  </div>`;
}
function loginForm() {
  return `
    <h2 class="font-serif">Welcome back</h2>
    <p class="sub">Log in to continue your search.</p>
    ${state.error ? `<div class="error-box">${state.error}</div>` : ""}
    <div class="field"><label>Email</label><input type="email" id="li-email" placeholder="you@email.com" /></div>
    <div class="field"><label>Password</label><input type="password" id="li-pass" placeholder="••••••••" onkeydown="if(event.key==='Enter')submitLogin()"/></div>
    <button class="btn-primary btn-block" onclick="submitLogin()">Log in</button>
    <div class="switch-line">New here? <a onclick="nav('landing',{authMode:'signup', error:''})">Create an account</a></div>
    <div class="switch-line" style="margin-top:6px; font-size:11.5px;">Try a demo login: <b>ananya@demo.ekta</b> won't work (seed accounts have no password) — sign up fresh instead.</div>
  `;
}
function submitLogin() {
  const email = document.getElementById("li-email").value.trim();
  const pass = document.getElementById("li-pass").value;
  doLogin(email, pass);
}
function signupForm() {
  return `
    <h2 class="font-serif">Create your profile</h2>
    <p class="sub">Free to join. Takes two minutes.</p>
    ${state.error ? `<div class="error-box">${state.error}</div>` : ""}
    <div class="field"><label>Full name</label><input type="text" id="su-name" placeholder="Your name" /></div>
    <div class="row2">
      <div class="field"><label>Email</label><input type="email" id="su-email" placeholder="you@email.com" /></div>
      <div class="field"><label>Password</label><input type="password" id="su-pass" placeholder="At least 6 characters" /></div>
    </div>
    <div class="row2">
      <div class="field"><label>Age</label><input type="number" id="su-age" placeholder="27" /></div>
      <div class="field"><label>Gender</label>
        <select id="su-gender"><option value="">Select</option><option value="female">Female</option><option value="male">Male</option><option value="other">Other</option></select>
      </div>
    </div>
    <div class="row2">
      <div class="field"><label>City</label><input type="text" id="su-city" placeholder="Bengaluru" /></div>
      <div class="field"><label>Community</label><input type="text" id="su-community" placeholder="e.g. Punjabi" /></div>
    </div>
    <button class="btn-primary btn-block" onclick="submitSignup()">Create account</button>
    <div class="switch-line">Already have an account? <a onclick="nav('landing',{authMode:'login', error:''})">Log in</a></div>
  `;
}
function submitSignup() {
  const form = {
    name: document.getElementById("su-name").value.trim(),
    email: document.getElementById("su-email").value.trim(),
    password: document.getElementById("su-pass").value,
    age: document.getElementById("su-age").value,
    gender: document.getElementById("su-gender").value,
    city: document.getElementById("su-city").value.trim(),
    community: document.getElementById("su-community").value.trim(),
  };
  doSignup(form);
}

function screenDiscover() {
  const cards = state.discoverList.map(p => `
    <div class="card profile-card" onclick="nav('profile',{profileId:${p.id}})">
      <div class="top">
        ${avatarHTML(p.name, p.tone, 52, p.verified)}
        <div style="min-width:0;">
          <p class="font-serif" style="font-size:16px; margin:0; color:var(--ink);">${p.name || "Member"}, ${p.age || "—"}</p>
          <p class="meta">${ICONS.map} ${p.city || "—"} · ${p.community || "—"}</p>
        </div>
      </div>
      <p class="meta">${ICONS.briefcase} ${p.work || "Not specified"}</p>
      <button class="btn-outline btn-sm" style="margin-top:4px;" onclick="event.stopPropagation(); sendInterest(${p.id})">${ICONS.heart} Send Interest</button>
    </div>`).join("");
  return `
    <h1 class="font-serif" style="font-size:28px; margin:0 0 4px;">Discover</h1>
    <p style="color:var(--muted); font-size:14px; margin:0 0 20px;">Members who might be right for you.</p>
    <div class="profile-grid">${cards || "<p style='color:var(--muted)'>No other members yet — that's expected in a fresh demo database.</p>"}</div>
  `;
}

function screenProfile() {
  const p = state.activeProfile;
  if (!p) return "";
  return `
    <button class="btn-outline btn-sm" onclick="nav('discover')" style="margin-bottom:20px;">← Back</button>
    <div class="card" style="padding:32px; max-width:520px;">
      <div style="display:flex; flex-direction:column; align-items:center; text-align:center;">
        ${avatarHTML(p.name, p.tone, 92, p.verified)}
        <h2 class="font-serif" style="font-size:26px; margin:14px 0 2px;">${p.name}</h2>
        <p style="color:var(--muted); font-size:14px; margin:0;">${p.age || "—"} yrs · ${p.height || "—"} · ${p.city || "—"}</p>
        ${p.verified ? `<div class="badge" style="margin-top:8px; color:var(--green); background:var(--green-bg);">${ICONS.shield.replace('white', 'var(--green)')} ID Verified</div>` : ""}
      </div>
      ${dividerHTML()}
      <p class="font-serif" style="font-style:italic; text-align:center; color:#4A3A2E; font-size:16px;">"${p.bio || "This member hasn't added a bio yet."}"</p>
      ${dividerHTML()}
      <div style="display:flex; flex-direction:column; gap:10px;">
        <div class="card" style="padding:12px 16px; display:flex; gap:10px; align-items:center;">${ICONS.grad}<div><p style="font-size:10px; color:var(--faint); text-transform:uppercase; margin:0;">Education</p><p style="font-size:14px; margin:2px 0 0;">${p.education || "—"}</p></div></div>
        <div class="card" style="padding:12px 16px; display:flex; gap:10px; align-items:center;">${ICONS.briefcase}<div><p style="font-size:10px; color:var(--faint); text-transform:uppercase; margin:0;">Profession</p><p style="font-size:14px; margin:2px 0 0;">${p.work || "—"}</p></div></div>
        <div class="card" style="padding:12px 16px; display:flex; gap:10px; align-items:center;">${ICONS.map}<div><p style="font-size:10px; color:var(--faint); text-transform:uppercase; margin:0;">Community</p><p style="font-size:14px; margin:2px 0 0;">${p.community || "—"}</p></div></div>
      </div>
      <button class="btn-primary btn-block" style="margin-top:22px;" onclick="sendInterest(${p.id})">${ICONS.heart} Send Interest</button>
    </div>`;
}

function screenInterests() {
  const received = state.interests.received.map(i => `
    <div class="card" style="display:flex; align-items:center; gap:12px; padding:14px; margin-bottom:10px;">
      ${avatarHTML(i.name, i.tone, 44, i.verified)}
      <div style="flex:1;"><p class="font-serif" style="margin:0; font-size:15px;">${i.name}</p><p class="meta" style="margin-top:2px;">${i.city}</p></div>
      <button class="btn-primary btn-sm" onclick="respondInterest(${i.id},'accept')">Accept</button>
      <button class="btn-outline btn-sm" onclick="respondInterest(${i.id},'decline')">Decline</button>
    </div>`).join("") || `<p style="color:var(--muted); font-size:14px;">No pending requests right now.</p>`;

  const sent = state.interests.sent.map(i => `
    <div class="card" style="display:flex; align-items:center; gap:12px; padding:14px; margin-bottom:10px;">
      ${avatarHTML(i.name, i.tone, 44, i.verified)}
      <div style="flex:1;"><p class="font-serif" style="margin:0; font-size:15px;">${i.name}</p><p class="meta" style="margin-top:2px;">${i.city}</p></div>
      <span class="badge" style="color:${i.status === 'matched' ? 'var(--green)' : 'var(--gold)'}; background:${i.status === 'matched' ? 'var(--green-bg)' : 'var(--gold-bg)'};">${i.status === 'matched' ? 'Matched' : 'Pending'}</span>
    </div>`).join("") || `<p style="color:var(--muted); font-size:14px;">You haven't sent any interests yet.</p>`;

  return `
    <h1 class="font-serif" style="font-size:28px; margin:0 0 20px;">Interests</h1>
    <div class="grid-2col" style="grid-template-columns:1fr 1fr;">
      <div><h3 style="font-size:14px; color:var(--muted); text-transform:uppercase; letter-spacing:.05em;">Received</h3>${received}</div>
      <div><h3 style="font-size:14px; color:var(--muted); text-transform:uppercase; letter-spacing:.05em;">Sent by you</h3>${sent}</div>
    </div>`;
}

function screenMatches() {
  const list = state.matchesList.map(m => `
    <div class="card" style="display:flex; align-items:center; gap:12px; padding:14px; margin-bottom:10px; cursor:pointer;" onclick="nav('chat',{chatUserId:${m.id}})">
      ${avatarHTML(m.name, m.tone, 48, m.verified)}
      <div style="flex:1;"><p class="font-serif" style="margin:0; font-size:15px;">${m.name}</p><p class="meta" style="margin-top:2px;">${m.city}</p></div>
      <span style="color:var(--maroon); font-size:13px; font-weight:600;">Open chat →</span>
    </div>`).join("") || `<p style="color:var(--muted); font-size:14px;">No matches yet — send some interests from Discover first.</p>`;
  return `<h1 class="font-serif" style="font-size:28px; margin:0 0 20px;">Your Matches</h1>${list}`;
}

function screenChat() {
  const p = state.activeChatUser;
  if (!p) return "";
  return `
    <button class="btn-outline btn-sm" onclick="nav('matches')" style="margin-bottom:16px;">← Back to matches</button>
    <div class="card" style="max-width:560px;">
      <div style="display:flex; align-items:center; gap:12px; padding:16px; border-bottom:1px solid var(--line);">
        ${avatarHTML(p.name, p.tone, 40, p.verified)}<p class="font-serif" style="margin:0; font-size:16px;">${p.name}</p>
      </div>
      <div class="chat-window">
        <div class="chat-body" id="chatbody"></div>
        <div class="chat-input-row">
          <input type="text" id="chatinput" placeholder="Write a message..." onkeydown="if(event.key==='Enter')sendChat()" />
          <button class="btn-primary" style="border-radius:999px; padding:10px 14px;" onclick="sendChat()">${ICONS.send}</button>
        </div>
      </div>
    </div>`;
}
function renderChatBodyOnly() {
  const el = document.getElementById("chatbody");
  if (!el) return;
  el.innerHTML = state.chatMessages.map(m => `
    <div style="display:flex; justify-content:${m.sender_id === state.user.id ? 'flex-end' : 'flex-start'};">
      <div class="msg ${m.sender_id === state.user.id ? 'me' : 'them'}">${m.content}</div>
    </div>`).join("");
  el.scrollTop = el.scrollHeight;
}

function screenMyProfile() {
  const u = state.user;
  if (!u) return "";
  return `
    <h1 class="font-serif" style="font-size:28px; margin:0 0 20px;">My Profile</h1>
    <div class="grid-2col">
      <div class="sidecard">
        <div style="display:flex; flex-direction:column; align-items:center; text-align:center;">
          ${avatarHTML(u.name, u.tone, 76, u.verified)}
          <p class="font-serif" style="font-size:19px; margin:10px 0 2px;">${u.name}</p>
          <p style="color:var(--muted); font-size:13px; margin:0;">${u.email}</p>
          <div class="badge" style="margin-top:8px; color:${u.verified ? 'var(--green)' : 'var(--rose)'}; background:${u.verified ? 'var(--green-bg)' : 'var(--rose-bg)'};">${u.verified ? 'ID Verified' : 'Not yet verified'}</div>
        </div>
      </div>
      <div class="card" style="padding:24px;">
        <div class="row2">
          <div class="field"><label>Name</label><input type="text" id="ep-name" value="${u.name || ''}"/></div>
          <div class="field"><label>Age</label><input type="number" id="ep-age" value="${u.age || ''}"/></div>
        </div>
        <div class="row2">
          <div class="field"><label>Height</label><input type="text" id="ep-height" value="${u.height || ''}" placeholder="5'6&quot;"/></div>
          <div class="field"><label>City</label><input type="text" id="ep-city" value="${u.city || ''}"/></div>
        </div>
        <div class="row2">
          <div class="field"><label>Education</label><input type="text" id="ep-education" value="${u.education || ''}"/></div>
          <div class="field"><label>Profession</label><input type="text" id="ep-work" value="${u.work || ''}"/></div>
        </div>
        <div class="field"><label>Community</label><input type="text" id="ep-community" value="${u.community || ''}"/></div>
        <div class="field"><label>About you</label><textarea id="ep-bio">${u.bio || ''}</textarea></div>
        <button class="btn-primary" onclick="submitProfileEdit()">Save changes</button>
      </div>
    </div>`;
}
function submitProfileEdit() {
  saveProfile({
    name: document.getElementById("ep-name").value.trim(),
    age: document.getElementById("ep-age").value,
    height: document.getElementById("ep-height").value.trim(),
    city: document.getElementById("ep-city").value.trim(),
    education: document.getElementById("ep-education").value.trim(),
    work: document.getElementById("ep-work").value.trim(),
    community: document.getElementById("ep-community").value.trim(),
    bio: document.getElementById("ep-bio").value.trim(),
  });
}

// ---------- Render ----------
const SCREENS = {
  landing: screenLanding, discover: screenDiscover, profile: screenProfile,
  interests: screenInterests, matches: screenMatches, chat: screenChat, myprofile: screenMyProfile,
};
function render() {
  topbar();
  document.getElementById("content").innerHTML = SCREENS[state.route] ? SCREENS[state.route]() : screenLanding();
  if (state.route === "chat") renderChatBodyOnly();
}

// ---------- Boot ----------
(async function boot() {
  try {
    state.user = await api("/api/me");
    await nav("discover");
  } catch (e) {
    await nav("landing");
  }
})();
