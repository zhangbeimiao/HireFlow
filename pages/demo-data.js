// Fictional data for the static GitHub Pages review. No backend or real candidate data is used.
(() => {
  const today = new Date();
  const at = (day, hour, minute = 0) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + day, hour, minute);
    return date.toISOString();
  };
  const jobs = [
    { id: "demo-job-1", title: "Python 后端工程师", status: "open" },
    { id: "demo-job-2", title: "Go 平台研发工程师", status: "open" },
    { id: "demo-job-3", title: "AI Agent 应用工程师", status: "open" },
    { id: "demo-job-4", title: "数据分析实习生", status: "open" },
    { id: "demo-job-5", title: "产品经理", status: "closed" },
    { id: "demo-job-6", title: "前端开发工程师", status: "open" },
  ];
  const candidates = [
    { id: "demo-candidate-1", full_name: "陈若宁", email: "ruoning@example.com", phone: "" },
    { id: "demo-candidate-2", full_name: "林致远", email: "zhiyuan@example.com", phone: "" },
    { id: "demo-candidate-3", full_name: "周一帆", email: "yifan@example.com", phone: "" },
    { id: "demo-candidate-4", full_name: "许知微", email: "zhiwei@example.com", phone: "" },
    { id: "demo-candidate-5", full_name: "沈嘉宁", email: "jianing@example.com", phone: "" },
    { id: "demo-candidate-6", full_name: "顾明哲", email: "mingzhe@example.com", phone: "" },
    { id: "demo-candidate-7", full_name: "唐雨晴", email: "yuqing@example.com", phone: "" },
    { id: "demo-candidate-8", full_name: "陆思齐", email: "siqi@example.com", phone: "" },
  ];
  const application = (id, candidate, job, stage, day, version = 1) => ({
    id: `demo-app-${id}`, candidate_id: `demo-candidate-${candidate}`,
    job_id: `demo-job-${job}`, stage, version,
    created_at: at(day - 4, 10), updated_at: at(day, 14),
  });
  const applications = [
    application(1, 1, 1, "interview", -1, 3),
    application(2, 2, 2, "screening", -2, 2),
    application(3, 3, 3, "offer", -1, 4),
    application(4, 4, 1, "applied", 0),
    application(5, 5, 4, "hired", -5, 5),
    application(6, 6, 6, "interview", 0, 3),
    application(7, 7, 2, "rejected", -3, 3),
    application(8, 8, 4, "withdrawn", -4, 2),
  ];
  const offers = [
    { id: "demo-offer-1", application_id: "demo-app-3", status: "sent", salary_amount: 3200000, currency: "CNY", version: 2, start_date: "2027-03-01", expires_at: at(7, 18) },
    { id: "demo-offer-2", application_id: "demo-app-5", status: "accepted", salary_amount: 1800000, currency: "CNY", version: 3, start_date: "2027-01-05", expires_at: at(5, 18) },
  ];
  const interviews = [
    { id: "demo-interview-1", candidate_id: "demo-candidate-1", candidate_name: "陈若宁", job_id: "demo-job-1", job_title: "Python 后端工程师", starts_at: at(0, 15), ends_at: at(0, 16), status: "scheduled", version: 1, meeting_url: "https://meeting.example.com/demo-1" },
    { id: "demo-interview-2", candidate_id: "demo-candidate-6", candidate_name: "顾明哲", job_id: "demo-job-6", job_title: "前端开发工程师", starts_at: at(1, 10), ends_at: at(1, 11), status: "confirmed", version: 2, meeting_url: "https://meeting.example.com/demo-2" },
    { id: "demo-interview-3", candidate_id: "demo-candidate-3", candidate_name: "周一帆", job_id: "demo-job-3", job_title: "AI Agent 应用工程师", starts_at: at(2, 14), ends_at: at(2, 15), status: "scheduled", version: 1, meeting_url: "https://meeting.example.com/demo-3" },
  ];
  const notifications = [
    { id: "demo-note-1", title: "面试已安排", content: "陈若宁的 Python 后端工程师面试已安排，请提前查看日历。", created_at: at(0, 9), read_at: null },
    { id: "demo-note-2", title: "Offer 已发送", content: "周一帆的 Offer 已发送，等待候选人回复。", created_at: at(-1, 17), read_at: null },
    { id: "demo-note-3", title: "申请进入筛选阶段", content: "林致远的申请已进入筛选阶段。", created_at: at(-2, 11), read_at: at(-1, 9) },
    { id: "demo-note-4", title: "Offer 已接受", content: "沈嘉宁已接受 Offer，关联申请进入已录用阶段。", created_at: at(-5, 16), read_at: at(-4, 9) },
  ];
  const rounds = [{ id: "demo-round-1", job_id: "demo-job-1", sequence: 1, name: "技术一面", duration_minutes: 60 }];
  const audits = {
    "demo-app-1": [{ from_stage: "applied", to_stage: "screening", reason: "简历初筛通过", actor_id: "招聘负责人", created_at: at(-3, 11) }, { from_stage: "screening", to_stage: "interview", reason: "安排技术面试", actor_id: "招聘负责人", created_at: at(-1, 14) }],
    "demo-app-3": [{ from_stage: "interview", to_stage: "offer", reason: "面试反馈通过", actor_id: "招聘负责人", created_at: at(-1, 14) }],
    "demo-offer-1": [{ from_status: "draft", to_status: "sent", actor_id: "招聘负责人", created_at: at(-1, 17) }],
    "demo-offer-2": [{ from_status: "sent", to_status: "accepted", actor_id: "招聘负责人", created_at: at(-5, 16) }],
    "demo-interview-2": [{ from_status: "scheduled", to_status: "confirmed", reason: "候选人确认时间", actor_id: "招聘负责人", created_at: at(-1, 12) }],
  };
  const scorecards = {
    "demo-interview-3": [{ overall_score: 4, recommendation: "hire", submitted_at: at(-1, 16) }],
  };
  const state = { jobs, candidates, users: [{ id: "demo-user-1", display_name: "招聘负责人", role: "recruiter" }], applications, offers, interviews, notifications, rounds };
  const overview = () => ({
    open_jobs: jobs.filter((job) => job.status === "open").length,
    candidates: candidates.length,
    upcoming_interviews: interviews.length,
    unread_notifications: notifications.filter((item) => !item.read_at).length,
  });
  async function request(path, options = {}) {
    const method = options.method || "GET";
    if (path === "/v1/notifications/read-all" && method === "POST") {
      const updated = notifications.filter((item) => !item.read_at).length;
      notifications.forEach((item) => { item.read_at ||= new Date().toISOString(); });
      return { updated };
    }
    const read = path.match(/^\/v1\/notifications\/(demo-note-\d+)\/read$/);
    if (read && method === "PATCH") {
      const item = notifications.find((note) => note.id === read[1]);
      if (item) item.read_at = new Date().toISOString();
      return item;
    }
    if (method !== "GET") throw new Error("静态展示版不保存业务变更，请在本地运行完整服务。");
    if (path === "/v1/dashboard/overview") return overview();
    for (const [key, route] of Object.entries({ jobs: "jobs", candidates: "candidates", users: "users", applications: "applications", offers: "offers", interviews: "interviews", notifications: "notifications" })) {
      if (path === `/v1/${route}`) return state[key];
    }
    const match = path.match(/^\/v1\/(applications|offers|interviews|jobs)\/([^/]+)(?:\/(audit|rounds|scorecards))?$/);
    if (match) {
      const [, kind, id, suffix] = match;
      if (suffix === "rounds") return rounds.filter((round) => round.job_id === id);
      if (suffix === "audit") return audits[id] || [{ from_stage: null, to_stage: state[kind]?.find((item) => item.id === id)?.stage || "scheduled", from_status: null, to_status: state[kind]?.find((item) => item.id === id)?.status || "scheduled", reason: "演示记录已创建", actor_id: "招聘负责人", created_at: at(-2, 10) }];
      if (suffix === "scorecards") return scorecards[id] || [];
      return state[kind]?.find((item) => item.id === id) || null;
    }
    throw new Error("演示数据不包含此接口。");
  }
  window.hireflowDemo = { state, overview, request };
})();
