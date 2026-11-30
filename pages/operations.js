const operationDialog = document.querySelector("#operation-dialog");
const operationError = document.querySelector("#operation-error");
const operationState = { jobs: [], candidates: [], users: [], applications: [], offers: [], interviews: [], notifications: [], rounds: [] };
const viewState = { jobPage: 1, candidatePage: 1, pageSize: 4, calendarStart: startOfWeek(new Date()) };
let draggedApplicationId = null;

const applicationTransitions = {
  applied: ["screening", "rejected", "withdrawn"],
  screening: ["interview", "rejected", "withdrawn"],
  interview: ["offer", "rejected", "withdrawn"],
  offer: ["hired", "rejected", "withdrawn"],
  hired: [], rejected: [], withdrawn: [],
};
const offerTransitions = { draft: ["sent", "withdrawn"], sent: ["accepted", "declined", "withdrawn"], accepted: [], declined: [], withdrawn: [] };
const stageNames = { applied: "已申请", screening: "筛选中", interview: "面试中", offer: "Offer", hired: "已录用", rejected: "已拒绝", withdrawn: "已撤回" };
const offerNames = { draft: "草稿", sent: "已发送", accepted: "已接受", declined: "已拒绝", withdrawn: "已撤回" };

function operationToken() { return staticPreview ? "demo" : localStorage.getItem("hireflow.access_token"); }
function escapeHtml(value) { return String(value ?? "").replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char]); }
function setOperationError(message) { operationError.textContent = message; operationError.style.display = "block"; }
function clearOperationError() { operationError.style.display = "none"; }
function operationToast(message) { const box = document.querySelector("#toast"); box.textContent = message; box.classList.add("show"); window.setTimeout(() => box.classList.remove("show"), 2600); }

async function operationApi(path, options = {}) {
  if (staticPreview) return window.hireflowDemo.request(path, options);
  return api(path, options);
}

