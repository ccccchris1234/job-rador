"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { createSampleJobs } from "@/data/sampleJobs";
import { calculateMatchScore } from "@/lib/scoring";
import type {
  Job,
  JobCategory,
  JobSource,
  JobStatus,
  Preferences,
  TermLength,
  WorkMode,
} from "@/types/job";

const JOBS_STORAGE_KEY = "job-radar-jobs-v1";
const PREFERENCES_STORAGE_KEY = "job-radar-preferences-v1";

const statuses: JobStatus[] = [
  "New",
  "Saved",
  "Preparing",
  "Applied",
  "Interview",
  "Rejected",
  "Offer",
  "Closed",
];

const trackedStatuses: JobStatus[] = ["Saved", "Preparing", "Applied", "Interview", "Offer"];

const categories: JobCategory[] = [
  "Actuarial",
  "Risk",
  "Data",
  "Business Analysis",
  "Finance",
  "Banking",
  "Investment",
  "Securities",
  "Other",
];

const sources: JobSource[] = [
  "Company website",
  "Government board",
  "LinkedIn",
  "Indeed",
  "Manual entry",
  "Other",
];

const workModes: WorkMode[] = ["On-site", "Hybrid", "Remote", "Not provided"];
const termLengths: TermLength[] = ["4 months", "8 months", "Flexible", "Not provided"];

const defaultPreferences: Preferences = {
  targetTerm: "Winter 2027",
  preferredDurations: ["4 months", "8 months"],
  minimumScore: 60,
  priorityCategories: ["Actuarial", "Risk", "Data"],
};

type Tab = "dashboard" | "applications" | "settings";

type JobFormState = {
  title: string;
  company: string;
  description: string;
  location: string;
  workMode: WorkMode;
  source: JobSource;
  sourceUrl: string;
  category: JobCategory;
  postedDate: string;
  applicationDeadline: string;
  startDate: string;
  endDate: string;
  termLength: TermLength;
  pay: string;
  notes: string;
};

