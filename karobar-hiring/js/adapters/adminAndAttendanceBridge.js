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

    async fetchIncomingCvsFromApi() {
      if (!this.config.externalAdminApiUrl) {
        return [];
      }
      const res = await fetch(`${this.config.externalAdminApiUrl}/candidates`);
      if (!res.ok) throw new Error(`Incoming CV API HTTP ${res.status}`);
      const data = await res.json();
      return Array.isArray(data) ? data : (data.candidates || []);
    }

    async fetchStaffFromApi() {
      if (!this.config.externalAdminApiUrl) {
        return [];
      }
      const res = await fetch(`${this.config.externalAdminApiUrl}/staff`);
      if (!res.ok) throw new Error(`Staff API HTTP ${res.status}`);
      const data = await res.json();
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