function byId(items, id) { return items.find((item) => item.id === id); }
function jobName(id) { return byId(operationState.jobs, id)?.title || id; }
function candidateName(id) { return byId(operationState.candidates, id)?.full_name || id; }
function selectOptions(items, label) { return items.map((item) => `<option value="${escapeHtml(item.id)}">${escapeHtml(label(item))}</option>`).join(""); }
function startOfWeek(value) { const date = new Date(value); date.setHours(0, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return date; }
function dateKey(value) { const date = new Date(value); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`; }
function localDateInput(value) { return dateKey(value); }

async function refreshOperationState() {
  const resources = [
    ["jobs", "/v1/jobs"], ["candidates", "/v1/candidates"], ["users", "/v1/users"],
    ["applications", "/v1/applications"], ["offers", "/v1/offers"], ["interviews", "/v1/interviews"],
    ["notifications", "/v1/notifications"],
  ];
  const results = await Promise.allSettled(resources.map(([, path]) => operationApi(path)));
  results.forEach((result, index) => { if (result.status === "fulfilled") operationState[resources[index][0]] = result.value; });
}

async function loadRounds(jobId) {
  operationState.rounds = jobId ? await operationApi(`/v1/jobs/${jobId}/rounds`) : [];
  const select = document.querySelector("#schedule-round");
  select.innerHTML = '<option value="">不指定轮次</option>' + selectOptions(operationState.rounds, (round) => `${round.sequence}. ${round.name} · ${round.duration_minutes} 分钟`);
}

function populateCoreSelects() {
  const jobOptions = selectOptions(operationState.jobs, (job) => `${job.title} · ${job.status}`);
  const candidateOptions = selectOptions(operationState.candidates, (candidate) => `${candidate.full_name} · ${candidate.email}`);
  document.querySelector("#application-job").innerHTML = jobOptions;
  document.querySelector("#application-candidate").innerHTML = candidateOptions;
  document.querySelector("#round-job").innerHTML = jobOptions;
  document.querySelector("#schedule-job").innerHTML = jobOptions;
  document.querySelector("#schedule-candidate").innerHTML = candidateOptions;
  document.querySelector("#schedule-interviewer").innerHTML = selectOptions(operationState.users, (user) => `${user.display_name} · ${user.role}`);
  document.querySelector("#schedule-application").innerHTML = '<option value="">不关联 ATS 申请</option>' + selectOptions(operationState.applications, (item) => `${candidateName(item.candidate_id)} · ${jobName(item.job_id)} · ${stageNames[item.stage]}`);
  document.querySelector("#stage-application").innerHTML = selectOptions(operationState.applications, (item) => `${candidateName(item.candidate_id)} · ${jobName(item.job_id)} · ${stageNames[item.stage]}`);
  document.querySelector("#offer-application").innerHTML = selectOptions(operationState.applications.filter((item) => item.stage === "offer"), (item) => `${candidateName(item.candidate_id)} · ${jobName(item.job_id)}`);
  document.querySelector("#offer-status-offer").innerHTML = selectOptions(operationState.offers, (item) => `${candidateName(byId(operationState.applications, item.application_id)?.candidate_id)} · ${offerNames[item.status]}`);
  document.querySelector("#scorecard-interview").innerHTML = selectOptions(operationState.interviews, (item) => `${item.candidate_name} · ${item.job_title} · ${new Date(item.starts_at).toLocaleString("zh-CN")}`);
}

function fillStageTargets() {
  const application = byId(operationState.applications, document.querySelector("#stage-application").value);
  const targets = application ? applicationTransitions[application.stage] : [];
  document.querySelector("#stage-target").innerHTML = targets.map((stage) => `<option value="${stage}">${stageNames[stage]}</option>`).join("");
}

function fillOfferTargets() {
  const offer = byId(operationState.offers, document.querySelector("#offer-status-offer").value);
  const targets = offer ? offerTransitions[offer.status] : [];
  document.querySelector("#offer-status-target").innerHTML = targets.map((status) => `<option value="${status}">${offerNames[status]}</option>`).join("");
}

async function openOperation(kind, selectedId = null) {
  if (staticPreview) { operationToast("这是演示数据；创建或修改请在本地运行完整服务。"); return; }
  if (!operationToken()) { document.querySelector("#open-auth").click(); operationToast("请先连接招聘团队"); return; }
  clearOperationError();
  document.querySelectorAll(".operation-view").forEach((view) => view.classList.add("hidden"));
  const view = document.querySelector(`#${kind}-view`);
  if (!view) return;
  view.classList.remove("hidden");
  const titles = {
    job: ["NEW JOB", "新建招聘职位"], candidate: ["NEW CANDIDATE", "录入候选人"], schedule: ["SCHEDULE INTERVIEW", "安排面试"],
    application: ["NEW APPLICATION", "启动招聘申请"], stage: ["PIPELINE TRANSITION", "推进申请阶段"], round: ["INTERVIEW PLAN", "配置面试轮次"],
    scorecard: ["STRUCTURED FEEDBACK", "填写面试评分卡"], offer: ["DRAFT OFFER", "起草 Offer"], "offer-status": ["OFFER TRANSITION", "更新 Offer 状态"],
  };
  document.querySelector("#operation-kicker").textContent = titles[kind][0];
  document.querySelector("#operation-title").textContent = titles[kind][1];
  try {
    await refreshOperationState();
    populateCoreSelects();
    if (kind === "job") document.querySelector("#job-manager").innerHTML = '<option value="">暂不指定</option>' + selectOptions(operationState.users, (user) => `${user.display_name} · ${user.role}`);
    if (kind === "round" && !operationState.jobs.length) throw new Error("请先至少创建一个职位。");
    if (["application", "schedule"].includes(kind) && (!operationState.jobs.length || !operationState.candidates.length)) throw new Error("请先至少创建一位候选人和一个职位。");
    if (kind === "schedule") {
      if (!operationState.users.length) throw new Error("请先创建面试官用户。");
      await loadRounds(document.querySelector("#schedule-job").value);
    }
    if (kind === "stage") {
      if (!operationState.applications.length) throw new Error("暂无可推进的申请。");
      if (selectedId) document.querySelector("#stage-application").value = selectedId;
      fillStageTargets();
      if (!document.querySelector("#stage-target").options.length) throw new Error("该申请已处于终态，不能继续推进。");
    }
    if (kind === "offer" && !operationState.applications.some((item) => item.stage === "offer")) throw new Error("请先将申请推进到 Offer 阶段。");
    if (kind === "offer-status") {
      if (!operationState.offers.length) throw new Error("暂无可更新的 Offer。");
      if (selectedId) document.querySelector("#offer-status-offer").value = selectedId;
      fillOfferTargets();
      if (!document.querySelector("#offer-status-target").options.length) throw new Error("该 Offer 已处于终态。");
    }
    if (kind === "scorecard" && !operationState.interviews.length) throw new Error("暂无可填写评分卡的面试。");
    operationDialog.showModal();
  } catch (error) { operationToast(error.message); }
}

async function completeOperation(successMessage, action) {
  clearOperationError();
  try {
    await action();
    operationDialog.close();
    await Promise.all([loadOverview(), loadRecords()]);
    operationToast(successMessage);
  } catch (error) {
    const conflict = error.status === 409 ? `并发或状态冲突：${error.message}（409 Conflict）` : error.message;
    setOperationError(conflict);
  }
}

async function transitionApplication(applicationId, targetStage, reason = null) {
  const item = byId(operationState.applications, applicationId);
  if (!item) throw new Error("申请不存在或已刷新，请重新加载后再试。");
  if (!applicationTransitions[item.stage].includes(targetStage)) {
    throw new Error(`不能从“${stageNames[item.stage]}”直接流转到“${stageNames[targetStage]}”。`);
  }
  await operationApi(`/v1/applications/${item.id}/stage`, {
    method: "POST",
    body: JSON.stringify({ stage: targetStage, version: item.version, reason }),
  });
  await Promise.all([loadOverview(), loadRecords()]);
}

function renderSimpleRecords(target, items, primary, secondary, pageKey, pageLabel) {
  const container = document.querySelector(target);
  if (!items.length) { container.className = "record-list empty-state"; container.innerHTML = "<p>暂无数据，使用上方快捷操作开始创建。</p>"; return; }
  const totalPages = Math.max(1, Math.ceil(items.length / viewState.pageSize));
  viewState[pageKey] = Math.min(viewState[pageKey], totalPages);
  const start = (viewState[pageKey] - 1) * viewState.pageSize;
  container.className = "record-list";
  container.innerHTML = items.slice(start, start + viewState.pageSize).map((item) => `<div class="record-row"><span><strong>${escapeHtml(primary(item))}</strong><small>${escapeHtml(secondary(item))}</small></span><b>›</b></div>`).join("");
  document.querySelector(`#${pageLabel}-page`).textContent = `第 ${viewState[pageKey]} / ${totalPages} 页`;
  document.querySelector(`#${pageLabel}-prev`).disabled = viewState[pageKey] <= 1;
  document.querySelector(`#${pageLabel}-next`).disabled = viewState[pageKey] >= totalPages;
}

function filteredJobs() {
  const q = document.querySelector("#job-search").value.trim().toLowerCase();
  const status = document.querySelector("#job-status-filter").value;
  return operationState.jobs.filter((item) => (!q || item.title.toLowerCase().includes(q)) && (!status || item.status === status));
}

function filteredCandidates() {
  const q = document.querySelector("#candidate-search").value.trim().toLowerCase();
  return operationState.candidates.filter((item) => !q || [item.full_name, item.email, item.phone].some((value) => String(value || "").toLowerCase().includes(q)));
}

function renderDirectoryLists() {
  renderSimpleRecords("#job-list", filteredJobs(), (job) => job.title, (job) => `状态：${job.status}`, "jobPage", "job");
  renderSimpleRecords("#candidate-list", filteredCandidates(), (candidate) => candidate.full_name, (candidate) => candidate.email, "candidatePage", "candidate");
}

function renderPipeline() {
  const container = document.querySelector("#application-list");
  const q = document.querySelector("#application-search").value.trim().toLowerCase();
  const selectedStage = document.querySelector("#application-stage-filter").value;
  const applications = operationState.applications.filter((item) => {
    const matchesQuery = !q || candidateName(item.candidate_id).toLowerCase().includes(q) || jobName(item.job_id).toLowerCase().includes(q);
    return matchesQuery && (!selectedStage || item.stage === selectedStage);
  });
  if (!operationState.applications.length) { container.className = "kanban-board empty-state"; container.innerHTML = "<p>暂无申请，关联职位与候选人后启动流程。</p>"; }
  else {
    container.className = "kanban-board";
    const stages = selectedStage ? [selectedStage] : Object.keys(stageNames);
    container.innerHTML = stages.map((stage) => {
      const items = applications.filter((item) => item.stage === stage);
      return `<section class="kanban-column" data-stage="${stage}"><header><span>${escapeHtml(stageNames[stage])}</span><b>${items.length}</b></header><div class="kanban-cards">${items.length ? items.map((item) => `<article class="kanban-card" data-application-card="${item.id}" draggable="${!staticPreview && applicationTransitions[item.stage].length ? "true" : "false"}"><button data-application-detail="${item.id}"><strong>${escapeHtml(candidateName(item.candidate_id))}</strong><small>${escapeHtml(jobName(item.job_id))}</small><time>${escapeHtml(new Date(item.updated_at).toLocaleDateString("zh-CN"))}</time></button>${!staticPreview && applicationTransitions[item.stage].length ? `<button class="kanban-advance" data-advance="${item.id}">推进 →</button>` : ""}</article>`).join("") : '<p class="kanban-empty">暂无申请</p>'}</div></section>`;
    }).join("");
  }
  const offers = document.querySelector("#offer-list");
  if (!operationState.offers.length) { offers.className = "record-list empty-state"; offers.innerHTML = "<p>暂无 Offer，申请进入 Offer 阶段后可起草。</p>"; return; }
  offers.className = "record-list";
  offers.innerHTML = operationState.offers.map((item) => { const app = byId(operationState.applications, item.application_id); return `<div class="record-row"><span><strong>${escapeHtml(candidateName(app?.candidate_id))}<em class="stage-pill">${escapeHtml(offerNames[item.status])}</em></strong><small>${escapeHtml((item.salary_amount / 100).toLocaleString("zh-CN"))} ${escapeHtml(item.currency)} · v${item.version}</small></span><span class="record-actions"><button class="record-action" data-offer-detail="${item.id}">详情</button>${!staticPreview && offerTransitions[item.status].length ? `<button class="record-action" data-offer-action="${item.id}">更新</button>` : ""}</span></div>`; }).join("");
}

function renderNotifications() {
  const container = document.querySelector("#notification-list");
  if (!operationState.notifications.length) { container.className = "record-list empty-state"; container.innerHTML = "<p>暂无通知；业务事件消费后会在这里展示。</p>"; return; }
  container.className = "record-list notification-list";
  container.innerHTML = operationState.notifications.map((item) => `<div class="notification-row ${item.read_at ? "" : "unread"}"><span class="notification-dot"></span><span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.content)}</small></span><span class="notification-meta"><time>${escapeHtml(new Date(item.created_at).toLocaleString("zh-CN"))}</time>${item.read_at ? '<em>已读</em>' : `<button type="button" data-notification-read="${item.id}">标为已读</button>`}</span></div>`).join("");
}

function renderInterviewCalendar() {
  const container = document.querySelector("#interview-list");
  document.querySelector("#calendar-date").value = localDateInput(viewState.calendarStart);
  const days = Array.from({ length: 7 }, (_, index) => { const day = new Date(viewState.calendarStart); day.setDate(day.getDate() + index); return day; });
  container.className = "calendar-grid";
  container.innerHTML = days.map((day) => {
    const items = operationState.interviews.filter((item) => dateKey(item.starts_at) === dateKey(day));
    const isToday = dateKey(day) === dateKey(new Date());
    return `<section class="calendar-day ${isToday ? "today" : ""}"><header><span>${new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(day)}</span><strong>${day.getDate()}</strong></header><div>${items.length ? items.map((item) => `<button class="calendar-event" data-interview-detail="${item.id}"><time>${new Intl.DateTimeFormat("zh-CN", { hour: "2-digit", minute: "2-digit" }).format(new Date(item.starts_at))}</time><strong>${escapeHtml(item.candidate_name)}</strong><small>${escapeHtml(item.job_title)}</small></button>`).join("") : '<p class="calendar-empty">无面试</p>'}</div></section>`;
  }).join("");
}

function detailField(label, value) { return `<div class="detail-field"><span>${escapeHtml(label)}</span><strong>${escapeHtml(value ?? "—")}</strong></div>`; }
function timelineRows(rows, fromKey, toKey, labels) {
  if (!rows.length) return '<div class="empty-state compact"><p>暂无审计记录</p></div>';
  return rows.map((row) => `<div class="timeline-item"><span class="timeline-marker"></span><div><strong>${escapeHtml(row[fromKey] ? labels[row[fromKey]] || row[fromKey] : "创建")} → ${escapeHtml(labels[row[toKey]] || row[toKey])}</strong><p>${escapeHtml(row.reason || "状态变更已记录")}</p><time>${escapeHtml(new Date(row.created_at).toLocaleString("zh-CN"))} · 操作者 ${escapeHtml(row.actor_id)}</time></div></div>`).join("");
}

function openDetailPanel(kicker, title, summary, timeline) {
  document.querySelector("#detail-kicker").textContent = kicker;
  document.querySelector("#detail-title").textContent = title;
  document.querySelector("#detail-summary").innerHTML = summary;
  document.querySelector("#audit-timeline").innerHTML = timeline;
  const panel = document.querySelector("#ats-detail");
  panel.classList.remove("hidden");
  document.querySelector("#detail-backdrop").classList.remove("hidden");
  document.body.classList.add("drawer-open");
}

function closeDetailPanel() {
  document.querySelector("#ats-detail").classList.add("hidden");
  document.querySelector("#detail-backdrop").classList.add("hidden");
  document.body.classList.remove("drawer-open");
}

async function showApplicationDetail(applicationId) {
  try {
    const item = byId(operationState.applications, applicationId);
    if (!item) throw new Error("申请不存在或已刷新");
    const [audits, rounds] = await Promise.all([operationApi(`/v1/applications/${item.id}/audit`), operationApi(`/v1/jobs/${item.job_id}/rounds`)]);
    const summary = `<div class="detail-identity"><span class="detail-avatar">${escapeHtml(candidateName(item.candidate_id).slice(0, 1))}</span><div><p>候选人</p><h4>${escapeHtml(candidateName(item.candidate_id))}</h4><small>${escapeHtml(jobName(item.job_id))}</small></div><em class="stage-pill">${escapeHtml(stageNames[item.stage])}</em></div><div class="detail-fields">${detailField("申请 ID", item.id)}${detailField("版本", `v${item.version}`)}${detailField("创建时间", new Date(item.created_at).toLocaleString("zh-CN"))}${detailField("更新时间", new Date(item.updated_at).toLocaleString("zh-CN"))}${detailField("面试轮次", rounds.length ? rounds.map((round) => `${round.sequence}. ${round.name}`).join(" / ") : "尚未配置")}</div>`;
    openDetailPanel("APPLICATION DETAIL", `${candidateName(item.candidate_id)} · 申请详情`, summary, timelineRows(audits, "from_stage", "to_stage", stageNames));
  } catch (error) { operationToast(error.message); }
}

async function showOfferDetail(offerId) {
  try {
    const item = byId(operationState.offers, offerId); const application = byId(operationState.applications, item?.application_id);
    if (!item) throw new Error("Offer 不存在或已刷新");
    const audits = await operationApi(`/v1/offers/${item.id}/audit`);
    const summary = `<div class="detail-identity"><span class="detail-avatar">¥</span><div><p>Offer 对象</p><h4>${escapeHtml(candidateName(application?.candidate_id))}</h4><small>${escapeHtml(jobName(application?.job_id))}</small></div><em class="stage-pill">${escapeHtml(offerNames[item.status])}</em></div><div class="detail-fields">${detailField("Offer ID", item.id)}${detailField("薪资", `${(item.salary_amount / 100).toLocaleString("zh-CN")} ${item.currency}`)}${detailField("版本", `v${item.version}`)}${detailField("入职日期", item.start_date || "未设置")}${detailField("有效期", item.expires_at ? new Date(item.expires_at).toLocaleString("zh-CN") : "未设置")}</div>`;
    openDetailPanel("OFFER DETAIL", `${candidateName(application?.candidate_id)} · Offer 详情`, summary, timelineRows(audits, "from_status", "to_status", offerNames));
  } catch (error) { operationToast(error.message); }
}

async function showInterviewDetail(interviewId) {
  try {
    const [item, audits, scorecards] = await Promise.all([operationApi(`/v1/interviews/${interviewId}`), operationApi(`/v1/interviews/${interviewId}/audit`), operationApi(`/v1/interviews/${interviewId}/scorecards`)]);
    const summary = `<div class="detail-identity"><span class="detail-avatar">◫</span><div><p>面试安排</p><h4>${escapeHtml(candidateName(item.candidate_id))}</h4><small>${escapeHtml(jobName(item.job_id))}</small></div><em class="stage-pill">${escapeHtml(item.status)}</em></div><div class="detail-fields">${detailField("开始", new Date(item.starts_at).toLocaleString("zh-CN"))}${detailField("结束", new Date(item.ends_at).toLocaleString("zh-CN"))}${detailField("版本", `v${item.version}`)}${detailField("评分卡", scorecards.length ? scorecards.map((score) => `${score.overall_score}/5 · ${score.recommendation}${score.submitted_at ? "（已提交）" : "（草稿）"}`).join(" / ") : "尚未填写")}${detailField("会议地址", item.meeting_url || "未设置")}</div>`;
    const statusLabels = { scheduled: "已安排", confirmed: "已确认", cancelled: "已取消", completed: "已完成" };
    openDetailPanel("INTERVIEW DETAIL", `${candidateName(item.candidate_id)} · 面试详情`, summary, timelineRows(audits, "from_status", "to_status", statusLabels));
  } catch (error) { operationToast(error.message); }
}

async function loadRecords() {
  if (!operationToken()) return;
  try {
    await refreshOperationState();
    renderDirectoryLists();
    renderPipeline();
    renderNotifications();
    renderInterviewCalendar();
  } catch (_) { /* dashboard handles expired sessions */ }
}

const previewActionTargets = { job: "jobs", candidate: "candidate-section", schedule: "schedule", application: "pipeline" };
document.querySelectorAll(".quick-action,.mini-action").forEach((button) => button.addEventListener("click", () => {
  if (staticPreview && button.classList.contains("quick-action")) {
    showWorkbenchSection(previewActionTargets[button.dataset.operation]);
    return;
  }
  openOperation(button.dataset.operation);
}));
document.addEventListener("click", (event) => {
  const advance = event.target.closest("[data-advance]");
  const offerAction = event.target.closest("[data-offer-action]");
  const applicationDetail = event.target.closest("[data-application-detail]");
  const offerDetail = event.target.closest("[data-offer-detail]");
  const interviewDetail = event.target.closest("[data-interview-detail]");
  const notificationRead = event.target.closest("[data-notification-read]");
  if (advance) openOperation("stage", advance.dataset.advance);
  if (offerAction) openOperation("offer-status", offerAction.dataset.offerAction);
  if (applicationDetail) showApplicationDetail(applicationDetail.dataset.applicationDetail);
  if (offerDetail) showOfferDetail(offerDetail.dataset.offerDetail);
  if (interviewDetail) showInterviewDetail(interviewDetail.dataset.interviewDetail);
  if (notificationRead) {
    operationApi(`/v1/notifications/${notificationRead.dataset.notificationRead}/read`, { method: "PATCH" })
      .then(() => Promise.all([loadOverview(), loadRecords()]))
      .then(() => operationToast("通知已标记为已读"))
      .catch((error) => operationToast(error.message));
  }
});
document.addEventListener("dragstart", (event) => {
  const card = event.target.closest("[data-application-card]");
  if (!card || card.getAttribute("draggable") !== "true") return;
  draggedApplicationId = card.dataset.applicationCard;
  card.classList.add("dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggedApplicationId);
});
document.addEventListener("dragover", (event) => {
  const column = event.target.closest(".kanban-column[data-stage]");
  const item = byId(operationState.applications, draggedApplicationId);
  if (!column || !item) return;
  const allowed = applicationTransitions[item.stage].includes(column.dataset.stage);
  column.classList.toggle("drop-target", allowed);
  column.classList.toggle("drop-blocked", !allowed && column.dataset.stage !== item.stage);
  if (allowed) { event.preventDefault(); event.dataTransfer.dropEffect = "move"; }
});
document.addEventListener("dragleave", (event) => {
  const column = event.target.closest(".kanban-column[data-stage]");
  if (column && !column.contains(event.relatedTarget)) column.classList.remove("drop-target", "drop-blocked");
});
document.addEventListener("drop", async (event) => {
  const column = event.target.closest(".kanban-column[data-stage]");
  const applicationId = draggedApplicationId || event.dataTransfer.getData("text/plain");
  if (!column || !applicationId) return;
  event.preventDefault();
  document.querySelectorAll(".kanban-column").forEach((item) => item.classList.remove("drop-target", "drop-blocked"));
  try {
    await transitionApplication(applicationId, column.dataset.stage, "招聘人员通过看板拖拽流转");
    operationToast(`申请已流转至“${stageNames[column.dataset.stage]}”`);
  } catch (error) {
    operationToast(error.status === 409 ? `阶段已被其他操作更新（409 Conflict）：${error.message}` : error.message);
  } finally { draggedApplicationId = null; }
});
document.addEventListener("dragend", (event) => {
  event.target.closest("[data-application-card]")?.classList.remove("dragging");
  document.querySelectorAll(".kanban-column").forEach((item) => item.classList.remove("drop-target", "drop-blocked"));
  draggedApplicationId = null;
});
document.querySelector("#detail-close").addEventListener("click", closeDetailPanel);
document.querySelector("#detail-backdrop").addEventListener("click", closeDetailPanel);
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDetailPanel(); });