function localISODate() {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

function initialJobForm(): JobFormState {
  return {
    title: "",
    company: "",
    description: "",
    location: "",
    workMode: "Not provided",
    source: "Manual entry",
    sourceUrl: "",
    category: "Actuarial",
    postedDate: localISODate(),
    applicationDeadline: "",
    startDate: "2027-01-04",
    endDate: "",
    termLength: "4 months",
    pay: "",
    notes: "",
  };
}

function formatDate(value: string) {
  if (!value) return "Not provided";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

function daysUntil(value: string) {
  if (!value) return null;
  const today = new Date(`${localISODate()}T12:00:00`);
  const deadline = new Date(`${value}T12:00:00`);
  return Math.ceil((deadline.getTime() - today.getTime()) / 86_400_000);
}

function scoreClass(score: number) {
  if (score >= 85) return "scoreExcellent";
  if (score >= 70) return "scoreGood";
  return "scoreModerate";
}

function statusClass(status: JobStatus) {
  return `status${status.replace(/\s/g, "")}`;
}

export default function JobRadarApp() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [preferences, setPreferences] = useState<Preferences>(defaultPreferences);
  const [mounted, setMounted] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("dashboard");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<JobStatus | "All">("All");
  const [categoryFilter, setCategoryFilter] = useState<JobCategory | "All">("All");
  const [expandedJobId, setExpandedJobId] = useState<string | null>(null);
  const [showAddJob, setShowAddJob] = useState(false);
  const [form, setForm] = useState<JobFormState>(initialJobForm);
  const [notice, setNotice] = useState("");

  /* Browser storage is loaded after hydration, so this effect intentionally initializes state. */
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    try {
      const savedJobs = window.localStorage.getItem(JOBS_STORAGE_KEY);
      const savedPreferences = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);

      if (savedJobs) {
        setJobs(JSON.parse(savedJobs) as Job[]);
      } else {
        const samples = createSampleJobs();
        setJobs(samples);
        window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(samples));
      }

      if (savedPreferences) {
        setPreferences(JSON.parse(savedPreferences) as Preferences);
      }
    } catch {
      setJobs(createSampleJobs());
      setNotice("The browser could not read saved data, so demo data was restored.");
    } finally {
      setMounted(true);
    }
  }, []);
  /* eslint-enable react-hooks/set-state-in-effect */

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(JOBS_STORAGE_KEY, JSON.stringify(jobs));
  }, [jobs, mounted]);

  useEffect(() => {
    if (!mounted) return;
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
  }, [preferences, mounted]);

  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(""), 3500);
    return () => window.clearTimeout(timeout);
  }, [notice]);

  const stats = useMemo(() => {
    const today = localISODate();
    return {
      newToday: jobs.filter((job) => job.firstSeenDate === today).length,
      strongMatches: jobs.filter((job) => job.matchScore >= 85 && job.status !== "Closed").length,
      saved: jobs.filter((job) => job.status === "Saved" || job.status === "Preparing").length,
      activeApplications: jobs.filter((job) => job.status === "Applied" || job.status === "Interview").length,
    };
  }, [jobs]);

  const filteredJobs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return jobs
      .filter((job) => job.matchScore >= preferences.minimumScore)
      .filter((job) => statusFilter === "All" || job.status === statusFilter)
      .filter((job) => categoryFilter === "All" || job.category === categoryFilter)
      .filter((job) => {
        if (!query) return true;
        return `${job.title} ${job.company} ${job.location} ${job.description}`
          .toLowerCase()
          .includes(query);
      })
      .sort((a, b) => {
        const priorityA = preferences.priorityCategories.includes(a.category) ? 1 : 0;
        const priorityB = preferences.priorityCategories.includes(b.category) ? 1 : 0;
        if (priorityA !== priorityB) return priorityB - priorityA;
        return b.matchScore - a.matchScore;
      });
  }, [jobs, search, statusFilter, categoryFilter, preferences]);

  function updateJob(id: string, patch: Partial<Job>) {
    setJobs((current) => current.map((job) => (job.id === id ? { ...job, ...patch } : job)));
  }

  function changeStatus(id: string, status: JobStatus) {
    const patch: Partial<Job> = { status };
    const job = jobs.find((item) => item.id === id);
    if (status === "Applied" && job && !job.applicationDate) {
      patch.applicationDate = localISODate();
    }
    updateJob(id, patch);
    setNotice(`Status changed to ${status}.`);
  }

  function deleteJob(id: string) {
    const job = jobs.find((item) => item.id === id);
    if (!job) return;
    if (!window.confirm(`Delete “${job.title}” from your dashboard?`)) return;
    setJobs((current) => current.filter((item) => item.id !== id));
    setNotice("Job deleted.");
  }

  function submitJob(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = calculateMatchScore(form);
    const newJob: Job = {
      id: globalThis.crypto?.randomUUID?.() ?? `job-${Date.now()}`,
      ...form,
      pay: form.pay || "Not provided",
      firstSeenDate: localISODate(),
      matchScore: result.score,
      matchReasons: result.reasons,
      concerns: result.concerns,
      status: "New",
      applicationDate: "",
      isDemo: false,
    };

    setJobs((current) => [newJob, ...current]);
    setForm(initialJobForm());
    setShowAddJob(false);
    setActiveTab("dashboard");
    setNotice(`Added ${newJob.title} with a ${newJob.matchScore}% match score.`);
  }

  function resetDemoData() {
    if (!window.confirm("Replace all current jobs with the original demo jobs?")) return;
    setJobs(createSampleJobs());
    setPreferences(defaultPreferences);
    setNotice("Demo data restored.");
  }

  function togglePriorityCategory(category: JobCategory) {
    setPreferences((current) => ({
      ...current,
      priorityCategories: current.priorityCategories.includes(category)
        ? current.priorityCategories.filter((item) => item !== category)
        : [...current.priorityCategories, category],
    }));
  }

  function toggleDuration(duration: TermLength) {
    setPreferences((current) => ({
      ...current,
      preferredDurations: current.preferredDurations.includes(duration)
        ? current.preferredDurations.filter((item) => item !== duration)
        : [...current.preferredDurations, duration],
    }));
  }

  if (!mounted) {
    return (
      <main className="loadingScreen">
        <div className="radarLoader" aria-hidden="true" />
        <p>Starting Job Radar...</p>
      </main>
    );
  }

  return (
    <div className="appShell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setActiveTab("dashboard")} type="button">
          <span className="brandMark">JR</span>
          <span>
            <strong>Job Radar</strong>
            <small>Personal co-op search</small>
          </span>
        </button>

        <nav className="navList" aria-label="Main navigation">
          <button
            className={activeTab === "dashboard" ? "navItem active" : "navItem"}
            onClick={() => setActiveTab("dashboard")}
            type="button"
          >
            <span>⌂</span> Job dashboard
          </button>
          <button
            className={activeTab === "applications" ? "navItem active" : "navItem"}
            onClick={() => setActiveTab("applications")}
            type="button"
          >
            <span>▤</span> Applications
          </button>
          <button
            className={activeTab === "settings" ? "navItem active" : "navItem"}
            onClick={() => setActiveTab("settings")}
            type="button"
          >
            <span>⚙</span> Search settings
          </button>
        </nav>

        <div className="sidebarCard">
          <span className="eyebrow">TARGET TERM</span>
          <strong>{preferences.targetTerm}</strong>
          <p>{preferences.preferredDurations.join(" or ") || "No duration selected"}</p>
        </div>

        <div className="sidebarFooter">
          <span className="statusDot" /> Data saved in this browser
        </div>
      </aside>

      <main className="mainContent">
        <header className="topbar">
          <div>
            <p className="eyebrow">PERSONAL JOB SEARCH</p>
            <h1>
              {activeTab === "dashboard" && "Your opportunity radar"}
              {activeTab === "applications" && "Application pipeline"}
              {activeTab === "settings" && "Search preferences"}
            </h1>
          </div>
          <button className="primaryButton" onClick={() => setShowAddJob(true)} type="button">
            <span>＋</span> Add a job
          </button>
        </header>

        {notice && <div className="notice">{notice}</div>}

        {activeTab === "dashboard" && (
          <>
            <section className="heroPanel">
              <div>
                <span className="heroBadge">WINTER 2027</span>
                <h2>Find the signal inside the job-market noise.</h2>
                <p>
                  Review new internship and co-op postings, rank them against your priorities, and
                  move promising roles into your application pipeline.
                </p>
              </div>
              <div className="heroRadar" aria-hidden="true">
                <span className="radarRing ringOne" />
                <span className="radarRing ringTwo" />
                <span className="radarRing ringThree" />
                <span className="radarBeam" />
                <span className="radarPoint pointOne" />
                <span className="radarPoint pointTwo" />
                <span className="radarPoint pointThree" />
              </div>
            </section>

            <section className="statGrid" aria-label="Dashboard statistics">
              <StatCard label="New today" value={stats.newToday} detail="First discovered today" icon="↗" />
              <StatCard label="Strong matches" value={stats.strongMatches} detail="Match score of 85%+" icon="◎" />
              <StatCard label="Saved or preparing" value={stats.saved} detail="Worth another look" icon="◇" />
              <StatCard label="Active applications" value={stats.activeApplications} detail="Applied or interviewing" icon="→" />
            </section>

            <section className="jobsSection">
              <div className="sectionHeading">
                <div>
                  <p className="eyebrow">OPPORTUNITIES</p>
                  <h2>Recommended jobs</h2>
                </div>
                <span className="resultCount">{filteredJobs.length} shown</span>
              </div>

              <div className="filters">
                <label className="searchField">
                  <span>⌕</span>
                  <input
                    aria-label="Search jobs"
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search title, company, location..."
                    type="search"
                    value={search}
                  />
                </label>
                <label>
                  <span className="srOnly">Filter by category</span>
                  <select
                    onChange={(event) => setCategoryFilter(event.target.value as JobCategory | "All")}
                    value={categoryFilter}
                  >
                    <option value="All">All categories</option>
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="srOnly">Filter by status</span>
                  <select
                    onChange={(event) => setStatusFilter(event.target.value as JobStatus | "All")}
                    value={statusFilter}
                  >
                    <option value="All">All statuses</option>
                    {statuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="jobList">
                {filteredJobs.length > 0 ? (
                  filteredJobs.map((job) => (
                    <JobCard
                      expanded={expandedJobId === job.id}
                      job={job}
                      key={job.id}
                      onDelete={deleteJob}
                      onNotesChange={(notes) => updateJob(job.id, { notes })}
                      onStatusChange={(status) => changeStatus(job.id, status)}
                      onToggle={() => setExpandedJobId((current) => (current === job.id ? null : job.id))}
                    />
                  ))
                ) : (
                  <div className="emptyState">
                    <span>⌕</span>
                    <h3>No jobs match these filters</h3>
                    <p>Try lowering the minimum score or clearing a filter.</p>
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {activeTab === "applications" && (
          <section className="pipelineSection">
            <div className="sectionHeading">
              <div>
                <p className="eyebrow">TRACKING</p>
                <h2>From interesting to offer</h2>
              </div>
              <p className="sectionDescription">
                Change a job&apos;s status from any card. The pipeline updates immediately.
              </p>
            </div>

            <div className="pipelineGrid">
              {trackedStatuses.map((status) => {
                const columnJobs = jobs.filter((job) => job.status === status);
                return (
                  <section className="pipelineColumn" key={status}>
                    <header>
                      <span className={`pipelineDot ${statusClass(status)}`} />
                      <h3>{status}</h3>
                      <span>{columnJobs.length}</span>
                    </header>
                    <div className="pipelineCards">
                      {columnJobs.length > 0 ? (
                        columnJobs.map((job) => (
                          <article className="pipelineCard" key={job.id}>
                            <div className="pipelineScore">{job.matchScore}%</div>
                            <h4>{job.title}</h4>
                            <p>{job.company}</p>
                            <small>{job.location}</small>
                            <select
                              aria-label={`Change status for ${job.title}`}
                              onChange={(event) => changeStatus(job.id, event.target.value as JobStatus)}
                              value={job.status}
                            >
                              {statuses.map((item) => (
                                <option key={item} value={item}>
                                  {item}
                                </option>
                              ))}
                            </select>
                          </article>
                        ))
                      ) : (
                        <div className="pipelineEmpty">No jobs here yet.</div>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>

            <section className="archivePanel">
              <div>
                <p className="eyebrow">ARCHIVE</p>
                <h3>Rejected and closed</h3>
              </div>
              <strong>{jobs.filter((job) => job.status === "Rejected" || job.status === "Closed").length}</strong>
            </section>
          </section>
        )}

        {activeTab === "settings" && (
          <section className="settingsLayout">
            <div className="settingsCard">
              <p className="eyebrow">WORK TERM</p>
              <h2>What are you looking for?</h2>
              <label className="fieldLabel">
                Target term
                <input
                  onChange={(event) =>
                    setPreferences((current) => ({ ...current, targetTerm: event.target.value }))
                  }
                  type="text"
                  value={preferences.targetTerm}
                />
              </label>

              <fieldset>
                <legend>Preferred duration</legend>
                <div className="checkGrid">
                  {termLengths.slice(0, 3).map((duration) => (
                    <label className="checkOption" key={duration}>
                      <input
                        checked={preferences.preferredDurations.includes(duration)}
                        onChange={() => toggleDuration(duration)}
                        type="checkbox"
                      />
                      <span>{duration}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>

            <div className="settingsCard">
              <p className="eyebrow">RANKING</p>
              <h2>Priority job categories</h2>
              <p className="mutedText">
                Selected categories are placed first when scores are otherwise similar.
              </p>
              <div className="categoryChecks">
                {categories.map((category) => (
                  <label className="checkOption" key={category}>
                    <input
                      checked={preferences.priorityCategories.includes(category)}
                      onChange={() => togglePriorityCategory(category)}
                      type="checkbox"
                    />
                    <span>{category}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="settingsCard">
              <p className="eyebrow">FILTER</p>
              <h2>Minimum match score</h2>
              <div className="rangeHeader">
                <span>Show jobs scoring at least</span>
                <strong>{preferences.minimumScore}%</strong>
              </div>
              <input
                className="rangeInput"
                max="90"
                min="0"
                onChange={(event) =>
                  setPreferences((current) => ({
                    ...current,
                    minimumScore: Number(event.target.value),
                  }))
                }
                step="5"
                type="range"
                value={preferences.minimumScore}
              />
              <div className="rangeLabels">
                <span>Show everything</span>
                <span>Only close matches</span>
              </div>
            </div>

            <div className="settingsCard dataCard">
              <div>
                <p className="eyebrow">VERSION 1 DATA</p>
                <h2>Stored in this browser</h2>
                <p className="mutedText">
                  This first build uses your browser&apos;s local storage. It does not yet synchronize
                  across devices. A database and sign-in will be added after you test the dashboard.
                </p>
              </div>
              <button className="secondaryButton dangerButton" onClick={resetDemoData} type="button">
                Restore demo data
              </button>
            </div>
          </section>
        )}
      </main>

      {showAddJob && (
        <div className="modalBackdrop" role="presentation" onMouseDown={() => setShowAddJob(false)}>
          <div
            aria-labelledby="add-job-title"
            aria-modal="true"
            className="modal"
            onMouseDown={(event) => event.stopPropagation()}
            role="dialog"
          >
            <header className="modalHeader">
              <div>
                <p className="eyebrow">MANUAL ENTRY</p>
                <h2 id="add-job-title">Add a job posting</h2>
              </div>
              <button aria-label="Close" className="iconButton" onClick={() => setShowAddJob(false)} type="button">
                ×
              </button>
            </header>

            <form className="jobForm" onSubmit={submitJob}>
              <div className="formGrid twoColumns">
                <label className="fieldLabel">
                  Job title *
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))}
                    required
                    value={form.title}
                  />
                </label>
                <label className="fieldLabel">
                  Company *
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, company: event.target.value }))}
                    required
                    value={form.company}
                  />
                </label>
              </div>

              <label className="fieldLabel">
                Position description *
                <textarea
                  onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                  placeholder="Paste the main responsibilities and qualifications here."
                  required
                  rows={5}
                  value={form.description}
                />
              </label>

              <div className="formGrid twoColumns">
                <label className="fieldLabel">
                  Category
                  <select
                    onChange={(event) =>
                      setForm((current) => ({ ...current, category: event.target.value as JobCategory }))
                    }
                    value={form.category}
                  >
                    {categories.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fieldLabel">
                  Location
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, location: event.target.value }))}
                    placeholder="Toronto, Ontario"
                    value={form.location}
                  />
                </label>
                <label className="fieldLabel">
                  Work arrangement
                  <select
                    onChange={(event) =>
                      setForm((current) => ({ ...current, workMode: event.target.value as WorkMode }))
                    }
                    value={form.workMode}
                  >
                    {workModes.map((mode) => (
                      <option key={mode} value={mode}>
                        {mode}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fieldLabel">
                  Term length
                  <select
                    onChange={(event) =>
                      setForm((current) => ({ ...current, termLength: event.target.value as TermLength }))
                    }
                    value={form.termLength}
                  >
                    {termLengths.map((length) => (
                      <option key={length} value={length}>
                        {length}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fieldLabel">
                  Source
                  <select
                    onChange={(event) =>
                      setForm((current) => ({ ...current, source: event.target.value as JobSource }))
                    }
                    value={form.source}
                  >
                    {sources.map((source) => (
                      <option key={source} value={source}>
                        {source}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="fieldLabel">
                  Payment details
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, pay: event.target.value }))}
                    placeholder="$28 per hour or Not provided"
                    value={form.pay}
                  />
                </label>
              </div>

              <div className="formGrid threeColumns">
                <label className="fieldLabel">
                  Date posted
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, postedDate: event.target.value }))}
                    type="date"
                    value={form.postedDate}
                  />
                </label>
                <label className="fieldLabel">
                  Application deadline
                  <input
                    onChange={(event) =>
                      setForm((current) => ({ ...current, applicationDeadline: event.target.value }))
                    }
                    type="date"
                    value={form.applicationDeadline}
                  />
                </label>
                <label className="fieldLabel">
                  Start date
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
                    type="date"
                    value={form.startDate}
                  />
                </label>
                <label className="fieldLabel">
                  End date
                  <input
                    onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))}
                    type="date"
                    value={form.endDate}
                  />
                </label>
              </div>

              <label className="fieldLabel">
                Application link
                <input
                  onChange={(event) => setForm((current) => ({ ...current, sourceUrl: event.target.value }))}
                  placeholder="https://..."
                  type="url"
                  value={form.sourceUrl}
                />
              </label>

              <label className="fieldLabel">
                Notes
                <textarea
                  onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))}
                  placeholder="Resume version, referral, questions to research..."
                  rows={3}
                  value={form.notes}
                />
              </label>

              <footer className="modalActions">
                <button className="secondaryButton" onClick={() => setShowAddJob(false)} type="button">
                  Cancel
                </button>
                <button className="primaryButton" type="submit">
                  Add and score job
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function StatCard({ label, value, detail, icon }: { label: string; value: number; detail: string; icon: string }) {
  return (
    <article className="statCard">
      <div className="statIcon">{icon}</div>
      <div>
        <strong>{value}</strong>
        <h3>{label}</h3>
        <p>{detail}</p>
      </div>
    </article>
  );
}

function JobCard({
  job,
  expanded,
  onToggle,
  onStatusChange,
  onNotesChange,
  onDelete,
}: {
  job: Job;
  expanded: boolean;
  onToggle: () => void;
  onStatusChange: (status: JobStatus) => void;
  onNotesChange: (notes: string) => void;
  onDelete: (id: string) => void;
}) {
  const deadlineDays = daysUntil(job.applicationDeadline);
  const urgent = deadlineDays !== null && deadlineDays >= 0 && deadlineDays <= 5;

  return (
    <article className={expanded ? "jobCard expanded" : "jobCard"}>
      <div className="jobCardMain">
        <div className={`scoreBadge ${scoreClass(job.matchScore)}`}>
          <strong>{job.matchScore}</strong>
          <span>match</span>
        </div>

        <div className="jobSummary">
          <div className="jobTitleRow">
            <div>
              <div className="tagRow">
                <span className="categoryTag">{job.category}</span>
                {job.isDemo && <span className="demoTag">DEMO</span>}
                {job.firstSeenDate === localISODate() && <span className="newTag">NEW TODAY</span>}
              </div>
              <h3>{job.title}</h3>
              <p className="companyName">{job.company}</p>
            </div>
            <label className="statusControl">
              <span>Status</span>
              <select
                className={statusClass(job.status)}
                onChange={(event) => onStatusChange(event.target.value as JobStatus)}
                value={job.status}
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="jobMeta">
            <span>⌖ {job.location || "Location not provided"}</span>
            <span>◫ {job.workMode}</span>
            <span>◷ {job.termLength}</span>
            <span>◉ {job.pay}</span>
          </div>

          <div className="deadlineRow">
            <span className={urgent ? "deadline urgent" : "deadline"}>
              Deadline: {formatDate(job.applicationDeadline)}
              {deadlineDays !== null && deadlineDays >= 0 && ` · ${deadlineDays} day${deadlineDays === 1 ? "" : "s"} left`}
            </span>
            <span>Source: {job.source}</span>
          </div>
        </div>
      </div>

      <div className="cardActions">
        <button className="textButton" onClick={onToggle} type="button">
          {expanded ? "Hide details" : "View details"} <span>{expanded ? "↑" : "↓"}</span>
        </button>
        {job.sourceUrl ? (
          <a className="secondaryButton compactButton" href={job.sourceUrl} rel="noreferrer" target="_blank">
            Open posting ↗
          </a>
        ) : (
          <span className="sampleLink">No live link in demo</span>
        )}
      </div>

      {expanded && (
        <div className="jobDetails">
          <section className="detailBlock descriptionBlock">
            <p className="eyebrow">DESCRIPTION</p>
            <p>{job.description}</p>
          </section>

          <div className="detailGrid">
            <section className="detailBlock">
              <p className="eyebrow">WHY IT MATCHES</p>
              <ul className="positiveList">
                {job.matchReasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            </section>
            <section className="detailBlock">
              <p className="eyebrow">POSSIBLE CONCERNS</p>
              {job.concerns.length > 0 ? (
                <ul className="concernList">
                  {job.concerns.map((concern) => (
                    <li key={concern}>{concern}</li>
                  ))}
                </ul>
              ) : (
                <p className="mutedText">No major concerns detected.</p>
              )}
            </section>
          </div>

          <div className="dateGrid">
            <div><span>Posted</span><strong>{formatDate(job.postedDate)}</strong></div>
            <div><span>First found</span><strong>{formatDate(job.firstSeenDate)}</strong></div>
            <div><span>Starts</span><strong>{formatDate(job.startDate)}</strong></div>
            <div><span>Ends</span><strong>{formatDate(job.endDate)}</strong></div>
            <div><span>Applied</span><strong>{formatDate(job.applicationDate)}</strong></div>
          </div>

          <label className="fieldLabel notesField">
            Application notes
            <textarea
              onChange={(event) => onNotesChange(event.target.value)}
              placeholder="Resume version, referral, interview details, follow-up notes..."
              rows={3}
              value={job.notes}
            />
          </label>

          <button className="deleteButton" onClick={() => onDelete(job.id)} type="button">
            Delete this job
          </button>
        </div>
      )}
    </article>
  );
}
