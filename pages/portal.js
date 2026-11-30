const publicJobs = [
  { id: "pub-1", title: "Python 后端开发工程师", salary: "20-35K·14薪", company: "星云智能科技", industry: "互联网/AI", location: "北京", experience: "经验不限", education: "本科", tags: ["Python", "FastAPI", "PostgreSQL"], published: "10分钟前", description: "参与招聘 SaaS 与智能工作流平台研发，负责核心 API、数据一致性和服务稳定性建设。" },
  { id: "pub-2", title: "Go 后端开发实习生", salary: "300-500元/天", company: "矩阵云服务", industry: "企业服务", location: "北京", experience: "在校生", education: "本科", tags: ["Go", "RabbitMQ", "Redis"], published: "25分钟前", description: "参与高并发消息服务和基础设施建设，在导师协作下完成工程开发、测试与性能分析。" },
  { id: "pub-3", title: "AI Agent 研发工程师", salary: "25-45K·15薪", company: "深思未来", industry: "互联网/AI", location: "深圳", experience: "1-3年", education: "硕士", tags: ["LLM", "LangGraph", "RAG"], published: "1小时前", description: "负责企业级 Agent 平台的编排、工具调用、评测与可观测能力建设。" },
  { id: "pub-4", title: "金融风控数据工程师", salary: "22-38K·14薪", company: "启衡金融科技", industry: "金融", location: "上海", experience: "1-3年", education: "本科", tags: ["Python", "Flink", "风控"], published: "2小时前", description: "建设实时风险识别链路，负责数据指标、规则平台与风险策略工程化。" },
  { id: "pub-5", title: "嵌入式软件工程师", salary: "18-32K·13薪", company: "拓界机器人", industry: "智能制造", location: "杭州", experience: "经验不限", education: "本科", tags: ["C++", "Linux", "ROS"], published: "今天", description: "参与移动机器人控制系统研发，负责设备通信、驱动适配和系统性能优化。" },
  { id: "pub-6", title: "高校科研平台开发", salary: "16-28K", company: "知行教育科技", industry: "教育", location: "北京", experience: "经验不限", education: "硕士", tags: ["Python", "Vue", "科研服务"], published: "今天", description: "面向高校实验室建设科研协作平台，参与需求分析、后端研发与交付。" },
  { id: "pub-7", title: "后端开发工程师", salary: "25-40K·16薪", company: "澄海网络", industry: "互联网/AI", location: "上海", experience: "3-5年", education: "本科", tags: ["Go", "微服务", "Kubernetes"], published: "今天", description: "负责核心交易链路与微服务治理，推进系统可用性和交付效率提升。" },
  { id: "pub-8", title: "SaaS 产品经理", salary: "18-30K·14薪", company: "协同方舟", industry: "企业服务", location: "广州", experience: "1-3年", education: "本科", tags: ["B端产品", "数据分析", "SaaS"], published: "1天前", description: "负责企业协同产品规划，通过用户研究、数据分析和跨团队协作推动产品迭代。" },
  { id: "pub-9", title: "算法工程师（校招）", salary: "22-36K·15薪", company: "灵犀智造", industry: "智能制造", location: "深圳", experience: "应届生", education: "硕士", tags: ["机器学习", "计算机视觉", "PyTorch"], published: "1天前", description: "面向工业视觉场景开展算法研发，参与数据建设、模型训练和端侧部署。" },
];

const portalState = { keyword: "", industry: "", location: "" };
const portalSearchForm = document.querySelector("#portal-search-form");
const portalKeyword = document.querySelector("#portal-keyword");
const portalIndustry = document.querySelector("#portal-industry");
const portalLocation = document.querySelector("#portal-location");
const portalJobGrid = document.querySelector("#latest-job-grid");
const portalEmpty = document.querySelector("#portal-job-empty");
const roleDialog = document.querySelector("#role-dialog");
const seekerDialog = document.querySelector("#seeker-dialog");
const jobDetailDialog = document.querySelector("#job-detail-dialog");