[["job-search", "input"], ["job-status-filter", "change"]].forEach(([id, name]) => document.querySelector(`#${id}`).addEventListener(name, () => { viewState.jobPage = 1; renderDirectoryLists(); }));
document.querySelector("#candidate-search").addEventListener("input", () => { viewState.candidatePage = 1; renderDirectoryLists(); });
[["job-prev", -1], ["job-next", 1]].forEach(([id, delta]) => document.querySelector(`#${id}`).addEventListener("click", () => { viewState.jobPage += delta; renderDirectoryLists(); }));
[["candidate-prev", -1], ["candidate-next", 1]].forEach(([id, delta]) => document.querySelector(`#${id}`).addEventListener("click", () => { viewState.candidatePage += delta; renderDirectoryLists(); }));
document.querySelector("#application-search").addEventListener("input", renderPipeline);
document.querySelector("#application-stage-filter").addEventListener("change", renderPipeline);
document.querySelector("#calendar-date").addEventListener("change", (event) => { viewState.calendarStart = startOfWeek(new Date(`${event.target.value}T00:00:00`)); renderInterviewCalendar(); });
document.querySelector("#calendar-prev").addEventListener("click", () => { viewState.calendarStart.setDate(viewState.calendarStart.getDate() - 7); renderInterviewCalendar(); });
document.querySelector("#calendar-next").addEventListener("click", () => { viewState.calendarStart.setDate(viewState.calendarStart.getDate() + 7); renderInterviewCalendar(); });
document.querySelector("#calendar-today").addEventListener("click", () => { viewState.calendarStart = startOfWeek(new Date()); renderInterviewCalendar(); });
document.querySelector("#notification-read-all").addEventListener("click", async () => {
  try {
    const result = await operationApi("/v1/notifications/read-all", { method: "POST" });
    await Promise.all([loadOverview(), loadRecords()]);
    operationToast(`${result.updated} 条通知已标记为已读`);
  } catch (error) { operationToast(error.message); }
});

