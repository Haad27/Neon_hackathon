/**
 * Admin Website & Attendance Website Integration Bridge
 *
 * Connection 1: Hiring -> Admin Website (scored CVs & AI recommendations)
 * Connection 2: Training -> Admin Website (7-day training completion notification)
 * Connection 3: Onboarding -> Attendance Website (auto-register staff in karobar-attendance)
 */
(function (global) {
  'use strict';

  class AdminAndAttendanceBridge {
    constructor(config) {
      this.config = config;
      this._listeners = new Set();
      this._channel = typeof BroadcastChannel !== 'undefined'
        ? new BroadcastChannel('karobar_people_sync')
        : null;
    }

    subscribe(fn) {
      this._listeners.add(fn);
      return () => this._listeners.delete(fn);
    }

    /**
     * GET JSON with timeout + retries. The Admin API is hosted on Render's free
     * tier, which can take 30-60s to wake up, so a single plain fetch often fails.
     */
    async _getJson(path, { attempts = 3, timeoutMs = 25000 } = {}) {
      let lastErr;
      for (let i = 0; i < attempts; i++) {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timer = ctrl ? setTimeout(() => ctrl.abort(), timeoutMs) : null;
        try {
          const sep = path.includes('?') ? '&' : '?';
          const res = await fetch(`${this.config.externalAdminApiUrl}${path}${sep}_t=${Date.now()}`, {
            cache: 'no-store',
            signal: ctrl ? ctrl.signal : undefined
          });
          if (!res.ok) throw new Error(`${path} HTTP ${res.status}`);
          return await res.json();
        } catch (err) {
          lastErr = err && err.name === 'AbortError' ? new Error(`${path} timed out`) : err;
          if (i < attempts - 1) await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
        } finally {
          if (timer) clearTimeout(timer);
        }
      }
      throw lastErr;
    }

    async fetchIncomingCvsFromApi(opts) {
      if (!this.config.externalAdminApiUrl) {
        return [];
      }
      const data = await this._getJson('/candidates', opts);
      return Array.isArray(data) ? data : (data.candidates || []);
    }

    async fetchStaffFromApi(opts) {
      if (!this.config.externalAdminApiUrl) {
        return [];
      }
      const data = await this._getJson('/staff', opts);
      return Array.isArray(data) ? data : (data.staff || []);
    }

    _emit(event, payload) {
      const envelope = {
        schemaVersion: '1.0.0',
        event,
        emittedAt: new Date().toISOString(),
        target: event === 'staff.auto_onboarded_to_attendance' ? 'karobar-attendance' : 'admin-website',
        payload
      };
      this._listeners.forEach((fn) => fn(envelope));
      return envelope;
    }

    async sendScoredApplicantToAdmin(applicant) {
      const payload = {
        applicantId: applicant.applicantId,
        name: applicant.name,
        phone: applicant.phone,
        source: applicant.source,
        roleApplied: applicant.roleApplied,
        atsScore: applicant.atsScore,
        recommendation: applicant.recommendation,
        matchedSkills: applicant.matchedSkills,
        summary: applicant.summary,
        status: applicant.status,
        submittedAt: applicant.submittedAt
      };
      if (this.config.externalAdminApiUrl) {
        try {
          const res = await fetch(`${this.config.externalAdminApiUrl}/candidates`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: applicant.name,
              phone: applicant.phone,
              email: applicant.email || 'candidate@neonstore.pk',
              roleApplied: applicant.roleApplied,
              cvText: applicant.cvText || applicant.summary || ''
            })
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.candidate && data.candidate.id) {
              applicant.dbId = data.candidate.id;
              payload.dbId = data.candidate.id;
            }
          }
        } catch (_) {}
      }
      return this._emit('hiring.applicant_scored', payload);
    }

    async approveCandidateForTraining(dbId) {
      if (!this.config.externalAdminApiUrl || !dbId) return null;
      const res = await fetch(`${this.config.externalAdminApiUrl}/candidates/${dbId}/decision`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'select_training' })
      });
      if (!res.ok) throw new Error(`Decision API HTTP ${res.status}`);
      return await res.json();
    }

    async updateTrainingProgress(dbId, progressArray) {
      if (!this.config.externalAdminApiUrl || !dbId) return null;
      const res = await fetch(`${this.config.externalAdminApiUrl}/candidates/${dbId}/training`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ progress: progressArray })
      });
      if (!res.ok) throw new Error(`Training API HTTP ${res.status}`);
      return await res.json();
    }

    async notifyAdminTrainingCompleted(candidate) {
      const payload = {
        applicantId: candidate.applicantId,
        name: candidate.name,
        roleApplied: candidate.roleApplied,
        trainingDaysCompleted: 7,
        completedAt: new Date().toISOString(),
        status: 'TRAINING_COMPLETED_PENDING_ONBOARD'
      };
      if (this.config.externalAdminApiUrl && candidate.dbId) {
        await this.updateTrainingProgress(
          candidate.dbId,
          candidate.trainingDays || [true, true, true, true, true, true, true]
        ).catch(() => {});
      }
      return this._emit('training.completed', payload);
    }

    async registerOnboardedStaffInAttendance(candidate) {
      let employeeCode = candidate.employeeId;
      if (this.config.externalAdminApiUrl && candidate.dbId) {
        const res = await fetch(`${this.config.externalAdminApiUrl}/candidates/${candidate.dbId}/onboard`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' }
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.staff && data.staff.employee_code) {
            employeeCode = data.staff.employee_code;
          }
        }
      }

      const staffPayload = {
        employeeId: employeeCode,
        name: candidate.name,
        role: candidate.roleApplied,
        department: candidate.department || 'Operations',
        source: 'HIRING_ONBOARDING_MODULE',
        onboardedAt: new Date().toISOString()
      };

      if (this._channel) {
        this._channel.postMessage({ type: 'ONBOARD_STAFF', payload: staffPayload });
      }

      return this._emit('staff.auto_onboarded_to_attendance', staffPayload);
    }
  }

  global.KarobarHiring = global.KarobarHiring || {};
  global.KarobarHiring.bridge = new AdminAndAttendanceBridge(global.KarobarHiring.Config);
})(window);
