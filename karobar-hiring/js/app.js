/**
 * Karobar People — Tabbed Hiring, Training & Onboarding Controller
 */
(function (global) {
  'use strict';

  const { Config, SampleData, atsService, bridge } = global.KarobarHiring;

  const state = {
    activeTab: 'hiring',
    applicants: [],
    staff: [],
    nextEmpNum: 2001,
    dataSource: null
  };

  const dom = {};

  function cacheDom() {
    dom.tabButtons = document.querySelectorAll('[data-tab-target]');
    dom.tabPanels = {
      hiring: document.getElementById('tab-hiring'),
      training: document.getElementById('tab-training'),
      onboarding: document.getElementById('tab-onboarding')
    };
    dom.navStatsSummary = document.getElementById('nav-stats-summary');

    dom.runAtsScoringBtn = document.getElementById('run-ats-scoring-btn');
    dom.syncIncomingCvsBtn = document.getElementById('sync-incoming-cvs-btn');
    dom.cvNotificationBanner = document.getElementById('cv-notification-banner');
    dom.cvBannerTitle = document.getElementById('cv-banner-title');
    dom.cvBannerDetail = document.getElementById('cv-banner-detail');
    dom.cvBannerTime = document.getElementById('cv-banner-time');

    dom.applicantList = document.getElementById('applicant-list');
    dom.trainingGrid = document.getElementById('training-grid');
    dom.onboardingGrid = document.getElementById('onboarding-grid');
    dom.toastStack = document.getElementById('toast-stack');
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    dom.tabButtons.forEach((btn) => {
      const isActive = btn.dataset.tabTarget === tabName;
      btn.className = isActive ? 'btn btn-primary' : 'btn btn-secondary';
      btn.setAttribute('aria-selected', String(isActive));
    });
    Object.entries(dom.tabPanels).forEach(([key, panel]) => {
      if (panel) panel.hidden = key !== tabName;
    });
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function showToast(title, message, variant = 'info') {
    const el = document.createElement('div');
    el.className = `toast ${variant === 'success' ? 'toast--success' : ''}`;
    el.innerHTML = `
      <div class="type-caption-bold" style="color: #FFFFFF;">${escapeHtml(title)}</div>
      <div class="type-small" style="color: #CBD2D9; margin-top: 2px;">${escapeHtml(message)}</div>
    `;
    dom.toastStack.appendChild(el);
    setTimeout(() => el.remove(), 4000);
  }

  async function processAndScoreApplicant({ applicantId, name, phone, roleApplied, source, cvText }) {
    if (dom.cvNotificationBanner) {
      dom.cvNotificationBanner.hidden = false;
      dom.cvBannerTitle.textContent = `${name} — ${roleApplied || Config.defaultRubric.targetRole}`;
      dom.cvBannerDetail.textContent = `CV received via ${source || 'PARTNER_API'} (${phone || 'No phone'}). Analyzing skills & ATS score...`;
      dom.cvBannerTime.textContent = new Date().toLocaleTimeString();
    }
    showToast(
      'CV Received',
      `Incoming CV for ${name} received via API. Starting AI analysis...`,
      'info'
    );

    const ats = await atsService.scoreCv({
      applicantName: name,
      roleApplied,
      cvText,
      rubric: Config.defaultRubric,
      apiKey: Config.geminiApiKey,
      model: Config.defaultGeminiModel
    });

    const applicant = {
      applicantId: applicantId || `APP-${Date.now().toString(36).toUpperCase().slice(-5)}`,
      name,
      phone: phone || 'N/A',
      roleApplied: roleApplied || Config.defaultRubric.targetRole,
      source: source || 'PARTNER_API',
      cvText,
      atsScore: ats.atsScore,
      experienceYears: ats.experienceYears,
      extractedSkills: ats.extractedSkills,
      matchedSkills: ats.matchedSkills,
      missingSkills: ats.missingSkills,
      strengths: ats.strengths,
      recommendation: ats.recommendation,
      summary: ats.summary,
      engine: ats.engine,
      status: 'PENDING_ADMIN_APPROVAL',
      trainingDays: [false, false, false, false, false, false, false],
      employeeId: null,
      submittedAt: new Date().toISOString()
    };

    state.applicants.push(applicant);
    state.applicants.sort((a, b) => b.atsScore - a.atsScore);

    await bridge.sendScoredApplicantToAdmin(applicant);
    renderAll();
    showToast(
      `Analyzed ${applicant.name}: ${applicant.atsScore}/100`,
      `Skills extracted via ${applicant.engine}`,
      'success'
    );
    return applicant;
  }

  function mapBackendCandidate(row) {
    const stageMap = {
      HIRING_REVIEW: 'PENDING_ADMIN_APPROVAL',
      TRAINING: 'APPROVED_FOR_TRAINING',
      TRAINING_COMPLETE: 'TRAINING_COMPLETED',
      ONBOARDED: 'ONBOARDED',
      REJECTED: 'REJECTED'
    };
    const status = stageMap[row.stage] || 'PENDING_ADMIN_APPROVAL';
    const rawProgress = Array.isArray(row.training_progress_json) ? row.training_progress_json : [];
    const trainingDays = [0, 1, 2, 3, 4, 5, 6].map((idx) => {
      if (status === 'TRAINING_COMPLETED' || status === 'ONBOARDED') return true;
      return Boolean(rawProgress[idx]);
    });
    const atsScore = Number(row.ai_score || 75);
    const recommendation = atsScore >= 80 ? 'STRONG_FIT' : atsScore >= 65 ? 'REVIEW' : 'LOW_FIT';
    const strengths = Array.isArray(row.ai_strengths_json) ? row.ai_strengths_json : [];
    const gaps = Array.isArray(row.ai_gaps_json) ? row.ai_gaps_json : [];

    return {
      dbId: row.id,
      applicantId: `CAND-${row.id}`,
      name: row.name,
      phone: row.phone || 'N/A',
      email: row.email || 'candidate@neonstore.pk',
      roleApplied: row.role_applied || Config.defaultRubric.targetRole,
      source: 'NEON_DB',
      cvText: row.cv_text || '',
      atsScore,
      experienceYears: 2,
      extractedSkills: strengths,
      matchedSkills: strengths,
      missingSkills: gaps,
      strengths,
      recommendation,
      summary: row.ai_summary || '',
      engine: 'Gemini 3.5 + Neon DB',
      status,
      trainingDays,
      employeeId: status === 'ONBOARDED' ? `EMP-${200 + row.id}` : null,
      submittedAt: row.created_at || new Date().toISOString()
    };
  }

  function loadSampleData() {
    state.applicants = (SampleData.SAMPLE_CANDIDATES || []).map(mapBackendCandidate);
    state.applicants.forEach((a) => {
      a.source = 'SAMPLE_DATA';
      a.dbId = null; // never push sample rows to the live API
    });
    state.applicants.sort((a, b) => b.atsScore - a.atsScore);
    state.staff = (SampleData.SAMPLE_STAFF || []).slice();
    state.dataSource = 'sample';
    renderAll();
    return state.applicants.length;
  }

  async function loadCandidatesFromBackend(opts) {
    if (!Config.externalAdminApiUrl) return loadSampleData();
    const [rows, staffRows] = await Promise.all([
      bridge.fetchIncomingCvsFromApi(opts),
      bridge.fetchStaffFromApi(opts).catch(() => null)
    ]);
    if (Array.isArray(rows) && rows.length) {
      state.applicants = rows.map(mapBackendCandidate);
      state.applicants.sort((a, b) => b.atsScore - a.atsScore);
      if (Array.isArray(staffRows)) state.staff = staffRows;
      state.dataSource = 'live';
      renderAll();
      return state.applicants.length;
    }
    // Live DB reachable but empty: show sample data so the demo is never blank.
    if (state.dataSource === 'sample') return state.applicants.length;
    return loadSampleData();
  }

  function getUnifiedOnboardedStaff() {
    const onboardedCandidates = state.applicants.filter((a) => a.status === 'ONBOARDED');
    const onboardedCandidateIds = new Set(onboardedCandidates.map((c) => c.dbId).filter(Boolean));
    const onboardedCandidateNames = new Set(
      onboardedCandidates.map((c) => String(c.name || '').trim().toLowerCase())
    );

    const unified = [];
    const seenCandidateIds = new Set();
    const seenNames = new Set();

    state.staff.forEach((s) => {
      const nameKey = String(s.name || '').trim().toLowerCase();
      if (s.onboarded_from_candidate_id) {
        seenCandidateIds.add(s.onboarded_from_candidate_id);
      }
      if (nameKey) {
        seenNames.add(nameKey);
      }
      const isNewHire =
        Boolean(s.onboarded_from_candidate_id) ||
        onboardedCandidateIds.has(s.onboarded_from_candidate_id) ||
        onboardedCandidateNames.has(nameKey);

      unified.push({
        name: s.name,
        employeeId: s.employee_code || `EMP-${s.id}`,
        roleApplied: s.role || 'Staff Member',
        department: s.department || '',
        stageLabel: isNewHire ? 'New Hire · Karobar Hazri' : 'Registered in Karobar Hazri'
      });
    });

    onboardedCandidates.forEach((c) => {
      const nameKey = String(c.name || '').trim().toLowerCase();
      if ((c.dbId && seenCandidateIds.has(c.dbId)) || (nameKey && seenNames.has(nameKey))) {
        return;
      }
      unified.push({
        name: c.name,
        employeeId: c.employeeId || `EMP-${200 + (c.dbId || 0)}`,
        roleApplied: c.roleApplied || 'Staff Member',
        department: '',
        stageLabel: 'New Hire · Karobar Hazri'
      });
    });

    return unified;
  }

  function renderAll() {
    const trainingList = state.applicants.filter(
      (a) => a.status === 'APPROVED_FOR_TRAINING' || a.status === 'TRAINING_COMPLETED'
    );
    const onboardedList = getUnifiedOnboardedStaff();

    const sourceLabel =
      state.dataSource === 'live' ? '● Live Neon DB' :
      state.dataSource === 'sample' ? '○ Sample Data' : '… Connecting';
    dom.navStatsSummary.textContent =
      `${state.applicants.length} Screened · ${trainingList.length} Training · ${onboardedList.length} Onboarded · ${sourceLabel}`;

    renderApplicants();
    renderTraining(trainingList);
    renderOnboarded(onboardedList);
  }

  function renderApplicants() {
    if (state.applicants.length === 0) {
      dom.applicantList.innerHTML = `
        <div class="dark-card">
          <h3 class="type-h3">Waiting for Incoming CVs</h3>
          <p class="type-caption" style="margin-top: 6px;">
            CVs sent from your teammate's module API (or via <code>KarobarHiring.receiveCvFromApi(...)</code>)
            will be analyzed here for skills and ATS score.
          </p>
        </div>
      `;
      return;
    }

    dom.applicantList.innerHTML = state.applicants
      .map((app) => {
        const badgeClass =
          app.recommendation === 'STRONG_FIT'
            ? 'ats-badge--strong'
            : app.recommendation === 'REVIEW'
            ? 'ats-badge--review'
            : 'ats-badge--low';

        const skillsList = (app.extractedSkills && app.extractedSkills.length ? app.extractedSkills : app.matchedSkills) || [];
        const skillsHtml = skillsList
          .slice(0, 8)
          .map((s) => `<span class="skill-tag">${escapeHtml(s)}</span>`)
          .join('');

        return `
          <article class="applicant-card">
            <div class="applicant-card__top">
              <div>
                <h3 class="type-h3">${escapeHtml(app.name)}</h3>
                <div class="type-small" style="color: #9AA5B1; margin-top: 2px;">
                  ${escapeHtml(app.roleApplied)} · ${app.experienceYears || 0} yrs exp · ${escapeHtml(app.source)}
                </div>
              </div>
              <span class="ats-badge ${badgeClass}">
                ATS ${app.atsScore}/100 · ${escapeHtml(app.recommendation.replace('_', ' '))}
              </span>
            </div>

            <p class="type-caption">${escapeHtml(app.summary)}</p>
            <div class="skill-tags">${skillsHtml}</div>

            <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding-top: 8px; border-top: 1px solid rgba(255,255,255,0.08);">
              <span class="type-small" style="color: #9AA5B1;">
                Status: <strong>${escapeHtml(app.status)}</strong>
              </span>
              ${
                app.status === 'PENDING_ADMIN_APPROVAL'
                  ? `<button type="button" class="btn btn-primary-dark" data-admin-approve="${escapeHtml(app.applicantId)}">
                      Approve for Training
                    </button>`
                  : ''
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderTraining(list) {
    if (list.length === 0) {
      dom.trainingGrid.innerHTML = `
        <div class="surface-card" style="grid-column: 1 / -1;">
          <p class="type-body">No candidates in Training yet. Approve a candidate from the Hiring tab.</p>
        </div>
      `;
      return;
    }

    dom.trainingGrid.innerHTML = list
      .map((cand) => {
        const track = SampleData.getTrainingForRole(cand.roleApplied);
        const doneCount = cand.trainingDays.filter(Boolean).length;
        const daysHtml = track.modules
          .map(
            (mod, idx) => `
            <button
              type="button"
              class="day-pill ${cand.trainingDays[idx] ? 'is-done' : ''}"
              data-toggle-day="${escapeHtml(cand.applicantId)}:${idx}"
              title="${escapeHtml(mod.title)} (${escapeHtml(mod.duration)} · ${escapeHtml(mod.platform)})"
            >
              M${mod.day}
            </button>
          `
          )
          .join('');

        const modulesListHtml = track.modules
          .map(
            (mod, idx) => `
            <div style="display: flex; justify-content: space-between; align-items: center; font-size: 12px; padding: 6px 0; border-bottom: 1px solid var(--divider-gray);">
              <span>${cand.trainingDays[idx] ? '✅' : '🎬'} ${escapeHtml(mod.title)}</span>
              <span style="color: var(--secondary-text); white-space: nowrap; margin-left: 8px;">${escapeHtml(mod.duration)} · ${escapeHtml(mod.platform)}</span>
            </div>
          `
          )
          .join('');

        return `
          <article class="training-card">
            <div>
              <span class="eyebrow-pill eyebrow-pill--light" style="margin-bottom: 8px;">${escapeHtml(track.category)}</span>
              <h3 class="type-h3">${escapeHtml(cand.name)}</h3>
              <p class="type-caption">${escapeHtml(cand.roleApplied)} · ${doneCount}/7 Modules Completed</p>
            </div>
            <div class="day-checklist">${daysHtml}</div>
            <div style="max-height: 170px; overflow-y: auto;">${modulesListHtml}</div>
            <div style="display: flex; flex-wrap: wrap; gap: 8px;">
              ${
                doneCount < 7
                  ? `<button type="button" class="btn btn-secondary" data-complete-all-days="${escapeHtml(cand.applicantId)}">
                      Complete Training
                    </button>`
                  : `<button type="button" class="btn btn-primary" data-onboard-final="${escapeHtml(cand.applicantId)}">
                      Final Onboard → Attendance
                    </button>`
              }
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderOnboarded(list) {
    if (list.length === 0) {
      dom.onboardingGrid.innerHTML = `
        <div class="surface-card surface-card--white" style="grid-column: 1 / -1;">
          <p class="type-body">Onboarded staff appear here and auto-register in Karobar Hazri.</p>
        </div>
      `;
      return;
    }

    dom.onboardingGrid.innerHTML = list
      .map(
        (emp) => `
        <article class="surface-card surface-card--white">
          <span class="eyebrow-pill eyebrow-pill--light" style="margin-bottom: 12px;">
            ${escapeHtml(emp.stageLabel || 'Registered in Karobar Hazri')}
          </span>
          <h3 class="type-h3">${escapeHtml(emp.name)}</h3>
          <p class="type-caption" style="margin-top: 4px;">
            ID: <strong>${escapeHtml(emp.employeeId)}</strong> · ${escapeHtml(emp.roleApplied)}${emp.department ? ` · ${escapeHtml(emp.department)}` : ''}
          </p>
        </article>
      `
      )
      .join('');
  }

  function bindEvents() {
    dom.tabButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tabTarget));
    });

    dom.runAtsScoringBtn.addEventListener('click', () => {
      dom.syncIncomingCvsBtn.click();
    });

    dom.syncIncomingCvsBtn.addEventListener('click', async () => {
      try {
        if (dom.adminApiUrlInput && dom.adminApiUrlInput.value.trim()) {
          Config.externalAdminApiUrl = dom.adminApiUrlInput.value.trim();
        }
        showToast('Syncing', 'Fetching candidates from Admin API (may take ~30s if the server is waking up)...', 'info');
        const count = await loadCandidatesFromBackend();
        if (state.dataSource === 'live') {
          showToast('Synced with Neon DB', `Loaded ${count} candidates across Hiring, Training & Onboarding.`, 'success');
        } else {
          showToast('Showing Sample Data', 'Live database has no candidates yet.', 'info');
        }
      } catch (err) {
        if (state.dataSource !== 'live') loadSampleData();
        showToast('API Sync Error', `${err.message}. Showing ${state.dataSource === 'live' ? 'last synced' : 'sample'} data.`, 'info');
      }
    });

    dom.applicantList.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-admin-approve]');
      if (!btn) return;
      const cand = state.applicants.find((a) => a.applicantId === btn.dataset.adminApprove);
      if (cand) {
        try {
          if (cand.dbId) {
            await bridge.approveCandidateForTraining(cand.dbId);
          }
          cand.status = 'APPROVED_FOR_TRAINING';
          renderAll();
          showToast('Approved', `${cand.name} moved to Training & synced to Neon DB.`, 'success');
        } catch (err) {
          showToast('Sync Error', err.message, 'info');
        }
      }
    });

    dom.trainingGrid.addEventListener('click', async (e) => {
      const dayBtn = e.target.closest('[data-toggle-day]');
      if (dayBtn) {
        const [id, dayIdxStr] = dayBtn.dataset.toggleDay.split(':');
        const cand = state.applicants.find((a) => a.applicantId === id);
        if (cand) {
          const idx = Number(dayIdxStr);
          cand.trainingDays[idx] = !cand.trainingDays[idx];
          if (cand.trainingDays.every(Boolean)) {
            cand.status = 'TRAINING_COMPLETED';
            await bridge.notifyAdminTrainingCompleted(cand);
            showToast('Training Completed', `Notified Admin Website for ${cand.name}.`, 'success');
          } else if (cand.dbId) {
            await bridge.updateTrainingProgress(cand.dbId, cand.trainingDays).catch(() => {});
          }
          renderAll();
        }
        return;
      }

      const completeBtn = e.target.closest('[data-complete-all-days]');
      if (completeBtn) {
        const cand = state.applicants.find((a) => a.applicantId === completeBtn.dataset.completeAllDays);
        if (cand) {
          cand.trainingDays = [true, true, true, true, true, true, true];
          cand.status = 'TRAINING_COMPLETED';
          await bridge.notifyAdminTrainingCompleted(cand);
          renderAll();
          showToast('Training Completed', `Notified Admin Website for ${cand.name}.`, 'success');
        }
        return;
      }

      const onboardBtn = e.target.closest('[data-onboard-final]');
      if (onboardBtn) {
        const cand = state.applicants.find((a) => a.applicantId === onboardBtn.dataset.onboardFinal);
        if (cand) {
          try {
            cand.status = 'ONBOARDED';
            cand.employeeId = cand.employeeId || `EMP-${cand.dbId ? 200 + cand.dbId : state.nextEmpNum++}`;
            const result = await bridge.registerOnboardedStaffInAttendance(cand);
            if (result && result.payload && result.payload.employeeId) {
              cand.employeeId = result.payload.employeeId;
            }
            await loadCandidatesFromBackend().catch(() => renderAll());
            showToast(
              'Onboarded & Synced',
              `${cand.name} (${cand.employeeId}) registered in Karobar Hazri & Neon DB.`,
              'success'
            );
          } catch (err) {
            showToast('Onboard Error', err.message, 'info');
          }
        }
      }
    });
  }

  async function bootstrap() {
    cacheDom();
    if (dom.adminApiUrlInput && Config.externalAdminApiUrl) {
      dom.adminApiUrlInput.value = Config.externalAdminApiUrl;
    }
    bindEvents();
    switchTab('hiring');
    renderAll();

    // Public API hook for incoming CVs from partner module
    global.KarobarHiring.receiveCvFromApi = processAndScoreApplicant;

    // Show sample data immediately if the live API is slow (Render cold start),
    // then replace it with live Neon DB data as soon as it arrives.
    const sampleTimer = setTimeout(() => {
      if (state.dataSource !== 'live') loadSampleData();
    }, 4000);
    try {
      await loadCandidatesFromBackend({ attempts: 4, timeoutMs: 45000 });
    } catch (err) {
      console.warn('[KarobarHiring] Live sync failed, using sample data:', err.message);
      if (state.dataSource !== 'live') loadSampleData();
    } finally {
      clearTimeout(sampleTimer);
    }

    // Keep in sync with the Admin dashboard (decisions made there show up here).
    setInterval(() => {
      if (document.hidden) return;
      loadCandidatesFromBackend({ attempts: 1, timeoutMs: 20000 }).catch(() => {});
    }, 20000);
  }

  document.addEventListener('DOMContentLoaded', bootstrap);
})(window);