document.querySelector("#job-submit").addEventListener("click", () => completeOperation("职位已创建", () => operationApi("/v1/jobs", { method: "POST", body: JSON.stringify({ title: document.querySelector("#job-title").value.trim(), hiring_manager_id: document.querySelector("#job-manager").value || null }) })));
document.querySelector("#candidate-submit").addEventListener("click", () => completeOperation("候选人已录入", () => operationApi("/v1/candidates", { method: "POST", body: JSON.stringify({ full_name: document.querySelector("#candidate-name").value.trim(), email: document.querySelector("#candidate-email").value.trim(), phone: document.querySelector("#candidate-phone").value.trim() || null }) })));
document.querySelector("#application-submit").addEventListener("click", () => completeOperation("申请已创建，ATS 流程已启动", () => operationApi("/v1/applications", { method: "POST", body: JSON.stringify({ job_id: document.querySelector("#application-job").value, candidate_id: document.querySelector("#application-candidate").value }) })));
document.querySelector("#stage-application").addEventListener("change", fillStageTargets);
document.querySelector("#stage-submit").addEventListener("click", () => completeOperation("申请阶段已更新并写入审计", () => { const item = byId(operationState.applications, document.querySelector("#stage-application").value); return operationApi(`/v1/applications/${item.id}/stage`, { method: "POST", body: JSON.stringify({ stage: document.querySelector("#stage-target").value, version: item.version, reason: document.querySelector("#stage-reason").value.trim() || null }) }); }));
document.querySelector("#round-submit").addEventListener("click", () => completeOperation("面试轮次已创建", () => { const criteria = document.querySelector("#round-criteria").value.split(",").map((value) => value.trim()).filter(Boolean).map((name) => ({ name })); return operationApi(`/v1/jobs/${document.querySelector("#round-job").value}/rounds`, { method: "POST", body: JSON.stringify({ name: document.querySelector("#round-name").value.trim(), sequence: Number(document.querySelector("#round-sequence").value), duration_minutes: Number(document.querySelector("#round-duration").value), criteria }) }); }));