function escapePortal(value) {
  return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function filteredPublicJobs() {
  const keyword = portalState.keyword.trim().toLowerCase();
  return publicJobs.filter((job) => {
    const haystack = [job.title, job.company, job.industry, ...job.tags].join(" ").toLowerCase();
    return (!keyword || haystack.includes(keyword)) && (!portalState.industry || job.industry === portalState.industry) && (!portalState.location || job.location === portalState.location);
  });
}

function renderPublicJobs() {
  const jobs = filteredPublicJobs();
  document.querySelector("#job-result-summary").textContent = jobs.length ? `展示 ${jobs.length} 个示例岗位` : "没有匹配结果";
  portalJobGrid.classList.toggle("hidden", !jobs.length);
  portalEmpty.classList.toggle("hidden", Boolean(jobs.length));
  portalJobGrid.innerHTML = jobs.map((job) => `
    <article class="public-job-card" tabindex="0" role="button" data-public-job="${escapePortal(job.id)}" aria-label="查看 ${escapePortal(job.title)}">
      <header><h3>${escapePortal(job.title)}</h3><span class="salary">${escapePortal(job.salary)}</span></header>
      <div class="public-job-tags"><span>${escapePortal(job.location)}</span><span>${escapePortal(job.experience)}</span><span>${escapePortal(job.education)}</span>${job.tags.slice(0, 2).map((tag) => `<span>${escapePortal(tag)}</span>`).join("")}</div>
      <div class="public-job-company"><span class="company-avatar">${escapePortal(job.company.slice(0, 1))}</span><div><strong>${escapePortal(job.company)}</strong><small>${escapePortal(job.industry)}</small></div><time>演示</time></div>
    </article>`).join("");
}

function activateIndustry(industry) {
  portalState.industry = industry;
  portalIndustry.value = industry;
  document.querySelectorAll("[data-category]").forEach((button) => button.classList.toggle("active", button.dataset.category === industry));
  document.querySelectorAll("[data-industry]").forEach((button) => button.classList.toggle("active", button.dataset.industry === industry));
  renderPublicJobs();
  document.querySelector("#latest-jobs").scrollIntoView({ behavior: "smooth", block: "start" });
}

function submitPortalSearch() {
  portalState.keyword = portalKeyword.value;
  portalState.industry = portalIndustry.value;
  portalState.location = portalLocation.value;
  renderPublicJobs();
  document.querySelector("#latest-jobs").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openSeekerDialog(mode = "login") {
  switchSeekerTab(mode);
  seekerDialog.showModal();
}

function openEmployerAuth() {
  document.querySelector("#open-auth").click();
}

function switchSeekerTab(tab) {
  document.querySelectorAll("[data-seeker-tab]").forEach((button) => button.classList.toggle("active", button.dataset.seekerTab === tab));
  document.querySelector("#seeker-login-view").classList.toggle("hidden", tab !== "login");
  document.querySelector("#seeker-register-view").classList.toggle("hidden", tab !== "register");
  document.querySelector("#seeker-error").style.display = "none";
}

function showSeekerError(message) {
  const element = document.querySelector("#seeker-error");
  element.textContent = message;
  element.style.display = "block";
}

function completeSeekerSession(profile) {
  sessionStorage.setItem("hireflow.seeker_session", JSON.stringify({ name: profile.name || profile.email.split("@")[0], email: profile.email }));
  const button = document.querySelector("#portal-login");
  button.textContent = `你好，${profile.name || profile.email.split("@")[0]}`;
  seekerDialog.close();
  document.querySelector("#latest-jobs").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openJobDetail(jobId) {
  const job = publicJobs.find((item) => item.id === jobId);
  if (!job) return;
  document.querySelector("#job-detail-content").innerHTML = `
    <div class="job-detail-heading"><div><p class="portal-kicker">${escapePortal(job.industry)}</p><h2>${escapePortal(job.title)}</h2><div class="job-detail-meta"><span>${escapePortal(job.location)}</span><span>${escapePortal(job.experience)}</span><span>${escapePortal(job.education)}</span>${job.tags.map((tag) => `<span>${escapePortal(tag)}</span>`).join("")}</div></div><span class="salary">${escapePortal(job.salary)}</span></div>
    <h3>职位介绍</h3><p>${escapePortal(job.description)}</p><div class="job-detail-company"><span class="company-avatar">${escapePortal(job.company.slice(0, 1))}</span><div><strong>${escapePortal(job.company)}</strong><small>${escapePortal(job.industry)} · ${escapePortal(job.location)}</small></div></div>
    <div class="job-detail-actions"><button type="button" data-close-job>稍后再看</button><button type="button" class="apply" data-apply-job>立即沟通</button></div>`;
  jobDetailDialog.showModal();
}

portalSearchForm.addEventListener("submit", (event) => { event.preventDefault(); submitPortalSearch(); });
document.querySelectorAll("[data-keyword]").forEach((button) => button.addEventListener("click", () => { portalKeyword.value = button.dataset.keyword; portalState.keyword = button.dataset.keyword; renderPublicJobs(); document.querySelector("#latest-jobs").scrollIntoView({ behavior: "smooth" }); }));
document.querySelectorAll("[data-category]").forEach((button) => button.addEventListener("click", () => activateIndustry(button.dataset.category)));
document.querySelectorAll("[data-industry]").forEach((button) => button.addEventListener("click", () => activateIndustry(button.dataset.industry)));
document.querySelector("#portal-reset-search").addEventListener("click", () => { portalKeyword.value = ""; portalIndustry.value = ""; portalLocation.value = ""; Object.assign(portalState, { keyword: "", industry: "", location: "" }); renderPublicJobs(); });
document.querySelector("#portal-login").addEventListener("click", () => roleDialog.showModal());
document.querySelectorAll("[data-portal-action]").forEach((button) => button.addEventListener("click", () => button.dataset.portalAction === "employer" ? openEmployerAuth() : openSeekerDialog("register")));
document.querySelectorAll("[data-role-choice]").forEach((button) => button.addEventListener("click", () => { roleDialog.close(); button.dataset.roleChoice === "employer" ? openEmployerAuth() : openSeekerDialog("login"); }));
document.querySelectorAll("[data-seeker-tab]").forEach((button) => button.addEventListener("click", () => switchSeekerTab(button.dataset.seekerTab)));
document.querySelector("#seeker-register-submit").addEventListener("click", () => {
  const profile = { name: document.querySelector("#seeker-name").value.trim(), email: document.querySelector("#seeker-email").value.trim(), target: document.querySelector("#seeker-target").value.trim(), city: document.querySelector("#seeker-city").value };
  if (!profile.name || !profile.email || !profile.target || !profile.email.includes("@")) return showSeekerError("请填写姓名、有效邮箱和期望职位。");
  localStorage.setItem("hireflow.seeker_profile", JSON.stringify(profile));
  completeSeekerSession(profile);
});
document.querySelector("#seeker-login-submit").addEventListener("click", () => {
  const email = document.querySelector("#seeker-login-email").value.trim();
  const code = document.querySelector("#seeker-login-code").value.trim();
  if (!email.includes("@") || code !== "123456") return showSeekerError("请输入有效邮箱；本地演示验证码为 123456。");
  const stored = JSON.parse(localStorage.getItem("hireflow.seeker_profile") || "null");
  completeSeekerSession(stored?.email === email ? stored : { email, name: email.split("@")[0] });
});
portalJobGrid.addEventListener("click", (event) => { const card = event.target.closest("[data-public-job]"); if (card) openJobDetail(card.dataset.publicJob); });
portalJobGrid.addEventListener("keydown", (event) => { if (["Enter", " "].includes(event.key)) { const card = event.target.closest("[data-public-job]"); if (card) { event.preventDefault(); openJobDetail(card.dataset.publicJob); } } });
document.querySelector("#job-detail-close").addEventListener("click", () => jobDetailDialog.close());
document.querySelector("#job-detail-content").addEventListener("click", (event) => { if (event.target.closest("[data-close-job]")) jobDetailDialog.close(); if (event.target.closest("[data-apply-job]")) { jobDetailDialog.close(); openSeekerDialog("register"); } });

const existingSeekerSession = JSON.parse(sessionStorage.getItem("hireflow.seeker_session") || "null");
if (existingSeekerSession) document.querySelector("#portal-login").textContent = `你好，${existingSeekerSession.name}`;
renderPublicJobs();