document.querySelector("#schedule-job").addEventListener("change", (event) => loadRounds(event.target.value).catch((error) => setOperationError(error.message)));
document.querySelector("#schedule-application").addEventListener("change", async (event) => { const item = byId(operationState.applications, event.target.value); if (!item) return; document.querySelector("#schedule-candidate").value = item.candidate_id; document.querySelector("#schedule-job").value = item.job_id; await loadRounds(item.job_id); });
document.querySelector("#suggest-submit").addEventListener("click", async () => {
  clearOperationError();
  try {
    const startsAt = new Date(document.querySelector("#availability-start").value); const endsAt = new Date(document.querySelector("#availability-end").value);
    if (Number.isNaN(startsAt.valueOf()) || Number.isNaN(endsAt.valueOf())) throw new Error("请先填写双方可用的开始与结束时间。");
    const candidateId = document.querySelector("#schedule-candidate").value; const interviewerId = document.querySelector("#schedule-interviewer").value;
    await operationApi(`/v1/candidates/${candidateId}/availability`, { method: "POST", body: JSON.stringify({ starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() }) });
    await operationApi(`/v1/interviewers/${interviewerId}/availability`, { method: "POST", body: JSON.stringify({ starts_at: startsAt.toISOString(), ends_at: endsAt.toISOString() }) });
    const round = byId(operationState.rounds, document.querySelector("#schedule-round").value);
    const suggestion = await operationApi("/v1/scheduling/suggestions", { method: "POST", body: JSON.stringify({ candidate_id: candidateId, interviewer_id: interviewerId, duration_minutes: round?.duration_minutes || 30 }) });
    document.querySelector("#schedule-start").value = new Date(suggestion.starts_at).toISOString().slice(0, 16); document.querySelector("#schedule-end").value = new Date(suggestion.ends_at).toISOString().slice(0, 16);
    operationToast("已计算最早共同可用时段；它尚未被预占。");
  } catch (error) { setOperationError(error.message); }
});
document.querySelector("#schedule-submit").addEventListener("click", () => completeOperation("面试已安排，通知正在异步投递", () => operationApi("/v1/interviews", { method: "POST", body: JSON.stringify({ candidate_id: document.querySelector("#schedule-candidate").value, interviewer_id: document.querySelector("#schedule-interviewer").value, job_id: document.querySelector("#schedule-job").value, application_id: document.querySelector("#schedule-application").value || null, round_id: document.querySelector("#schedule-round").value || null, starts_at: new Date(document.querySelector("#schedule-start").value).toISOString(), ends_at: new Date(document.querySelector("#schedule-end").value).toISOString(), meeting_url: document.querySelector("#schedule-url").value.trim() || null }) })));

document.querySelector("#scorecard-submit").addEventListener("click", () => completeOperation("评分卡已保存", () => operationApi(`/v1/interviews/${document.querySelector("#scorecard-interview").value}/scorecard`, { method: "PUT", body: JSON.stringify({ recommendation: document.querySelector("#scorecard-recommendation").value, overall_score: Number(document.querySelector("#scorecard-score").value), summary: document.querySelector("#scorecard-summary").value.trim() || null, answers: {}, submit: document.querySelector("#scorecard-submit-final").checked }) })));
document.querySelector("#offer-submit").addEventListener("click", () => completeOperation("Offer 草稿已创建", () => { const expires = document.querySelector("#offer-expires").value; return operationApi("/v1/offers", { method: "POST", body: JSON.stringify({ application_id: document.querySelector("#offer-application").value, salary_amount: Math.round(Number(document.querySelector("#offer-salary").value) * 100), currency: document.querySelector("#offer-currency").value.trim().toUpperCase(), start_date: document.querySelector("#offer-start-date").value || null, expires_at: expires ? new Date(expires).toISOString() : null }) }); }));
document.querySelector("#offer-status-offer").addEventListener("change", fillOfferTargets);
document.querySelector("#offer-status-submit").addEventListener("click", () => completeOperation("Offer 状态已更新", () => { const item = byId(operationState.offers, document.querySelector("#offer-status-offer").value); return operationApi(`/v1/offers/${item.id}/status`, { method: "POST", body: JSON.stringify({ status: document.querySelector("#offer-status-target").value, version: item.version }) }); }));

document.querySelector("#login-submit").addEventListener("click", () => window.setTimeout(loadRecords, 800));
document.querySelector("#bootstrap-submit").addEventListener("click", () => window.setTimeout(loadRecords, 800));
document.querySelector("#refresh").addEventListener("click", loadRecords);
loadRecords();
